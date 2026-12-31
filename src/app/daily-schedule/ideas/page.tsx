"use client";

import React, {useCallback, useEffect, useRef, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {User} from "firebase/auth";
import {AiGate, AiScreen, primaryButton, quietButton, Thinking} from "@/app/components/ai/AiPage";
import {saveDraft} from "@/app/components/ai/RecipeDraft";
import {useTaste} from "@/app/components/ai/useTaste";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import Spinner from "@/app/components/baseComponents/Spinner";
import {addRecipeToSlot} from "@/app/utils/firebaseUtils/DailySchedule";
import {askAi, errorText} from "@/lib/ai/client";
import {dayName, dayPhrase, emptyDinnerDays, pickLibrary} from "@/lib/ai/taste";
import {DinnerIdea} from "@/lib/ai/types";

type Status = "writing" | "added" | "failed";

// The last ideas shown, so looking at the taste page and coming back doesn't pay for new ones
let last: {key: string; ideas: DinnerIdea[]; shown: string[]} | null = null;

function Ideas({user, taste}: {user: User; taste: ReturnType<typeof useTaste>}) {
    const router = useRouter();
    const {invalidate} = useRecipes();
    const {recipes, facts} = taste;
    const [never] = useState(taste.prefs!.never);
    // Fixed on arrival: a day that has just been filled stays on screen
    const [days] = useState(() => emptyDinnerDays(recipes, taste.schedules!));
    const key = JSON.stringify([user.uid, days, never, facts.map(f => f.id)]);
    const [ideas, setIdeas] = useState<DinnerIdea[]>(() => last?.key === key ? last.ideas : []);
    const [shown, setShown] = useState<string[]>(() => last?.key === key ? last.shown : []);
    const [skipped, setSkipped] = useState<Set<string>>(new Set());
    const [status, setStatus] = useState<Record<string, Status>>({});
    const [asking, setAsking] = useState<"all" | string | null>(null);
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const started = useRef(false);

    const ask = useCallback(async (forDays: string[], exclude: string[], keep: DinnerIdea[]) => {
        setError(null);
        setAsking(forDays.length === 1 && keep.length ? forDays[0] : "all");
        try {
            const plannedIds = new Set(taste.schedules!.flatMap(s => s.dinner ?? []));
            const planned = recipes.filter(r => plannedIds.has(r.recipeId!));
            const {dinners} = await askAi(user, "week", {
                days: forDays,
                avoid: never,
                exclude,
                planned: [...planned.map(r => r.name), ...keep.map(i => i.name)],
                taste: facts.map(f => f.text),
                library: pickLibrary(recipes.filter(r => !plannedIds.has(r.recipeId!)), {uid: user.uid, never, dinnerOnly: true}),
            });
            const next = [...keep.filter(i => !forDays.includes(i.day)), ...dinners].sort((a, b) => days.indexOf(a.day) - days.indexOf(b.day));
            const seen = [...exclude, ...dinners.map(d => d.name)];
            last = {key, ideas: next, shown: seen};
            setIdeas(next);
            setShown(seen);
        } catch (e) {
            setError(errorText(e));
        } finally {
            setAsking(null);
        }
    }, [user, taste.schedules, recipes, never, facts, days, key]);

    useEffect(() => {
        if (started.current || !days.length || ideas.length) return;
        started.current = true;
        ask(days, [], []);
    }, [ask, days, ideas.length]);

    const chosen = ideas.filter(i => !skipped.has(i.day) && status[i.day] !== "added");
    const allDone = ideas.length > 0 && ideas.every(i => status[i.day] === "added" || skipped.has(i.day)) && Object.values(status).includes("added");

    const addOne = async (idea: DinnerIdea) => {
        setStatus(s => ({...s, [idea.day]: "writing"}));
        try {
            let id = idea.recipeId;
            if (!id) {
                const {recipe} = await askAi(user, "chat", {
                    messages: [{role: "user", text: `Write the full recipe for "${idea.name}" for dinner, about ${idea.minutes} minutes in total.`}],
                    avoid: never,
                });
                if (!recipe) throw new Error("No recipe came back");
                id = await saveDraft(recipe, user);
                // From here it's a saved recipe: trying again must not write and save a second copy
                setIdeas(list => {
                    const next = list.map(i => i.day === idea.day ? {...i, recipeId: id, name: recipe.name} : i);
                    if (last?.key === key) last = {...last, ideas: next};
                    return next;
                });
            }
            await addRecipeToSlot(idea.day, "dinner", id, user.uid);
            setStatus(s => ({...s, [idea.day]: "added"}));
        } catch (e) {
            console.error("Error adding dinner:", e);
            setStatus(s => ({...s, [idea.day]: "failed"}));
        }
    };

    const addChosen = async () => {
        setAdding(true);
        const queue = [...chosen];
        // Two at a time: quick for a whole week without hitting the AI's rate limit
        await Promise.all([0, 1].map(async () => {
            for (let idea = queue.shift(); idea; idea = queue.shift()) await addOne(idea);
        }));
        last = null;
        invalidate();
        setAdding(false);
    };

    if (!days.length) return (
        <AiScreen title="Dinner ideas" back="/daily-schedule">
            <div className="pt-4 space-y-4">
                <h1 className="font-headline text-3xl font-bold">Every dinner is planned</h1>
                <p className="font-body text-on-surface-variant">Clear a dinner in your planner to get ideas for it.</p>
                <Link href="/daily-schedule" className={`${primaryButton} w-fit`}>Open the planner</Link>
            </div>
        </AiScreen>
    );

    const failedCount = Object.values(status).filter(s => s === "failed").length;
    const n = chosen.length;

    return (
        <AiScreen
            title="Dinner ideas"
            back="/daily-schedule"
            bar={ideas.length > 0 && (allDone ? (
                <button type="button" onClick={() => router.push("/daily-schedule")} className={`${primaryButton} flex-1`}>See my plan</button>
            ) : (
                <button type="button" onClick={addChosen} disabled={adding || !!asking || n === 0} className={`${primaryButton} flex-1`}>
                    {adding && <Spinner/>}
                    {adding ? "Adding…" : n === 0 ? "Pick at least one" : failedCount ? "Try the rest again" : `Add ${n} ${n === 1 ? "dinner" : "dinners"} to my plan`}
                </button>
            ))}
        >
            <div className="pt-2 space-y-5">
                <header className="space-y-1">
                    <h1 className="font-headline text-[1.75rem] font-bold leading-tight text-balance">Dinner for {days.length === 7 ? "the whole week" : dayPhrase(days)}</h1>
                    <Link href="/daily-schedule/taste" className="inline-flex items-center gap-1 min-h-9 font-body text-[15px] font-semibold text-primary">
                        {facts.length ? "Based on your taste" : "Tell it what to avoid"}
                        <span className="material-symbols-outlined text-[19px]" aria-hidden="true">chevron_right</span>
                    </Link>
                </header>
                {asking === "all" && <Thinking label="Looking for dinners you’d like…"/>}
                {error && (
                    <div className="space-y-3">
                        <p role="alert" className="font-body text-sm text-error">{error}</p>
                        {!ideas.length && <button type="button" onClick={() => ask(days, [], [])} className={quietButton}>Try again</button>}
                    </div>
                )}
                <ul className="space-y-3">
                    {ideas.map((idea, i) => {
                        const saved = idea.recipeId ? recipes.find(r => r.recipeId === idea.recipeId) : undefined;
                        const state = status[idea.day];
                        const locked = adding || !!asking || state === "added";
                        return (
                            <li key={idea.day} style={{"--i": i} as React.CSSProperties} className="rise-in rounded-3xl bg-surface-container-lowest p-4 space-y-3">
                                <div className="flex items-center justify-between min-h-8">
                                    <span className="font-body text-[15px] font-semibold text-primary">{dayName(idea.day)}</span>
                                    {state === "added" ? (
                                        <span className="pop-in flex items-center gap-1 font-body text-sm font-semibold text-primary">
                                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>In your plan
                                        </span>
                                    ) : state === "writing" ? (
                                        <span className="flex items-center gap-2 font-body text-sm text-on-surface-variant"><Spinner/>{idea.recipeId ? "Adding…" : "Writing the recipe…"}</span>
                                    ) : (
                                        <label className="flex items-center gap-2.5 min-h-11 -my-1.5 font-body text-sm font-semibold cursor-pointer">
                                            Add<span className="sr-only"> {idea.name} on {dayName(idea.day)}</span>
                                            <input type="checkbox" checked={!skipped.has(idea.day)} disabled={locked} className="w-6 h-6 accent-primary"
                                                onChange={() => setSkipped(s => { const next = new Set(s); if (!next.delete(idea.day)) next.add(idea.day); return next; })}/>
                                        </label>
                                    )}
                                </div>
                                <div className="flex gap-3.5">
                                    <span className="w-[68px] h-[68px] flex-shrink-0 rounded-2xl overflow-hidden bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center">
                                        {saved ? <RecipeImage src={saved.imageUrl} width={68} height={68} className="w-full h-full object-cover"/>
                                            : <span className="material-symbols-outlined !text-[32px]" aria-hidden="true">skillet</span>}
                                    </span>
                                    <div className="min-w-0 space-y-1">
                                        <h2 className="font-headline text-lg font-bold leading-tight">{idea.name}</h2>
                                        <p className="font-body text-sm text-on-surface-variant">{idea.recipeId ? "From your recipes" : "New"}{idea.minutes > 0 && ` · ${idea.minutes} min`}</p>
                                    </div>
                                </div>
                                {state === "failed" && <p role="alert" className="font-body text-sm text-error">This one didn’t get added.</p>}
                                {state !== "added" && (
                                    <div className="flex items-center gap-3">
                                        <p className="flex-1 font-body text-sm text-on-surface-variant">{idea.why}</p>
                                        <button type="button" disabled={locked} aria-label={`Swap ${dayName(idea.day)}`}
                                            onClick={() => { setStatus(s => { const next = {...s}; delete next[idea.day]; return next; }); ask([idea.day], shown, ideas); }}
                                            className="pressable h-11 px-4 rounded-full bg-surface-container font-body text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50">
                                            {asking === idea.day ? <Spinner/> : <span className="material-symbols-outlined text-[20px]" aria-hidden="true">swap_horiz</span>}
                                            Swap
                                        </button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {ideas.some(i => !i.recipeId) && !allDone && (
                    <p className="font-body text-sm text-on-surface-variant">New dinners are written in full when you add them, and saved to your recipes, private to you.</p>
                )}
            </div>
        </AiScreen>
    );
}

function IdeasLoader({user}: {user: User}) {
    const taste = useTaste(user.uid, true);
    if (taste.failed) return (
        <AiScreen title="Dinner ideas" back="/daily-schedule">
            <p role="alert" className="pt-4 font-body text-error">Couldn’t load your plan. Check your connection and open this page again.</p>
        </AiScreen>
    );
    if (taste.loading) return <LoaderComponent loading={true}/>;
    return <Ideas user={user} taste={taste}/>;
}

export default function IdeasPage() {
    return <AiGate>{user => <IdeasLoader key={user.uid} user={user}/>}</AiGate>;
}
