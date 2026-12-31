"use client";

import React, {useMemo, useState} from "react";
import {AuthenticationGate} from "@/app/components/AuthenticationGate";
import {FloatingAlert} from "@/app/components/Alerts";
import NutritionCheck from "@/app/components/NutritionCheck";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {canManageRecipe} from "@/app/config/roles";
import {Recipe} from "@/app/data/DataInterface";
import {updateRecipeNutrition} from "@/app/utils/firebaseUtils/Recipe";
import {useFoodIndex} from "@/app/utils/useFoodIndex";
import {checkNutrition, NutritionReport} from "@/lib/nutrition/validate";

const GROUPS: {verdicts: NutritionReport["verdict"][]; title: string}[] = [
    {verdicts: ["off"], title: "Numbers look wrong"},
    {verdicts: ["missing"], title: "No nutrition entered"},
    {verdicts: ["partial", "unavailable"], title: "Can’t be fully checked"},
    {verdicts: ["ok"], title: "Checked"},
];

export default function NutritionCheckPage() {
    const {user, role} = useAuth();
    const {recipes, loading, invalidate} = useRecipes();
    const {index, failed} = useFoodIndex(true);
    const [error, setError] = useState<string | null>(null);

    const results = useMemo(
        () => index ? recipes.map(recipe => ({recipe, verdict: checkNutrition(recipe, index).verdict})) : null,
        [index, recipes],
    );
    const fits = results?.filter(r => r.verdict === "ok").length ?? 0;

    const apply = async (recipe: Recipe, nutrition: NonNullable<Recipe["nutrition"]>) => {
        try {
            await updateRecipeNutrition(recipe, nutrition);
            invalidate();
        } catch (e) {
            console.error("Error saving nutrition:", e);
            setError(`Couldn’t save ${recipe.name}. Please try again.`);
        }
    };

    return (
        <AuthenticationGate>
            <FloatingAlert message={error} type="error" onDismiss={() => setError(null)}/>
            <div className="max-w-3xl mx-auto rise-in">
                <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">Nutrition check</h1>
                <p className="font-body text-on-surface-variant mt-2">
                    Every recipe’s nutrition compared with what its ingredients add up to in USDA data.
                </p>
                {failed ? (
                    <p role="alert" className="mt-8 font-body text-error">Couldn’t load the USDA data. Check your connection and reload the page.</p>
                ) : loading || !results ? (
                    <p className="mt-8 font-body text-on-surface-variant">Checking recipes…</p>
                ) : (
                    <>
                        <p className="mt-6 font-headline text-xl font-bold text-on-surface">{fits} of {results.length} recipes fit</p>
                        {GROUPS.map(({verdicts, title}) => {
                            const group = results.filter(r => verdicts.includes(r.verdict));
                            return group.length > 0 && (
                                <section key={title} className="mt-8">
                                    <h2 className="font-headline text-2xl font-bold text-on-surface">
                                        {title} <span className="font-label text-sm font-normal text-on-surface-variant">{group.length}</span>
                                    </h2>
                                    <ul className="mt-3 space-y-3">
                                        {group.map(({recipe}) => (
                                            <li key={recipe.recipeId} className="rounded-2xl bg-surface-container-lowest p-4">
                                                <h3 className="font-headline text-lg font-bold text-on-surface">{recipe.name}</h3>
                                                <NutritionCheck
                                                    className="mt-2"
                                                    recipe={recipe}
                                                    onApply={canManageRecipe(user?.uid, role, recipe) ? n => apply(recipe, n) : undefined}
                                                />
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            );
                        })}
                    </>
                )}
            </div>
        </AuthenticationGate>
    );
}
