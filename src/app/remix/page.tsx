"use client";

import React, {Suspense, useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {User} from "firebase/auth";
import {AiGate, AiScreen, primaryButton, Thinking} from "@/app/components/ai/AiPage";
import {AiNote, IngredientList, Method, SaveBar} from "@/app/components/ai/RecipeDraft";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {Recipe} from "@/app/data/DataInterface";
import {fetchNeverList} from "@/app/utils/firebaseUtils/User";
import {askAi, errorText} from "@/lib/ai/client";
import {totalMinutes} from "@/lib/ai/taste";
import {AiTasks, MAX_MESSAGE_CHARS} from "@/lib/ai/types";

const CHANGES = ["Vegetarian", "Quick", "Spicy", "Mild for kids", "High protein", "Dairy free", "Low cost"];

function Remix({recipe, user}: {recipe: Recipe; user: User}) {
    const [chosen, setChosen] = useState<string[]>([]);
    const [note, setNote] = useState("");
    const [asking, setAsking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<AiTasks["remix"]["output"] | null>(null);
    const [savedId, setSavedId] = useState<string | undefined>();

    const remix = async () => {
        setAsking(true);
        setError(null);
        try {
            const avoid = await fetchNeverList(user.uid);
            const {name, prepTime, cookTime, servings, mealType, ingredients, steps, nutrition} = recipe;
            setResult(await askAi(user, "remix", {
                recipe: {name, prepTime, cookTime, servings, mealType, ingredients, steps, nutrition}, changes: chosen, note, avoid,
            }));
            setSavedId(undefined);
            window.scrollTo(0, 0);
        } catch (e) {
            setError(errorText(e));
        } finally {
            setAsking(false);
        }
    };

    const minutes = totalMinutes(recipe);

    if (result) {
        const next = result.recipe;
        const compare = [
            {label: "Time", was: minutes, now: totalMinutes(next), unit: "min"},
            {label: "Calories", was: recipe.nutrition?.calories ?? 0, now: next.nutrition.calories ?? 0, unit: "kcal"},
            {label: "Protein", was: recipe.nutrition?.protein ?? 0, now: next.nutrition.protein ?? 0, unit: "g"},
        ].filter(c => c.now > 0);
        return (
            <AiScreen
                title="Remix"
                back={() => setResult(null)}
                bar={<SaveBar recipe={next} user={user} savedId={savedId} onSaved={setSavedId} label="Save as a new recipe"/>}
            >
                <div className="rise-in pt-2 space-y-7">
                    <header className="space-y-3">
                        {chosen.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {chosen.map(c => <span key={c} className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed font-label text-xs font-semibold">{c}</span>)}
                            </div>
                        )}
                        <h1 className="font-headline text-[2rem] font-bold leading-[1.1] text-balance">{next.name}</h1>
                        <p className="font-body text-on-surface-variant">Remixed from {recipe.name}. Serves {next.servings}.</p>
                    </header>
                    <dl className="grid grid-cols-3 gap-2">
                        {compare.map(c => (
                            <div key={c.label} className="rounded-2xl bg-surface-container-low px-2 py-3 text-center">
                                <dt className="font-label text-xs font-semibold text-on-surface-variant">{c.label}</dt>
                                <dd className="font-headline text-lg font-bold tabular-nums">{c.now}<span className="ml-0.5 text-xs font-normal text-on-surface-variant">{c.unit}</span></dd>
                                {c.was > 0 && <dd className="font-body text-xs text-on-surface-variant tabular-nums">was {c.was}</dd>}
                            </div>
                        ))}
                    </dl>
                    {result.changes.length > 0 && (
                        <section>
                            <h2 className="font-headline text-2xl font-bold mb-4">What changed</h2>
                            <ul className="rounded-3xl bg-surface-container-lowest py-1.5 divide-y divide-on-surface/5">
                                {result.changes.map((c, i) => (
                                    <li key={i} className="px-4 py-3.5 space-y-1">
                                        {c.before && <p className="font-body text-sm text-on-surface-variant line-through"><span className="sr-only">Before: </span>{c.before}</p>}
                                        <p className="font-body font-semibold leading-snug">{c.after || "Left out"}</p>
                                        {c.why && <p className="font-body text-sm text-on-surface-variant">{c.why}</p>}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                    <AiNote/>
                    <IngredientList recipe={next}/>
                    <Method steps={next.steps}/>
                    <p className="font-body text-sm text-on-surface-variant">Nutrition is an estimate per serving.</p>
                </div>
            </AiScreen>
        );
    }

    return (
        <AiScreen
            title="Remix"
            back="/"
            bar={(
                <button type="button" onClick={remix} disabled={asking || (!chosen.length && !note.trim())} className={`${primaryButton} flex-1`}>
                    {asking ? "Remixing…" : "Remix it"}
                </button>
            )}
        >
            <div className="pt-2 space-y-7">
                <div className="rounded-2xl bg-surface-container-lowest p-3 flex items-center gap-4">
                    <span className="w-[60px] h-[60px] rounded-xl overflow-hidden flex-shrink-0">
                        <RecipeImage src={recipe.imageUrl} width={60} height={60} className="w-full h-full object-cover"/>
                    </span>
                    <span className="min-w-0">
                        <span className="block font-headline text-lg font-bold leading-tight">{recipe.name}</span>
                        <span className="block font-body text-sm text-on-surface-variant">
                            {[minutes > 0 && `${minutes} min`, (recipe.servings ?? 0) > 0 && `serves ${recipe.servings}`].filter(Boolean).join(" · ")}
                        </span>
                    </span>
                </div>
                <section className="space-y-4">
                    <div className="space-y-1.5">
                        <h1 className="font-headline text-3xl font-bold leading-tight">Make it more…</h1>
                        <p className="font-body text-on-surface-variant">Pick as many as you like.</p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        {CHANGES.map(c => {
                            const on = chosen.includes(c);
                            return (
                                <button key={c} type="button" aria-pressed={on} disabled={asking}
                                    onClick={() => setChosen(list => on ? list.filter(x => x !== c) : [...list, c])}
                                    className={`pressable h-12 px-5 rounded-full font-body text-[15px] font-semibold ${on ? "bg-primary text-on-primary" : "bg-surface-container-high"}`}>
                                    {c}
                                </button>
                            );
                        })}
                    </div>
                </section>
                <div className="space-y-2.5">
                    <label htmlFor="remix-note" className="font-body text-[15px] font-semibold">Anything else?</label>
                    <textarea id="remix-note" rows={3} value={note} maxLength={MAX_MESSAGE_CHARS} disabled={asking} onChange={e => setNote(e.target.value)}
                        placeholder="No coconut milk, or I only have one pan"
                        className="w-full resize-none rounded-2xl bg-surface-container px-4 py-3.5 font-body text-base outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant"/>
                </div>
                {asking && <Thinking label="Writing your version…"/>}
                {error && <p role="alert" className="font-body text-sm text-error">{error}</p>}
                <p className="flex gap-2.5 font-body text-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">lock</span>
                    Your original stays exactly as it is. The remix is saved as a new recipe.
                </p>
            </div>
        </AiScreen>
    );
}

function RemixPageContent() {
    const id = useSearchParams().get("recipe");
    const {recipes, loading} = useRecipes();
    const recipe = recipes.find(r => r.recipeId === id);
    return (
        <AiGate>
            {user => recipe ? <Remix key={recipe.recipeId} recipe={recipe} user={user}/> : loading ? <LoaderComponent loading={true}/> : (
                <AiScreen>
                    <div className="pt-8 space-y-4">
                        <h1 className="font-headline text-3xl font-bold">Recipe not found</h1>
                        <p className="font-body text-on-surface-variant">It may have been deleted or made private. Open another recipe and choose Remix.</p>
                        <Link href="/" className={`${primaryButton} w-fit`}>See recipes</Link>
                    </div>
                </AiScreen>
            )}
        </AiGate>
    );
}

export default function RemixPage() {
    return (
        <Suspense fallback={<LoaderComponent loading={true}/>}>
            <RemixPageContent/>
        </Suspense>
    );
}
