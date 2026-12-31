"use client";

import React, {useCallback, useEffect, useMemo, useState} from "react";
import {AuthenticationGate} from "@/app/components/AuthenticationGate";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {Alert} from "@/app/components/Alerts";
import {globalUserId} from "@/app/config/firebase";
import {isAdminRole} from "@/app/config/roles";
import {Recipe} from "@/app/data/DataInterface";
import {LIBRARY_RECIPES} from "@/app/data/libraryRecipes";
import {fetchAuthorCopies, fetchFromUser} from "@/app/utils/firebaseUtils/Recipe";
import {applyCleanup, CleanupPlan, planCleanup} from "@/app/utils/firebaseUtils/recipeCleanup";
import {formatIngredient} from "@/app/utils/ingredientUtils";

const FIELD_LABELS: Record<string, string> = {
    name: "Name", prepTime: "Prep time", cookTime: "Cook time", servings: "Servings",
    mealType: "Meal type", ageGroup: "Age group", ingredients: "Ingredients",
    steps: "Steps", nutrition: "Nutrition", createdByName: "Author name",
};

function showValue(field: string, value: unknown): React.ReactNode {
    if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
        return <span className="italic text-outline">none</span>;
    }
    if (field === "ingredients") {
        return <ul className="list-disc pl-4">{(value as Recipe["ingredients"])!.map((ing, n) =>
            <li key={n}>{formatIngredient(ing)}</li>)}</ul>;
    }
    if (field === "steps") {
        return <ol className="list-decimal pl-4 space-y-1">{(value as string[]).map((s, n) => <li key={n}>{s}</li>)}</ol>;
    }
    if (field === "nutrition") {
        const n = value as NonNullable<Recipe["nutrition"]>;
        return `${n.calories ?? "?"} kcal · protein ${n.protein ?? "?"} g · carbs ${n.carbohydrates ?? "?"} g · fat ${n.fats ?? "?"} g · fibre ${n.fiber ?? "?"} g`;
    }
    if (Array.isArray(value)) return value.join(", ");
    return String(value);
}

function PlanCard({plan, checked, onToggle}: {plan: CleanupPlan; checked: boolean; onToggle: () => void}) {
    const fields = Object.keys(plan.changes);
    const blocked = plan.blockedReason !== null;
    return (
        <li className="rounded-2xl bg-surface-container-lowest p-4">
            <div className="flex items-start gap-3">
                <input type="checkbox" className="mt-1.5 rounded text-primary" checked={checked && !blocked}
                       disabled={blocked} onChange={onToggle} aria-label={`Apply fixes to ${plan.name}`}/>
                <div className="flex-1 min-w-0">
                    <h3 className="font-headline text-lg font-bold text-on-surface">{plan.name}</h3>
                    <p className="font-label text-xs text-outline">
                        Changes: {fields.map(f => FIELD_LABELS[f] ?? f).join(", ")}
                    </p>
                    {blocked && <p className="font-label text-xs text-error mt-1">{plan.blockedReason}</p>}
                    <details className="mt-2">
                        <summary className="cursor-pointer font-label text-sm font-semibold text-primary">Before and after</summary>
                        <div className="mt-3 space-y-4">
                            {fields.map(field => (
                                <div key={field}>
                                    <p className="font-label text-xs uppercase tracking-widest font-bold text-on-surface-variant mb-1">
                                        {FIELD_LABELS[field] ?? field}
                                    </p>
                                    <div className="grid md:grid-cols-2 gap-3 font-body text-sm">
                                        <div className="rounded-xl bg-error/5 p-3">
                                            <p className="font-label text-[10px] uppercase text-error mb-1">Now</p>
                                            {showValue(field, (plan.current as unknown as Record<string, unknown>)[field])}
                                        </div>
                                        <div className="rounded-xl bg-primary/5 p-3">
                                            <p className="font-label text-[10px] uppercase text-primary mb-1">After</p>
                                            {showValue(field, plan.changes[field])}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </details>
                </div>
            </div>
        </li>
    );
}

async function loadPlans(uid: string, admin: boolean): Promise<CleanupPlan[]> {
    const library = await fetchFromUser(globalUserId);
    const own = uid === globalUserId ? [] : await fetchFromUser(uid);
    const authorCopies = admin ? await fetchAuthorCopies(library) : [];
    return planCleanup(library, own, LIBRARY_RECIPES, uid, admin, authorCopies);
}

export default function DataCleanupPage() {
    const {user, role} = useAuth();
    const admin = isAdminRole(role);
    const {invalidate} = useRecipes();
    const [plans, setPlans] = useState<CleanupPlan[] | null>(null);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [backedUp, setBackedUp] = useState(false);
    const [applying, setApplying] = useState(false);
    const [status, setStatus] = useState<{type: "success" | "error"; message: string} | null>(null);

    const showPlans = useCallback((next: CleanupPlan[]) => {
        setPlans(next);
        setSelected(new Set(next.filter(p => !p.blockedReason).map(p => p.recipeId)));
    }, []);

    const loadFailed = useCallback((e: unknown) => {
        console.error("Error loading recipes for cleanup:", e);
        setStatus({type: "error", message: "Couldn't load the recipes. Please try again."});
    }, []);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        loadPlans(user.uid, admin).then(next => { if (!cancelled) showPlans(next); }, loadFailed);
        return () => { cancelled = true; };
    }, [user, admin, showPlans, loadFailed]);

    const chosen = useMemo(
        () => (plans ?? []).filter(p => !p.blockedReason && selected.has(p.recipeId)),
        [plans, selected],
    );

    const blockedCount = (plans ?? []).filter(p => p.blockedReason).length;

    const downloadBackup = () => {
        const data = (plans ?? []).map(p => p.current);
        const blob = new Blob([JSON.stringify(data, null, 2)], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `recipe-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        setBackedUp(true);
    };

    const apply = async () => {
        if (!user) return;
        setApplying(true);
        setStatus(null);
        try {
            const count = await applyCleanup(chosen);
            setStatus({type: "success", message: `Updated ${count} recipe${count === 1 ? "" : "s"}.`});
            invalidate();
            showPlans(await loadPlans(user.uid, admin));
        } catch (e) {
            console.error("Error applying cleanup:", e);
            setStatus({type: "error", message: "Nothing was changed: the update failed. Check you're signed in to the right account and try again."});
        } finally {
            setApplying(false);
        }
    };

    const toggle = (id: string) => setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    return (
        <AuthenticationGate>
            <div className="max-w-4xl mx-auto rise-in">
                <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">Recipe data cleanup</h1>
                <p className="font-body text-on-surface-variant mt-2">
                    Reviewed fixes from the December 2026 recipe audit: meal types, amounts stored as numbers,
                    corrected nutrition, times and steps. Only the fields listed for each recipe change;
                    images, ownership and dates are left alone. Download a backup first.
                </p>

                <Presence show={!!status}>
                    <div className="pt-6"><Alert message={status?.message ?? ""} type={status?.type ?? "success"} onDismiss={() => setStatus(null)}/></div>
                </Presence>

                {plans === null ? (
                    <p className="mt-8 font-label text-outline">Loading recipes…</p>
                ) : plans.length === 0 ? (
                    <p className="mt-8 font-label text-on-surface">Nothing to fix: every recipe already matches the reviewed version.</p>
                ) : (
                    <>
                        <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] md:top-20 z-10 mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-surface-container-low p-3">
                            <button type="button" onClick={downloadBackup}
                                    className="pressable px-4 py-2 rounded-full bg-primary/10 text-primary font-label text-sm font-bold hover:bg-primary/15">
                                {backedUp ? "Backup downloaded ✓" : "1. Download backup"}
                            </button>
                            <button type="button" onClick={apply} disabled={!backedUp || applying || chosen.length === 0}
                                    className="pressable lift inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-sm font-bold disabled:opacity-40">
                                {applying && <Spinner/>}
                                {applying ? "Applying…" : `2. Apply ${chosen.length} fix${chosen.length === 1 ? "" : "es"}`}
                            </button>
                            <span className="font-label text-xs text-outline">
                                {plans.length - blockedCount} recipe{plans.length - blockedCount === 1 ? "" : "s"} you can fix
                            </span>
                        </div>
                        <ul className="mt-6 space-y-3">
                            {plans.filter(p => !p.blockedReason).map(plan => (
                                <PlanCard key={plan.recipeId} plan={plan} checked={selected.has(plan.recipeId)}
                                          onToggle={() => toggle(plan.recipeId)}/>
                            ))}
                        </ul>
                        {blockedCount > 0 && (
                            <details className="mt-8">
                                <summary className="cursor-pointer font-label text-sm font-semibold text-on-surface-variant">
                                    Needs another account ({blockedCount})
                                </summary>
                                <ul className="mt-3 space-y-3 opacity-80">
                                    {plans.filter(p => p.blockedReason).map(plan => (
                                        <PlanCard key={plan.recipeId} plan={plan} checked={false} onToggle={() => {}}/>
                                    ))}
                                </ul>
                            </details>
                        )}
                    </>
                )}
            </div>
        </AuthenticationGate>
    );
}
