"use client";

import React, {useState} from "react";
import {useRouter} from "next/navigation";
import {User} from "firebase/auth";
import AddToPlan from "@/app/components/AddToPlan";
import {AiScreen, primaryButton} from "@/app/components/ai/AiPage";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";
import Spinner from "@/app/components/baseComponents/Spinner";
import {addRecipeToFirebase} from "@/app/utils/firebaseUtils/Recipe";
import {getUserDisplayName} from "@/app/utils/firebaseUtils/User";
import {formatIngredient} from "@/app/utils/ingredientUtils";
import {stashDraft} from "@/lib/ai/client";
import {DraftRecipe} from "@/lib/ai/types";

/** Save an AI recipe to the person's own collection, private to them. Returns its id. */
export async function saveDraft(recipe: DraftRecipe, user: User): Promise<string> {
    // As in the recipe form: never fall back to the email, which would show on shared copies.
    const author = await getUserDisplayName(user.uid).catch(() => null) || user.displayName || undefined;
    return addRecipeToFirebase({...recipe, ageGroup: [], createdByName: author}, user.uid);
}

export function AiNote() {
    return (
        <p className="rounded-2xl bg-secondary-fixed text-on-secondary-fixed px-4 py-3.5 flex gap-3 font-body text-sm leading-relaxed">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">info</span>
            <span>Written by AI and not cooked yet. Taste as you go and check the timings. If anyone has an allergy, check every ingredient.</span>
        </p>
    );
}

export function Method({steps}: {steps: string[]}) {
    return (
        <section>
            <h2 className="font-headline text-2xl font-bold mb-5">Method</h2>
            <ol className="space-y-5">
                {steps.map((step, i) => (
                    <li key={i} className="relative pl-12">
                        <span className="absolute left-0 top-0 w-8 h-8 flex items-center justify-center bg-primary-fixed text-on-primary-fixed rounded-full font-headline font-bold text-sm" aria-hidden="true">{i + 1}</span>
                        <p className="font-body leading-relaxed pt-1">{step}</p>
                    </li>
                ))}
            </ol>
        </section>
    );
}

export function IngredientList({recipe}: {recipe: DraftRecipe}) {
    return (
        <section>
            <h2 className="font-headline text-2xl font-bold mb-4">Ingredients</h2>
            <ul className="space-y-2.5">
                {recipe.ingredients.map((ingredient, i) => (
                    <li key={i} className="flex gap-3 font-body leading-snug">
                        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" aria-hidden="true"/>
                        {formatIngredient(ingredient)}
                    </li>
                ))}
            </ul>
        </section>
    );
}

interface SaveBarProps {
    recipe: DraftRecipe;
    user: User;
    savedId?: string;
    onSaved: (id: string) => void;
    label?: string;
}

/** Save, and put the saved recipe in the plan. Adding to the plan saves it first. */
export function SaveBar({recipe, user, savedId, onSaved, label = "Save to my recipes"}: SaveBarProps) {
    const {invalidate} = useRecipes();
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [planOpen, setPlanOpen] = useState(false);

    const save = async (): Promise<boolean> => {
        if (savedId) return true;
        setSaving(true);
        setFailed(false);
        try {
            onSaved(await saveDraft(recipe, user));
            invalidate();
            return true;
        } catch (e) {
            console.error("Error saving AI recipe:", e);
            setFailed(true);
            return false;
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className="flex-1 min-w-0">
                {failed && <p role="alert" className="mb-2 font-body text-sm text-error">Couldn’t save it. Check your connection and try again.</p>}
                {savedId ? (
                    <p role="status" className="h-12 rounded-full bg-primary-fixed text-on-primary-fixed font-body font-semibold flex items-center justify-center gap-2">
                        <span className="pop-in material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                        Saved, private to you
                    </p>
                ) : (
                    <button type="button" onClick={save} disabled={saving} className={`${primaryButton} w-full`}>
                        {saving && <Spinner/>}{saving ? "Saving…" : label}
                    </button>
                )}
            </div>
            <button
                type="button"
                disabled={saving}
                onClick={async () => { if (await save()) setPlanOpen(true); }}
                aria-label={savedId ? "Add to plan" : "Save and add to plan"}
                className="pressable self-end w-12 h-12 flex-shrink-0 rounded-full bg-secondary-container text-on-secondary-fixed flex items-center justify-center disabled:opacity-60"
            >
                <span className="material-symbols-outlined" aria-hidden="true">calendar_add_on</span>
            </button>
            <Sheet open={planOpen} onClose={() => setPlanOpen(false)} title="Add to plan">
                <SheetDragArea className="px-6 pt-8">
                    <h2 className="font-headline text-2xl font-bold">{recipe.name}</h2>
                </SheetDragArea>
                <div className="pb-8 -mx-0">
                    <AddToPlan recipe={{...recipe, recipeId: savedId}}/>
                    <div className="px-6 pt-5">
                        <button type="button" onClick={() => setPlanOpen(false)} className="pressable w-full h-12 rounded-full bg-surface-container-high font-body font-semibold">Done</button>
                    </div>
                </div>
            </Sheet>
        </>
    );
}

interface RecipeDraftProps {
    recipe: DraftRecipe;
    user: User;
    savedId?: string;
    onSaved: (id: string) => void;
    onBack: () => void;
}

/** A finished AI recipe, before or after it is saved. */
export default function RecipeDraft({recipe, user, savedId, onSaved, onBack}: RecipeDraftProps) {
    const router = useRouter();
    const stats = [
        {icon: "schedule", label: "Prep", value: recipe.prepTime, unit: "min"},
        {icon: "cooking", label: "Cook", value: recipe.cookTime, unit: "min"},
        {icon: "group", label: "Serves", value: recipe.servings, unit: ""},
    ].filter(s => s.value > 0);
    const nutrition = [
        {label: "Calories", value: recipe.nutrition.calories, unit: "kcal"},
        {label: "Protein", value: recipe.nutrition.protein, unit: "g"},
        {label: "Carbs", value: recipe.nutrition.carbohydrates, unit: "g"},
        {label: "Fat", value: recipe.nutrition.fats, unit: "g"},
        {label: "Fiber", value: recipe.nutrition.fiber, unit: "g"},
        {label: "Sugar", value: recipe.nutrition.sugar, unit: "g"},
    ].filter(n => (n.value ?? 0) > 0);

    return (
        <AiScreen title="New recipe" back={onBack} bar={<SaveBar recipe={recipe} user={user} savedId={savedId} onSaved={onSaved}/>}>
            <div className="rise-in space-y-7">
                <div className="h-44 -mx-5 sm:mx-0 sm:rounded-3xl bg-primary-fixed text-on-primary-fixed-variant flex flex-col items-center justify-center gap-2">
                    <span className="material-symbols-outlined !text-[60px]" aria-hidden="true">skillet</span>
                    <p className="font-body text-sm font-semibold">Add your photo when you cook it</p>
                </div>
                <header className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                        {recipe.mealType.map(tag => (
                            <span key={tag} className="px-2.5 py-1 bg-secondary-fixed text-on-secondary-fixed rounded-full text-xs font-semibold capitalize font-label">{tag}</span>
                        ))}
                    </div>
                    <h1 className="font-headline text-[2rem] font-bold leading-[1.1] text-balance">{recipe.name}</h1>
                </header>
                <div className="flex flex-wrap gap-x-7 gap-y-4">
                    {stats.map(s => (
                        <div key={s.label} className="flex items-center gap-2.5">
                            <span className="material-symbols-outlined text-primary text-[22px]" aria-hidden="true">{s.icon}</span>
                            <div>
                                <p className="font-label text-xs font-semibold text-on-surface-variant">{s.label}</p>
                                <p className="font-headline font-bold text-lg leading-tight">{s.value} <span className="text-sm font-normal text-on-surface-variant">{s.unit}</span></p>
                            </div>
                        </div>
                    ))}
                </div>
                {nutrition.length > 0 && (
                    <div>
                        <dl className="grid grid-cols-3 gap-2">
                            {nutrition.map(n => (
                                <div key={n.label} className="rounded-2xl bg-surface-container-low px-2 py-3 text-center">
                                    <dt className="font-label text-xs font-semibold text-on-surface-variant">{n.label}</dt>
                                    <dd className="font-headline text-lg font-bold tabular-nums">{n.value}<span className="ml-0.5 text-xs font-normal text-on-surface-variant">{n.unit}</span></dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-2 font-body text-sm text-on-surface-variant">Nutrition is an estimate per serving.</p>
                    </div>
                )}
                <AiNote/>
                <IngredientList recipe={recipe}/>
                <Method steps={recipe.steps}/>
                {!savedId && (
                    <button
                        type="button"
                        onClick={() => { stashDraft(recipe); router.push("/add-recipe"); }}
                        className="pressable h-11 px-5 rounded-full bg-surface-container-high font-body text-sm font-semibold flex items-center gap-2"
                    >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">edit</span>
                        Edit before saving
                    </button>
                )}
            </div>
        </AiScreen>
    );
}
