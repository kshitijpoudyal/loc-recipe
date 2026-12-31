import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import {Recipe} from "@/app/data/DataInterface";
import React, {useState} from "react";
import Link from "next/link";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useAiAccess} from "@/lib/ai/client";
import AddToPlan from "@/app/components/AddToPlan";
import NutritionCheck from "@/app/components/NutritionCheck";
import {formatIngredient} from "@/app/utils/ingredientUtils";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";

export interface RecipeDetailsTemplate {
    isOpen: boolean;
    recipe: Recipe;
    setIsOpenAction: (open: boolean) => void;
    onDelete?: () => void;
    onEdit?: () => void;
    onTogglePublic?: () => void;
    /** Called after the recipe is added to the weekly plan from this modal. */
    onAddedToPlan?: () => void;
}

function Stat({icon, label, value, unit}: {icon: string; label: string; value: number; unit: string}) {
    return (
        <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[22px]" aria-hidden="true">{icon}</span>
            <div>
                <p className="text-[11px] uppercase tracking-[0.08em] text-on-surface-variant font-semibold font-label">{label}</p>
                <p className="font-headline font-bold text-lg leading-tight text-on-surface">
                    {value} <span className="text-sm font-normal text-on-surface-variant">{unit}</span>
                </p>
            </div>
        </div>
    );
}

export default function RecipeDetailsTemplate({isOpen, recipe, setIsOpenAction, onDelete, onEdit, onTogglePublic, onAddedToPlan}: RecipeDetailsTemplate) {
    const {user} = useAuth();
    const {access: aiAccess} = useAiAccess(user);
    // Checked ingredients belong to one recipe; switching recipes starts fresh
    const [checked, setChecked] = useState<{recipeId?: string; items: Set<number>}>({items: new Set()});
    const checkedItems = checked.recipeId === recipe.recipeId ? checked.items : new Set<number>();

    function toggleIngredient(idx: number) {
        const next = new Set(checkedItems);
        if (next.has(idx)) next.delete(idx); else next.add(idx);
        setChecked({recipeId: recipe.recipeId, items: next});
    }

    const isOwner = !!(onEdit || onDelete || onTogglePublic);
    const nutrition = [
        {label: "Calories", value: recipe.nutrition?.calories, unit: "kcal"},
        {label: "Protein", value: recipe.nutrition?.protein, unit: "g"},
        {label: "Carbs", value: recipe.nutrition?.carbohydrates, unit: "g"},
        {label: "Fat", value: recipe.nutrition?.fats, unit: "g"},
        {label: "Fiber", value: recipe.nutrition?.fiber, unit: "g"},
    ].filter(n => (n.value ?? 0) > 0);
    const hasIngredients = !!recipe.ingredients?.length;
    const hasSteps = !!recipe.steps?.length;

    return (
        <Sheet
            open={isOpen}
            onClose={() => setIsOpenAction(false)}
            title={recipe.name}
            size="large"
            maxWidthClass="md:max-w-4xl"
        >
            {/* Top strip doubles as a drag handle on phones */}
            <SheetDragArea className="absolute top-0 inset-x-0 z-20 h-16 flex items-start justify-end p-3">
                <button
                    type="button"
                    onClick={() => setIsOpenAction(false)}
                    aria-label="Close"
                    className="pressable w-9 h-9 rounded-full material-thin text-on-surface flex items-center justify-center shadow-sm"
                >
                    <span className="material-symbols-outlined icon-turn text-[20px]" aria-hidden="true">close</span>
                </button>
            </SheetDragArea>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                {/* Hero */}
                <header className="relative w-full h-72 md:h-96 flex-shrink-0 bg-surface-container-high">
                    <RecipeImage src={recipe.imageUrl} fill sizes="(max-width: 896px) 100vw, 896px" iconClass="text-6xl" className="object-cover"/>
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent"/>
                </header>

                <div className="relative -mt-24 px-6 md:px-10 rise-in" style={{"--i": 2} as React.CSSProperties}>
                    {/* Tags */}
                    {(recipe.mealType?.length || recipe.ageGroup?.length) ? (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                            {recipe.mealType?.map(tag => (
                                <span key={tag} className="px-2.5 py-1 bg-secondary-fixed text-on-secondary-fixed rounded-full text-xs font-semibold capitalize font-label">
                                    {tag}
                                </span>
                            ))}
                            {recipe.ageGroup?.map(tag => (
                                <span key={tag} className="px-2.5 py-1 bg-surface-container-highest text-on-surface rounded-full text-xs font-semibold capitalize font-label">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    ) : null}

                    <h1 className="font-headline text-[2rem] md:text-5xl font-bold text-on-surface leading-[1.08]">
                        {recipe.name}
                    </h1>
                    {recipe.createdByName && (
                        <p className="mt-2 font-body text-sm text-on-surface-variant">by {recipe.createdByName}</p>
                    )}

                    {recipe.aiGenerated && (
                        <p className="mt-2 font-body text-sm text-on-surface-variant flex gap-1.5">
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">info</span>
                            Written by AI. Taste as you go, and check the timings and ingredients.
                        </p>
                    )}

                    {/* Time / Servings */}
                    <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
                        {(recipe.prepTime ?? 0) > 0 && <Stat icon="schedule" label="Prep" value={recipe.prepTime!} unit="min"/>}
                        {(recipe.cookTime ?? 0) > 0 && <Stat icon="cooking" label="Cook" value={recipe.cookTime!} unit="min"/>}
                        {(recipe.servings ?? 0) > 0 && <Stat icon="group" label="Serves" value={recipe.servings!} unit={recipe.servings === 1 ? "person" : "people"}/>}
                    </div>

                    {user && recipe.recipeId && hasSteps && (
                        <div className="mt-6 flex gap-2.5">
                            {aiAccess === "ready" && (
                                <Link
                                    href={`/remix?recipe=${encodeURIComponent(recipe.recipeId)}`}
                                    className="pressable h-12 px-4 sm:px-6 flex-1 sm:flex-none rounded-full bg-primary text-on-primary font-body font-semibold flex items-center justify-center gap-2"
                                >
                                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">autorenew</span>
                                    Remix
                                </Link>
                            )}
                            <Link
                                href={`/make-reel?recipe=${encodeURIComponent(recipe.recipeId)}`}
                                className="pressable h-12 px-4 sm:px-6 flex-1 sm:flex-none rounded-full bg-secondary-container text-on-secondary-fixed font-body font-semibold flex items-center justify-center gap-2"
                            >
                                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">movie</span>
                                Make a reel
                            </Link>
                        </div>
                    )}

                    {/* Owner actions — grouped, labelled, and kept out of the image */}
                    {isOwner && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {onEdit && (
                                <button type="button" onClick={onEdit} className="pressable lift h-10 px-4 rounded-full bg-primary text-on-primary font-body text-sm font-semibold flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                                    Edit
                                </button>
                            )}
                            {onTogglePublic && (
                                <button
                                    type="button"
                                    onClick={onTogglePublic}
                                    aria-pressed={!!recipe.isPublic}
                                    className="pressable h-10 px-4 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-body text-sm font-semibold flex items-center gap-1.5"
                                >
                                    <span key={String(!!recipe.isPublic)} className={`pop-in material-symbols-outlined text-[18px] ${recipe.isPublic ? 'text-primary' : 'text-on-surface-variant'}`} aria-hidden="true">
                                        {recipe.isPublic ? 'public' : 'lock'}
                                    </span>
                                    {recipe.isPublic ? 'Public' : 'Private'}
                                </button>
                            )}
                            {onDelete && (
                                <button type="button" onClick={onDelete} className="pressable h-10 px-4 rounded-full bg-error/10 hover:bg-error/15 text-error font-body text-sm font-semibold flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                                    Delete
                                </button>
                            )}
                        </div>
                    )}

                    {/* Nutrition */}
                    {nutrition.length > 0 && (
                        <dl className="mt-8 grid grid-cols-3 sm:grid-cols-5 gap-2">
                            {nutrition.map(n => (
                                <div key={n.label} className="rounded-2xl bg-surface-container-low px-3 py-3 text-center">
                                    <dt className="font-label text-[11px] uppercase tracking-[0.08em] text-on-surface-variant font-semibold">{n.label}</dt>
                                    <dd className="mt-0.5 font-headline text-lg font-bold text-on-surface tabular-nums">
                                        {n.value}<span className="ml-0.5 text-xs font-normal text-on-surface-variant">{n.unit}</span>
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {hasIngredients && <NutritionCheck key={recipe.recipeId} recipe={recipe} className="mt-3"/>}
                </div>

                <AddToPlan recipe={recipe} onAdded={onAddedToPlan}/>

                {/* Body */}
                <div style={{"--i": 5} as React.CSSProperties} className="rise-in px-6 md:px-10 pt-10 pb-12 grid grid-cols-1 md:grid-cols-12 gap-10">
                    {hasIngredients && (
                        <section className="md:col-span-5">
                            <div className="flex items-baseline justify-between mb-4">
                                <h2 className="font-headline text-2xl font-bold">Ingredients</h2>
                                <span className="font-label text-sm text-on-surface-variant tabular-nums">
                                    {checkedItems.size > 0 ? `${checkedItems.size} of ${recipe.ingredients!.length}` : `${recipe.ingredients!.length} items`}
                                </span>
                            </div>
                            <ul className="-mx-2">
                                {recipe.ingredients!.map((ingredient, idx) => {
                                    const isChecked = checkedItems.has(idx);
                                    return (
                                        <li key={idx}>
                                            <label className="relative flex items-start gap-3 cursor-pointer px-2 py-2.5 rounded-xl hover:bg-surface-container-low active:bg-surface-container-low transition-colors">
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleIngredient(idx)}
                                                    className="peer sr-only"
                                                />
                                                <span className="tick mt-px w-5 h-5 flex-shrink-0 rounded-full bg-surface-container-lowest ring-2 ring-inset ring-outline/50 peer-checked:bg-primary peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary" aria-hidden="true">
                                                    <svg viewBox="0 0 20 20" fill="none" className="w-5 h-5 stroke-on-primary" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                                                        <path pathLength={1} d="M5.8 10.4l2.9 2.9 5.6-6.2"/>
                                                    </svg>
                                                </span>
                                                <span className="font-body text-[15px] leading-snug">
                                                    <span className={`strike ${isChecked ? 'text-on-surface-variant/70' : 'text-on-surface'}`} data-checked={isChecked}>
                                                        {formatIngredient(ingredient)}
                                                    </span>
                                                </span>
                                            </label>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}

                    {hasSteps && (
                        <section className={hasIngredients ? 'md:col-span-7' : 'md:col-span-12'}>
                            <h2 className="font-headline text-2xl font-bold mb-6">Method</h2>
                            <ol className="space-y-8">
                                {recipe.steps!.map((step, idx) => (
                                    <li key={idx} className="relative pl-12">
                                        <span className="absolute left-0 top-0 w-8 h-8 flex items-center justify-center bg-primary-fixed text-on-primary-fixed rounded-full font-headline font-bold text-sm" aria-hidden="true">
                                            {idx + 1}
                                        </span>
                                        <p className="font-body text-base leading-relaxed text-on-surface pt-1">{step}</p>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}

                    {!hasIngredients && !hasSteps && (
                        <p className="md:col-span-12 font-body text-on-surface-variant">This recipe doesn’t have ingredients or steps yet.</p>
                    )}
                </div>
            </div>
        </Sheet>
    );
}
