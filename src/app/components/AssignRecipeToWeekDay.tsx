"use client";

import {MealType, Recipe, WeekDay} from "@/app/data/DataInterface";
import React, {useMemo, useState} from "react";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";
import Image from "next/image";
import {isOptimizableImage} from "@/app/utils/imageUtils";
import {updateSchedule} from "@/app/utils/firebaseUtils/DailySchedule";
import {Alert} from "@/app/components/Alerts";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {MEAL_TYPES} from "@/app/data/ConstData";
import {hasNoMealType, normalizeMealTypes} from "@/app/utils/mealTypeUtils";

export interface AssignRecipeToWeekDayProps {
    isOpen: boolean;
    recipes: Recipe[];
    setIsOpenAction: (open: boolean, reload?: boolean) => void;
    weekDay: WeekDay;
    mealType: MealType;
    selectedRecipeList: Recipe[];
}

const MEAL_ICONS: Record<MealType, string> = {
    breakfast: 'breakfast_dining',
    lunch: 'lunch_dining',
    dinner: 'dinner_dining',
};

export const AssignRecipeToWeekDay: React.FC<AssignRecipeToWeekDayProps> = ({
    isOpen,
    recipes,
    setIsOpenAction,
    weekDay,
    mealType,
    selectedRecipeList,
}) => {
    const [selected, setSelected] = useState<Recipe[]>(selectedRecipeList);
    const [search, setSearch] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine'>('all');
    const [mealFilters, setMealFilters] = useState<MealType[]>([mealType]);
    const {user} = useAuth();

    // Recipes already planned for this slot stay in the list whatever the owner and meal filters
    // say, so they can always be unticked. A recipe added from its details page can sit in a slot
    // its meal type doesn't match (biryani for breakfast); hiding it left no way to remove it.
    const [plannedIds] = useState(() => new Set(selectedRecipeList.map(r => r.recipeId)));

    const filteredRecipes = useMemo(() => {
        let result = recipes;
        if (ownerFilter === 'mine' && user?.uid) {
            result = result.filter(r => plannedIds.has(r.recipeId) || r.createdBy === user.uid);
        }
        if (mealFilters.length > 0) {
            // Recipes without a usable meal type always show, so they can still be planned.
            result = result.filter(r => {
                if (plannedIds.has(r.recipeId)) return true;
                const types = normalizeMealTypes(r.mealType);
                return types.length === 0 || mealFilters.some(m => types.includes(m));
            });
        }
        const q = search.trim().toLowerCase();
        if (q) result = result.filter(r => r.name.toLowerCase().includes(q));
        // Planned recipes first, so they're found without scrolling.
        return [...result.filter(r => plannedIds.has(r.recipeId)), ...result.filter(r => !plannedIds.has(r.recipeId))];
    }, [recipes, search, ownerFilter, mealFilters, user?.uid, plannedIds]);

    const isSelected = (recipe: Recipe) =>
        selected.some(r => r.recipeId === recipe.recipeId);

    const toggle = (recipe: Recipe) => {
        setSelected(prev =>
            prev.some(r => r.recipeId === recipe.recipeId)
                ? prev.filter(r => r.recipeId !== recipe.recipeId)
                : [...prev, recipe]
        );
    };

    const handleSave = async () => {
        if (!user?.uid) return;
        setSaving(true);
        setError(null);
        try {
            const ids = selected.map(r => r.recipeId!).filter(Boolean);
            await updateSchedule(weekDay.value, mealType, ids, user.uid);
            setIsOpenAction(false, true);
        } catch (e) {
            console.error('Error saving schedule:', e);
            setError("Couldn't save your plan. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    const mealLabel = mealType.charAt(0).toUpperCase() + mealType.slice(1);

    return (
        <Sheet open={isOpen} onClose={() => setIsOpenAction(false)} title={`Assign ${mealLabel.toLowerCase()} for ${weekDay.name}`} size="large" maxWidthClass="md:max-w-2xl">
                            <SheetDragArea className="flex-shrink-0 px-6 md:px-10 pt-8 md:pt-7 pb-3 flex items-start justify-between gap-4">
                                <div>
                                    <p className="font-label text-sm font-semibold text-primary flex items-center gap-1.5">
                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{MEAL_ICONS[mealType]}</span>
                                        {weekDay.name} · {mealLabel}
                                    </p>
                                    <h2 className="mt-1 font-headline text-2xl md:text-3xl font-bold text-on-surface leading-tight">
                                        Choose Recipes
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsOpenAction(false)}
                                    aria-label="Close"
                                    className="pressable w-9 h-9 flex-shrink-0 rounded-full bg-on-surface/5 text-on-surface-variant flex items-center justify-center"
                                >
                                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                                </button>
                            </SheetDragArea>

                            {/* Filters + Search */}
                            <div className="px-6 md:px-10 pt-1 pb-3 flex flex-col gap-3 flex-shrink-0">
                                {/* Both filters on one row */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {(['all', 'mine'] as const).map(f => (
                                        <button
                                            key={f}
                                            type="button"
                                            aria-pressed={ownerFilter === f}
                                            onClick={() => setOwnerFilter(f)}
                                            className={`h-8 px-3.5 rounded-full text-[13px] font-semibold font-label transition-colors ${
                                                ownerFilter === f
                                                    ? 'bg-primary text-on-primary'
                                                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                                            }`}
                                        >
                                            {f === 'all' ? 'All' : 'Mine'}
                                        </button>
                                    ))}
                                    <span className="w-px h-4 bg-outline-variant/30 mx-0.5"/>
                                    {MEAL_TYPES.map(m => (
                                        <button
                                            key={m}
                                            type="button"
                                            aria-pressed={mealFilters.includes(m)}
                                            onClick={() => setMealFilters(prev =>
                                                // Turning every filter off shows recipes for all meals.
                                                prev.includes(m) ? prev.filter(f => f !== m) : [...prev, m]
                                            )}
                                            className={`flex items-center gap-0.5 h-8 px-3.5 rounded-full text-[13px] font-semibold font-label transition-colors ${
                                                mealFilters.includes(m)
                                                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                                                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                                            }`}
                                        >
                                            <span className="material-symbols-outlined" style={{fontSize: '13px'}}>{MEAL_ICONS[m]}</span>
                                            {m.charAt(0).toUpperCase() + m.slice(1)}
                                        </button>
                                    ))}
                                </div>

                                {/* Search */}
                                <div className="flex items-center gap-2 bg-surface-container-low rounded-xl px-3 py-2.5">
                                    <span className="material-symbols-outlined text-outline" style={{fontSize: '18px'}}>search</span>
                                    <input
                                        type="search"
                                        aria-label="Search recipes"
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        placeholder="Search recipes..."
                                        className="flex-1 min-w-0 bg-transparent font-body text-[15px] outline-none placeholder:text-on-surface-variant/60 text-on-surface [&::-webkit-search-cancel-button]:hidden"
                                    />
                                    {search && (
                                        <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="w-6 h-6 rounded-full bg-on-surface/10 text-on-surface-variant flex items-center justify-center">
                                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* What's in the slot right now, each with a remove button that ignores the filters */}
                            {selected.length > 0 && (
                                <div className="px-6 md:px-10 pb-3 flex-shrink-0">
                                    <p className="font-label text-xs font-semibold text-on-surface-variant mb-1.5">In this {mealType}</p>
                                    <ul className="flex gap-1.5 flex-wrap">
                                        {selected.map(r => (
                                            <li key={r.recipeId} className="flex items-center max-w-full h-8 pl-3 pr-1 rounded-full bg-primary/10 text-primary">
                                                <span className="font-label text-[13px] font-semibold truncate">{r.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => toggle(r)}
                                                    aria-label={`Remove ${r.name}`}
                                                    className="ml-0.5 w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center hover:bg-primary/15"
                                                >
                                                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Recipe list — scrollable middle section */}
                            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-8 pb-2">
                                <div className="space-y-1">
                                    {filteredRecipes.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-10 text-outline-variant">
                                            <span className="material-symbols-outlined text-4xl mb-2">search_off</span>
                                            <p className="font-label text-sm">No recipes found</p>
                                        </div>
                                    ) : (
                                        filteredRecipes.map(recipe => {
                                            const checked = isSelected(recipe);
                                            return (
                                                <label
                                                    key={recipe.recipeId}
                                                    className="flex items-center gap-3 group cursor-pointer p-2.5 rounded-2xl hover:bg-surface-container-low active:bg-surface-container-low transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary"
                                                >
                                                    {/* Checkbox circle */}
                                                    <span className={`w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 transition-colors ${
                                                        checked
                                                            ? 'bg-primary text-on-primary'
                                                            : 'bg-surface-container-high text-primary group-hover:bg-primary group-hover:text-on-primary'
                                                    }`}>
                                                        <span className="material-symbols-outlined" style={{fontSize: '18px'}}>
                                                            {checked ? 'check' : 'add'}
                                                        </span>
                                                    </span>

                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggle(recipe)}
                                                        className="sr-only"
                                                    />

                                                    {/* Thumbnail */}
                                                    <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-surface-container-high">
                                                        {recipe.imageUrl ? (
                                                            <Image src={recipe.imageUrl} unoptimized={!isOptimizableImage(recipe.imageUrl)} alt={recipe.name} width={56} height={56} className="w-full h-full object-cover"/>
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center">
                                                                <span className="material-symbols-outlined text-outline-variant">restaurant</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Name + meta */}
                                                    <div className="flex-1 min-w-0">
                                                        <p className={`font-body text-base transition-colors truncate ${checked ? 'text-primary font-medium' : 'text-on-surface-variant group-hover:text-on-surface'}`}>
                                                            {recipe.name}
                                                        </p>
                                                        <div className="flex gap-1.5 mt-1 flex-wrap items-center">
                                                            {normalizeMealTypes(recipe.mealType).slice(0, 2).map(t => (
                                                                <span key={t} className="px-2 py-0.5 bg-secondary-fixed text-on-secondary-fixed rounded-full text-[9px] font-semibold tracking-wider uppercase font-label">
                                                                    {t}
                                                                </span>
                                                            ))}
                                                            {hasNoMealType(recipe.mealType) && (
                                                                <span className="px-2 py-0.5 bg-surface-container-highest text-on-surface-variant rounded-full text-[9px] font-semibold tracking-wider uppercase font-label">
                                                                    No meal type
                                                                </span>
                                                            )}
                                                            {((recipe.prepTime ?? 0) + (recipe.cookTime ?? 0)) > 0 && (
                                                                <span className="text-[10px] text-outline font-label">
                                                                    {(recipe.prepTime ?? 0) + (recipe.cookTime ?? 0)}m
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </label>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            {error && (
                                <div className="flex-shrink-0 px-6 md:px-10 pt-4">
                                    <Alert message={error} type="error" onDismiss={() => setError(null)}/>
                                </div>
                            )}

                            {/* Footer — always visible */}
                            <div className="flex-shrink-0 px-6 md:px-10 pt-3 pb-4 shadow-[0_-1px_0_rgba(24,29,20,0.06)]">
                                {error && (
                                    <p role="alert" className="mb-3 flex items-center gap-1.5 text-sm font-body text-error">
                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
                                        {error}
                                    </p>
                                )}
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setIsOpenAction(false)}
                                        className="pressable flex-1 h-12 rounded-full bg-on-surface/5 font-body text-[15px] font-semibold text-on-surface hover:bg-on-surface/10"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSave}
                                        disabled={saving}
                                        className="pressable flex-[2] h-12 rounded-full bg-primary text-on-primary font-body text-[15px] font-semibold hover:bg-primary/90 disabled:opacity-50"
                                    >
                                        {saving ? 'Saving…' : selected.length > 0 ? `Save (${selected.length})` : 'Save'}
                                    </button>
                                </div>
                            </div>
        </Sheet>
    );
};
