"use client";

import React, {useEffect, useState} from "react";
import Link from "next/link";
import {FloatingAlert} from "@/app/components/Alerts";
import ConfirmDialog from "@/app/components/baseComponents/ConfirmDialog";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";
import {ShareReelButton} from "@/app/components/reels/ReelActions";
import {deleteReel, listReels, SavedReel} from "@/lib/reels/reelStore";
import {formatSeconds, formatSize} from "@/lib/reels/share";
import {REEL_STYLES} from "@/lib/reels/types";

interface ShownReel extends SavedReel {
    thumbUrl: string;
}

const styleName = (reel: SavedReel) => REEL_STYLES.find(s => s.id === reel.style)?.name;

export default function MyReels({uid}: {uid: string}) {
    const [reels, setReels] = useState<ShownReel[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [playing, setPlaying] = useState<{reel: ShownReel; url: string} | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [deleting, setDeleting] = useState<ShownReel | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    useEffect(() => {
        let live = true;
        let urls: string[] = [];
        listReels(uid).then(found => {
            if (!live) return;
            const shown = found.map(r => ({...r, thumbUrl: URL.createObjectURL(r.thumb)}));
            urls = shown.map(r => r.thumbUrl);
            setReels(shown);
        }).catch(e => {
            console.error("Error reading reels:", e);
            if (!live) return;
            setReels([]);
            setError("Your reels couldn’t be read from this browser.");
        });
        return () => {
            live = false;
            urls.forEach(u => URL.revokeObjectURL(u));
        };
    }, [uid]);

    const play = (reel: ShownReel) => {
        setPlaying({reel, url: URL.createObjectURL(reel.video)});
        setSheetOpen(true);
    };

    const confirmDelete = async () => {
        setConfirmOpen(false);
        if (!deleting) return;
        try {
            await deleteReel(deleting.id);
            setReels(list => list?.filter(r => r.id !== deleting.id) ?? null);
        } catch (e) {
            console.error("Error deleting reel:", e);
            setError("That reel couldn’t be deleted. Try again.");
        }
    };

    const total = reels?.reduce((sum, r) => sum + r.video.size, 0) ?? 0;

    return (
        <div className="max-w-5xl mx-auto px-5 md:px-8 pb-10">
            <FloatingAlert message={error} type="error" onDismiss={() => setError(null)}/>
            <h1 className="font-headline text-[2rem] md:text-5xl font-bold text-on-surface">My reels</h1>

            {reels === null ? (
                <div className="mt-6 grid gap-5 md:grid-cols-2" aria-busy="true">
                    {[0, 1].map(i => <div key={i} className="shimmer h-36 rounded-2xl"/>)}
                </div>
            ) : reels.length === 0 ? (
                <div className="mt-6 max-w-md space-y-5">
                    <p className="font-body text-on-surface-variant">No reels on this device yet. Open a recipe and choose Make a reel. Videos stay in the browser you made them in.</p>
                    <Link href="/" className="pressable lift inline-flex items-center h-12 px-6 rounded-full bg-primary text-on-primary font-body font-semibold">Choose a recipe</Link>
                </div>
            ) : (
                <>
                    <p className="mt-2 font-body text-on-surface-variant">
                        <span className="font-semibold text-on-surface">{formatSize(total)}</span> on this device. Clearing your browser data removes these, so share or save the ones you want to keep.
                    </p>
                    <ul className="mt-6 grid gap-5 md:grid-cols-2 md:gap-x-10">
                        {reels.map((reel, i) => (
                            <li key={reel.id} className="rise-in flex items-center gap-4" style={{"--i": i} as React.CSSProperties}>
                                <button type="button" onClick={() => play(reel)} aria-label={`Play ${reel.title}`} className="pressable relative w-[81px] shrink-0 aspect-[9/16] rounded-2xl overflow-hidden ring-1 ring-on-surface/10">
                                    {/* eslint-disable-next-line @next/next/no-img-element -- a local file; there's nothing to optimize */}
                                    <img src={reel.thumbUrl} alt="" className="w-full h-full object-cover"/>
                                    <span className="absolute inset-0 m-auto w-9 h-9 rounded-full material-thin flex items-center justify-center text-on-surface">
                                        <span className="material-symbols-outlined text-[22px]" style={{fontVariationSettings: "'FILL' 1"}} aria-hidden="true">play_arrow</span>
                                    </span>
                                </button>
                                <div className="flex-1 min-w-0">
                                    <h2 className="font-headline text-lg font-bold leading-snug text-on-surface line-clamp-2">{reel.title}</h2>
                                    <p className="font-body text-[15px] text-on-surface-variant">{styleName(reel)}, {formatSeconds(reel.seconds)}, {formatSize(reel.video.size)}</p>
                                    <div className="mt-2.5 flex gap-2">
                                        <ShareReelButton title={reel.title} video={reel.video} compact/>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDeleting(reel);
                                                setConfirmOpen(true);
                                            }}
                                            aria-label={`Delete ${reel.title}`}
                                            className="pressable w-14 h-11 rounded-full bg-error/10 text-error flex items-center justify-center"
                                        >
                                            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">delete</span>
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <Sheet
                open={sheetOpen}
                onClose={() => setSheetOpen(false)}
                title={playing?.reel.title ?? "Reel"}
                maxWidthClass="md:max-w-md"
                afterLeave={() => {
                    if (playing) URL.revokeObjectURL(playing.url);
                    setPlaying(null);
                }}
            >
                {playing && (
                    <>
                        <SheetDragArea className="px-5 pt-7 pb-3 flex items-center justify-between gap-3">
                            <h2 className="font-headline text-xl font-bold text-on-surface">{playing.reel.title}</h2>
                            <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close" className="pressable w-9 h-9 shrink-0 rounded-full bg-on-surface/5 flex items-center justify-center text-on-surface-variant">
                                <span className="material-symbols-outlined icon-turn text-[20px]" aria-hidden="true">close</span>
                            </button>
                        </SheetDragArea>
                        <div className="px-5 pb-6 space-y-5">
                            <video src={playing.url} controls playsInline autoPlay muted loop className="block mx-auto h-[56vh] max-w-full aspect-[9/16] rounded-3xl bg-surface-container-high"/>
                            <ShareReelButton title={playing.reel.title} video={playing.reel.video}/>
                        </div>
                    </>
                )}
            </Sheet>

            <ConfirmDialog
                isOpen={confirmOpen}
                title="Delete this reel?"
                message="It’s only on this device, so it can’t be brought back. The recipe stays."
                confirmLabel="Delete"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => setConfirmOpen(false)}
            />
        </div>
    );
}
