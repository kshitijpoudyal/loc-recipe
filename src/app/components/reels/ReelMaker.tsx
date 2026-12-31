"use client";

import React, {useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import {useRouter, useSearchParams} from "next/navigation";
import {Recipe} from "@/app/data/DataInterface";
import {FloatingAlert} from "@/app/components/Alerts";
import Presence from "@/app/components/baseComponents/Presence";
import ReelPlayer from "@/app/components/reels/ReelPlayer";
import {ShareReelButton} from "@/app/components/reels/ReelActions";
import StepEditor, {FileButton, TextField} from "@/app/components/reels/StepEditor";
import {buildModel} from "@/lib/reels/draw";
import {exportReel, ReelExportError} from "@/lib/reels/exportReel";
import {loadRecipePhoto, loadStepMedia, MediaError, releaseStepMedia} from "@/lib/reels/media";
import {saveReel} from "@/lib/reels/reelStore";
import {buildReelScript} from "@/lib/reels/script";
import {formatSize} from "@/lib/reels/share";
import {Picture, REEL_STYLES, ReelScript, ReelStep, ReelStyle, StepMedia} from "@/lib/reels/types";

type Stage = "style" | "words" | "make";
type Job =
    | {status: "making"; progress: number}
    | {status: "done"; video: Blob; url: string; saved: boolean}
    | {status: "failed"; message: string};
/** What's open in the editor: a step, or the opening and ending text. */
type Editing = number | "opening" | "ending";

const TITLES: Record<Stage, string> = {style: "Pick a style", words: "Check the words", make: "Your reel"};
/** As large as fits with the progress or the share button still on screen. */
const REEL_SIZE = "w-[clamp(8.5rem,calc((100dvh-27rem)*0.5625),20rem)]";
const STYLE_KEY = "reel-style";

function rememberedStyle(): ReelStyle {
    try {
        const saved = localStorage.getItem(STYLE_KEY);
        return REEL_STYLES.find(s => s.id === saved)?.id ?? "cards";
    } catch {
        return "cards";
    }
}

/** The page's own fonts, by the names the browser knows them under. */
function useReelFonts() {
    const [fonts] = useState(() => {
        const css = getComputedStyle(document.body);
        return {
            serif: `${css.getPropertyValue("--font-noto-serif") || "'Noto Serif'"}, serif`,
            sans: `${css.getPropertyValue("--font-work-sans") || "'Work Sans'"}, sans-serif`,
        };
    });
    const [ready, setReady] = useState(false);
    useEffect(() => {
        let live = true;
        Promise.allSettled([`700 80px ${fonts.serif}`, `500 40px ${fonts.sans}`, `600 40px ${fonts.sans}`].map(f => document.fonts.load(f)))
            .then(() => live && setReady(true));
        return () => {
            live = false;
        };
    }, [fonts]);
    return {fonts, ready};
}

const primaryButton = "pressable lift w-full h-14 px-6 rounded-full bg-primary text-on-primary font-body font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50";

/** The page's main button: stuck above the tab bar on phones, in the flow on larger screens. */
function BottomAction({children}: {children: React.ReactNode}) {
    return (
        <div className="sticky z-30 bottom-[var(--tabbar-h)] md:static mt-6 -mx-4 px-4 py-3 md:mx-0 md:px-0 md:max-w-sm bg-gradient-to-t from-background via-background to-transparent">
            {children}
        </div>
    );
}

export default function ReelMaker({recipe, uid}: {recipe: Recipe; uid: string}) {
    const router = useRouter();
    const params = useSearchParams();
    const {fonts, ready: fontsReady} = useReelFonts();
    const [style, setStyle] = useState<ReelStyle>(rememberedStyle);
    const [script, setScript] = useState<ReelScript>(() => buildReelScript(recipe, window.location.host));
    const [photo, setPhoto] = useState<Picture | null>(null);
    const [photoLoading, setPhotoLoading] = useState(!!recipe.imageUrl);
    const [media, setMedia] = useState<ReadonlyMap<number, StepMedia>>(new Map());
    const [busyMedia, setBusyMedia] = useState<number | "photo" | null>(null);
    const [editing, setEditing] = useState<Editing | null>(() => {
        const first = script.steps.findIndex(s => s.included);
        return first < 0 ? "opening" : first;
    });
    const [job, setJob] = useState<Job | null>(null);
    const [error, setError] = useState<string | null>(null);
    const running = useRef<AbortController | null>(null);

    // The stage lives in the URL so the phone's back gesture goes back one stage, keeping the edits
    const asked = params.get("stage");
    const stage: Stage = asked === "make" ? (job ? "make" : "words") : asked === "words" ? "words" : "style";
    const goTo = (next: Stage) => {
        const url = new URLSearchParams(params.toString());
        url.set("stage", next);
        window.history.pushState(null, "", `?${url}`);
        window.scrollTo(0, 0);
    };
    const goBack = () => window.history.length > 1 ? router.back() : router.push("/");

    // Leaving the last screen stops the video being made
    useEffect(() => {
        if (asked !== "make") running.current?.abort();
    }, [asked]);

    useEffect(() => {
        let live = true;
        loadRecipePhoto(recipe.imageUrl).then(p => {
            if (!live) return;
            // Their own photo wins if they picked one while this was loading
            setPhoto(current => current ?? p);
            setPhotoLoading(false);
        });
        return () => {
            live = false;
        };
    }, [recipe.imageUrl]);

    const mediaRef = useRef(media);
    const videoUrl = job?.status === "done" ? job.url : null;
    useEffect(() => {
        mediaRef.current = media;
    }, [media]);
    useEffect(() => () => {
        running.current?.abort();
        mediaRef.current.forEach(releaseStepMedia);
    }, []);
    useEffect(() => () => {
        if (videoUrl) URL.revokeObjectURL(videoUrl);
    }, [videoUrl]);

    // Text widths depend on the fonts, so redraw once they're in
    const model = useMemo(() => buildModel(script, photo, media, fonts), [script, photo, media, fonts]);
    const ready = fontsReady && !photoLoading;

    const pickStyle = (id: ReelStyle) => {
        setStyle(id);
        try {
            localStorage.setItem(STYLE_KEY, id);
        } catch { /* private browsing: just don't remember it */ }
    };

    const editStep = (i: number, change: Partial<ReelStep>) =>
        setScript(s => ({...s, steps: s.steps.map((step, j) => j === i ? {...step, ...change} : step)}));

    const setStepMedia = (i: number, next: StepMedia | undefined) => {
        releaseStepMedia(media.get(i));
        setMedia(current => {
            const copy = new Map(current);
            if (next) copy.set(i, next);
            else copy.delete(i);
            return copy;
        });
    };

    const openMedia = async (slot: number | "photo", file: File) => {
        setBusyMedia(slot);
        setError(null);
        try {
            const next = await loadStepMedia(file);
            if (slot === "photo") setPhoto(next);
            else setStepMedia(slot, next);
        } catch (e) {
            setError(e instanceof MediaError ? e.message : "That file couldn’t be opened.");
        } finally {
            setBusyMedia(null);
        }
    };

    const make = async () => {
        const controller = new AbortController();
        running.current?.abort();
        running.current = controller;
        setJob({status: "making", progress: 0});
        goTo("make");
        try {
            const {blob, thumb, seconds} = await exportReel(style, model, {
                signal: controller.signal,
                onProgress: progress => !controller.signal.aborted && setJob({status: "making", progress}),
            });
            let saved = true;
            try {
                await saveReel({
                    id: crypto.randomUUID(), uid, recipeId: recipe.recipeId ?? "", title: script.title, style,
                    createdAt: Date.now(), seconds, video: blob, thumb,
                });
            } catch (e) {
                // Out of space, or private browsing. The video itself is fine, so still hand it over.
                console.error("Couldn't keep the reel:", e);
                saved = false;
            }
            if (!controller.signal.aborted) setJob({status: "done", video: blob, url: URL.createObjectURL(blob), saved});
        } catch (e) {
            if (controller.signal.aborted) {
                // Unless another one has started since
                if (running.current === controller) setJob(null);
                return;
            }
            console.error("Couldn't make the reel:", e);
            setJob({status: "failed", message: e instanceof ReelExportError ? e.message : "Something went wrong while making the video."});
        }
    };

    const styleName = REEL_STYLES.find(s => s.id === style)!.name;
    const numberOf = (i: number) => script.steps[i].included ? script.steps.slice(0, i + 1).filter(s => s.included).length : null;
    const stepCount = model.steps.length;

    // Loop the part being edited
    const scene = model.scenes.find(s =>
        editing === "opening" ? s.kind === "intro"
            : editing === "ending" ? s.kind === "end"
                : editing !== null && s.kind === "step" && s.step === (numberOf(editing) ?? 0) - 1);
    const range = scene && {start: scene.start, end: scene.start + scene.length};

    const firstStep = model.scenes.find(s => s.kind === "step")?.start ?? 0;

    return (
        <div className="max-w-5xl mx-auto px-4 md:px-8 pb-6">
            <FloatingAlert message={error} type="error" onDismiss={() => setError(null)}/>
            <header className="flex items-center gap-1 -ml-2 mb-4 md:mb-8">
                <button type="button" onClick={goBack} aria-label="Back" className="pressable w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-on-surface/5">
                    <span className="material-symbols-outlined" aria-hidden="true">arrow_back_ios_new</span>
                </button>
                <h1 className="font-headline text-[1.75rem] md:text-4xl font-bold leading-tight text-on-surface">{TITLES[stage]}</h1>
            </header>

            {stage === "style" && (
                <>
                    <div role="radiogroup" aria-label="Reel style" className="grid gap-2.5 md:grid-cols-3 md:gap-5">
                        {REEL_STYLES.map(option => (
                            <button
                                key={option.id}
                                type="button"
                                role="radio"
                                aria-checked={style === option.id}
                                onClick={() => pickStyle(option.id)}
                                className={`pressable flex md:flex-col items-center md:items-stretch gap-4 md:gap-5 p-3 md:p-5 rounded-3xl text-left ${
                                    style === option.id ? "bg-surface-container-lowest ring-[3px] ring-inset ring-primary" : "bg-surface-container"
                                }`}
                            >
                                {ready
                                    ? <ReelPlayer style={option.id} model={model} from={firstStep} className="w-[104px] md:w-full shrink-0 rounded-2xl"/>
                                    : <span className="shimmer block w-[104px] md:w-full shrink-0 aspect-[9/16] rounded-2xl"/>}
                                <span className="block space-y-1">
                                    <span className="block font-headline text-xl font-bold text-on-surface">{option.name}</span>
                                    <span className="block font-body text-[15px] leading-snug text-on-surface-variant">{option.description}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                    <BottomAction>
                        <button type="button" onClick={() => goTo("words")} disabled={!ready} className={primaryButton}>Next: check the words</button>
                    </BottomAction>
                </>
            )}

            {stage === "words" && (
                <div className="md:grid md:grid-cols-[18rem_1fr] md:gap-12 md:items-start">
                    <div className="sticky z-20 top-[calc(3.5rem+env(safe-area-inset-top))] md:top-24 flex md:flex-col gap-4 -mx-4 px-4 md:mx-0 md:px-0 pb-3 md:pb-0 bg-background">
                        {ready
                            ? <ReelPlayer style={style} model={model} range={range} resolution={540} className="w-[124px] md:w-full shrink-0 rounded-2xl md:rounded-3xl"/>
                            : <span className="shimmer block w-[124px] md:w-full shrink-0 aspect-[9/16] rounded-2xl"/>}
                        <div className="space-y-1.5 pt-1">
                            <p className="font-headline text-lg font-bold leading-snug text-on-surface">{recipe.name}</p>
                            <p className="font-body text-[15px] text-on-surface-variant">{styleName}, {Math.round(model.duration)} sec</p>
                            <p className="font-body text-[15px] text-on-surface-variant">Shortened from your recipe so it reads fast. Change anything.</p>
                        </div>
                    </div>

                    <div>
                        {style === "cards" && !photo && !photoLoading && (
                            <div className="mb-3 p-4 rounded-[1.25rem] bg-secondary-fixed text-on-secondary-fixed space-y-3">
                                <p className="font-body text-[15px]">
                                    {recipe.imageUrl ? "The dish photo couldn’t be used in a video" : "This recipe has no photo"}, so the cards show drawings. Add one for the opening and ending.
                                </p>
                                <FileButton label="Add a dish photo" accept="image/*" busy={busyMedia === "photo"} onFile={f => openMedia("photo", f)}/>
                            </div>
                        )}
                        <ol className="space-y-1.5">
                            <TextSection label="Opening" summary={script.title} open={editing === "opening"} onOpen={() => setEditing("opening")}>
                                <TextField label="Title" value={script.title} onChange={title => setScript(s => ({...s, title}))}/>
                                {style !== "line" && photo && (
                                    <FileButton label="Change the dish photo" accept="image/*" busy={busyMedia === "photo"} onFile={f => openMedia("photo", f)}/>
                                )}
                            </TextSection>
                            {script.steps.map((step, i) => (
                                <StepEditor
                                    key={i}
                                    step={step}
                                    number={numberOf(i)}
                                    style={style}
                                    open={editing === i}
                                    hasMedia={media.has(i)}
                                    mediaBusy={busyMedia === i}
                                    onOpen={() => setEditing(editing === i ? null : i)}
                                    onChange={change => editStep(i, change)}
                                    onMedia={file => openMedia(i, file)}
                                    onRemoveMedia={() => setStepMedia(i, undefined)}
                                />
                            ))}
                            <TextSection label="Ending" summary={script.ending} open={editing === "ending"} onOpen={() => setEditing("ending")}>
                                <TextField label="Last line" value={script.ending} onChange={ending => setScript(s => ({...s, ending}))}/>
                                <TextField label="Your name or link" value={script.signOff} onChange={signOff => setScript(s => ({...s, signOff}))} hint="For example, your Instagram handle."/>
                            </TextSection>
                        </ol>
                        <BottomAction>
                            <button type="button" onClick={make} disabled={!ready || !stepCount || busyMedia !== null} className={primaryButton}>
                                {stepCount ? "Make the video" : "Show at least one step"}
                            </button>
                        </BottomAction>
                    </div>
                </div>
            )}

            {stage === "make" && job && (
                <div className="max-w-sm mx-auto flex flex-col items-center gap-6">
                    {job.status === "done" ? (
                        <video src={job.url} controls playsInline muted autoPlay loop aria-label={`${script.title} reel`} className={`block ${REEL_SIZE} aspect-[9/16] rounded-3xl bg-surface-container-high ring-1 ring-on-surface/10`}/>
                    ) : (
                        // Holding still while encoding leaves the phone's power for the video
                        <StillReel style={style} model={model} progress={job.status === "making" ? job.progress : 0}/>
                    )}

                    <div aria-live="polite" className="w-full space-y-4">
                        {job.status === "making" && (
                            <>
                                <p className="font-headline text-xl font-bold text-on-surface">Making it on this device</p>
                                <div role="progressbar" aria-label="Making the video" aria-valuenow={Math.round(job.progress * 100)} className="h-3 rounded-full bg-surface-container-highest overflow-hidden">
                                    <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{width: `${job.progress * 100}%`}}/>
                                </div>
                                <p className="font-body text-on-surface-variant">Keep this screen open. The video isn’t uploaded.</p>
                                <button type="button" onClick={goBack} className="pressable w-full h-12 rounded-full bg-surface-container-high text-on-surface font-body font-semibold">Cancel</button>
                            </>
                        )}
                        {job.status === "failed" && (
                            <>
                                <p className="font-headline text-xl font-bold text-on-surface">The video wasn’t made</p>
                                <p className="font-body text-on-surface-variant">{job.message}</p>
                                <button type="button" onClick={goBack} className={primaryButton}>Back to the words</button>
                            </>
                        )}
                        {job.status === "done" && (
                            <>
                                <div className="flex items-center gap-3.5">
                                    <span className={`pop-in w-11 h-11 shrink-0 rounded-full flex items-center justify-center ${job.saved ? "bg-primary-fixed text-on-primary-fixed" : "bg-secondary-fixed text-on-secondary-fixed"}`}>
                                        <span className="material-symbols-outlined" aria-hidden="true">{job.saved ? "check" : "priority_high"}</span>
                                    </span>
                                    <div>
                                        <p className="font-headline text-xl font-bold leading-tight text-on-surface">{job.saved ? "Saved on this device" : "Save it before you leave"}</p>
                                        <p className="font-body text-[15px] text-on-surface-variant">
                                            {formatSize(job.video.size)} video. {job.saved ? "It wasn’t uploaded." : "There wasn’t room to keep it in the app."}
                                        </p>
                                    </div>
                                </div>
                                <ShareReelButton title={script.title} video={job.video}/>
                                <Link href="/my-reels" className="pressable h-11 rounded-full flex items-center justify-center font-body font-semibold text-primary">See my reels</Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/** The frame being encoded, near enough, without playing. */
function StillReel({style, model, progress}: {style: ReelStyle; model: ReturnType<typeof buildModel>; progress: number}) {
    const step = Math.floor(progress * model.scenes.length * .999);
    const {start, length} = model.scenes[step];
    const range = useMemo(() => ({start: start + length * .6, end: start + length * .6 + .05}), [start, length]);
    return <ReelPlayer style={style} model={model} range={range} className={`${REEL_SIZE} rounded-3xl`}/>;
}

function TextSection({label, summary, open, onOpen, children}: {label: string; summary: string; open: boolean; onOpen: () => void; children: React.ReactNode}) {
    return (
        <li className={`rounded-[1.25rem] transition-colors ${open ? "bg-surface-container-highest" : "bg-surface-container"}`}>
            <button type="button" onClick={onOpen} aria-expanded={open} className="w-full min-h-12 px-4 py-2 flex items-baseline gap-3 text-left">
                <span className="font-headline font-bold text-on-surface">{label}</span>
                <span className="flex-1 truncate font-body text-on-surface-variant">{summary}</span>
            </button>
            <Presence show={open}>
                <div className="px-3 pb-3 space-y-3">{children}</div>
            </Presence>
        </li>
    );
}
