"use client";

import React, { useDeferredValue, useMemo, useState, ViewTransition } from "react";
import { Recipe } from "@/app/data/DataInterface";
import { MEAL_TYPES } from "@/app/data/ConstData";
import { useRecipes } from "@/app/components/baseComponents/RecipeProvider";
import { useAuth } from "@/app/components/baseComponents/AuthProvider";
import { deleteRecipeFromFirebase, toggleRecipePublic } from "@/app/utils/firebaseUtils/Recipe";
import { globalUserId } from "@/app/config/firebase";
import { canManageRecipe } from "@/app/config/roles";
import RecipeDetailsTemplate from "@/app/components/RecipeDetailsTemplate";
import EditRecipeModal from "@/app/components/pageComponents/EditRecipe";
import ConfirmDialog from "@/app/components/baseComponents/ConfirmDialog";
import { FloatingAlert } from "@/app/components/Alerts";
import NutritionBadge from "@/app/components/NutritionBadge";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import SlidingIndicator from "@/app/components/baseComponents/SlidingIndicator";
import Sheet, { SheetDragArea } from "@/app/components/baseComponents/Sheet";

const HERO_IMAGE = "https://lh3.googleusercontent.com/aida-public/AB6AXuAHgwX2m5vJzXbS63imMz81bbkjghfpwp-wSx1jn3gHGeFKTzfMx_nWJGwSCvMfRXr4WIoNtFKNXqV9I82wP1xm4qouNJubz7SJ3sgEfx4trD0YJqiaNXE0TnzP-6fQo72nhu1SGDkmOcwSGA2J9MENranzQfzE9_9j84vJIGw9vWLWlqLFgfweqxc2HQeFp4-XzgH6ZcBxPYlpJ6iQfrIUbJ4lnk7tFvism_wgBalo_z7oX-9NdQIohGe5Pv974ak96tF2m9dlYYX9";

const CATEGORY_ICONS: Record<string, string> = {
    breakfast: "bakery_dining",
    lunch: "lunch_dining",
    dinner: "dinner_dining",
};

const totalTime = (r: Recipe) => (r.prepTime ?? 0) + (r.cookTime ?? 0);

function RecipeMeta({ recipe, className = "" }: { recipe: Recipe; className?: string }) {
    const minutes = totalTime(recipe);
    const calories = recipe.nutrition?.calories ?? 0;
    if (!minutes && !recipe.servings && !calories) return null;
    return (
        <div className={`flex items-center gap-4 text-on-surface-variant font-label text-[13px] ${className}`}>
            {minutes > 0 && (
                <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>
                    {minutes} min
                </span>
            )}
            {(recipe.servings ?? 0) > 0 && (
                <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">group</span>
                    {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
                </span>
            )}
            {calories > 0 && (
                <span className="hidden sm:flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">local_fire_department</span>
                    {calories} kcal
                </span>
            )}
        </div>
    );
}

function RecipeTile({ recipe, onOpen }: { recipe: Recipe; onOpen: () => void }) {
    return (
        <button
            type="button"
            data-count="Open a recipe"
            onClick={onOpen}
            className="group pressable block w-full text-left rounded-[1.75rem] focus-visible:outline-offset-4"
        >
            <div className="relative aspect-[4/3] rounded-[1.75rem] overflow-hidden bg-surface-container shadow-[0_1px_2px_rgba(24,29,20,0.06)] transition-shadow duration-500 group-hover:shadow-[0_16px_40px_rgba(24,29,20,0.14)]">
                <RecipeImage
                    src={recipe.imageUrl}
                    fill
                    sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                    iconClass="text-5xl"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                />
                {recipe.mealType && recipe.mealType.length > 0 && (
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {recipe.mealType.map(type => (
                            <span key={type} className="material-thin text-on-surface px-2.5 py-1 rounded-full text-xs font-label font-semibold capitalize">
                                {type}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            <div className="pt-4 px-1">
                <h3 className="font-headline text-xl font-bold text-on-surface leading-snug line-clamp-2">{recipe.name}</h3>
                <div className="mt-1.5 flex items-center justify-between gap-3">
                    <span className="flex items-center gap-4">
                        <RecipeMeta recipe={recipe}/>
                        <NutritionBadge recipe={recipe}/>
                    </span>
                    {recipe.createdByName && (
                        <span className="font-label text-[13px] text-on-surface-variant/80 truncate max-w-[40%]">
                            by {recipe.createdByName}
                        </span>
                    )}
                </div>
            </div>
        </button>
    );
}

/** Tiles glide to their new places when the list is filtered, searched or changed. */
function RecipeList({ recipes, intro, onOpen, className }: { recipes: Recipe[]; intro: boolean; onOpen: (recipe: Recipe) => void; className: string }) {
    return (
        <div className={className}>
            {recipes.map((recipe, i) => (
                <ViewTransition key={recipe.recipeId} enter="tile-in" exit="tile-out" update="tile">
                    <div className={intro ? "rise-in" : undefined} style={{ "--i": i } as React.CSSProperties}>
                        <RecipeTile recipe={recipe} onOpen={() => onOpen(recipe)}/>
                    </div>
                </ViewTransition>
            ))}
        </div>
    );
}

function TileSkeleton() {
    return (
        <div aria-hidden="true">
            <div className="shimmer aspect-[4/3] rounded-[1.75rem]"/>
            <div className="pt-4 px-1 space-y-2">
                <div className="shimmer h-6 w-3/4 rounded-lg"/>
                <div className="shimmer h-4 w-1/3 rounded-lg"/>
            </div>
        </div>
    );
}

export default function HomePage() {
    const { recipes, loading, invalidate } = useRecipes();
    const { user, role } = useAuth();
    const [activeFilter, setActiveFilter] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    // The list follows a beat behind the controls, which keeps them instant and lets the list animate
    const listFilter = useDeferredValue(activeFilter);
    const listQuery = useDeferredValue(searchQuery);
    // Tiles rise in one after another on arrival only, not each time a filter brings them back
    const [intro, setIntro] = useState(true);
    const [filterSheetOpen, setFilterSheetOpen] = useState(false);
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [editSession, setEditSession] = useState(0);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);

    const openRecipe = (recipe: Recipe) => {
        setSelectedRecipe(recipe);
        setDetailOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!selectedRecipe?.recipeId) return;
        setConfirmDeleteOpen(false);
        setDetailOpen(false);
        try {
            await deleteRecipeFromFirebase(selectedRecipe.recipeId, selectedRecipe.createdBy!, selectedRecipe.isPublic);
            invalidate();
        } catch (err) {
            console.error("Error deleting recipe:", err);
            setActionError("Couldn't delete the recipe. Please try again.");
        }
    };

    const handleTogglePublic = async (recipe: Recipe) => {
        // Reflect the change immediately; the sheet stays open so the user sees the result
        setSelectedRecipe({ ...recipe, isPublic: !recipe.isPublic });
        try {
            await toggleRecipePublic(recipe);
            invalidate();
        } catch (err) {
            console.error("Error changing recipe visibility:", err);
            setSelectedRecipe(recipe);
            setActionError("Couldn't update who can see this recipe. Please try again.");
        }
    };

    const changeFilter = (value: string | null) => { setIntro(false); setActiveFilter(value); };
    const changeSearch = (value: string) => { setIntro(false); setSearchQuery(value); };

    const canManage = (recipe: Recipe) => canManageRecipe(user?.uid, role, recipe);

    const filterOptions = [
        { value: null, label: 'All', icon: 'grid_view' },
        ...MEAL_TYPES.map(type => ({ value: type as string | null, label: type.charAt(0).toUpperCase() + type.slice(1), icon: CATEGORY_ICONS[type] ?? 'restaurant' })),
        ...(user ? [{ value: 'my-recipes' as string | null, label: 'My Recipes', icon: 'person' }] : []),
    ];
    const activeFilterLabel = filterOptions.find(o => o.value === activeFilter)?.label;

    const filteredRecipes = useMemo(() => {
        const q = listQuery.trim().toLowerCase();
        return recipes.filter(r => {
            const matchesFilter =
                !listFilter ? true :
                listFilter === 'my-recipes' ? r.createdBy === user?.uid :
                r.mealType?.includes(listFilter);
            const matchesSearch = !q || r.name.toLowerCase().includes(q);
            return matchesFilter && matchesSearch;
        });
    }, [recipes, listFilter, listQuery, user?.uid]);

    // Daily pick — deterministic seed so it's consistent all day
    const [dayIndex] = useState(() => Math.floor(Date.now() / (1000 * 60 * 60 * 24)));
    const todayRecipe = useMemo(() => {
        if (!recipes.length) return null;
        return recipes[dayIndex % recipes.length];
    }, [recipes, dayIndex]);

    // Hero recipe — starts as today's pick, can be shuffled
    const [shuffledRecipe, setHeroRecipe] = useState<Recipe | null>(null);
    const heroRecipe = shuffledRecipe ?? todayRecipe;
    const [shuffleTurns, setShuffleTurns] = useState(0);

    // Swap immediately — no artificial wait on the input path; the new image cross-fades in
    const handleShuffle = () => {
        if (recipes.length < 2) return;
        let next: Recipe;
        do { next = recipes[Math.floor(Math.random() * recipes.length)]; }
        while (next.recipeId === heroRecipe?.recipeId);
        setHeroRecipe(next);
        setShuffleTurns(t => t + 1);
    };

    const isTodaysPick = heroRecipe?.recipeId === todayRecipe?.recipeId;
    const hasQuery = searchQuery.trim().length > 0 || activeFilter !== null;

    const shuffleButton = recipes.length > 1 && (
        <button
            type="button"
            onClick={handleShuffle}
            aria-label="Show another recipe"
            className="pressable absolute top-4 right-4 z-10 w-11 h-11 rounded-full material-thin flex items-center justify-center text-on-surface"
        >
            <span
                className="material-symbols-outlined text-[20px] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `rotate(${shuffleTurns * 180}deg)` }}
                aria-hidden="true"
            >
                shuffle
            </span>
        </button>
    );

    // Rendered once per layout, so each copy needs its own id
    const searchField = (id: string) => (
        <div className="relative flex-1">
            <label htmlFor={id} className="sr-only">Search recipes</label>
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/70 pointer-events-none text-[22px]" aria-hidden="true">search</span>
            <input
                id={id}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                placeholder="Search recipes"
                value={searchQuery}
                onChange={e => changeSearch(e.target.value)}
                className="w-full h-12 md:h-14 bg-surface-container rounded-2xl pl-12 pr-11 font-body text-base text-on-surface placeholder:text-on-surface-variant/60 outline-none focus:bg-surface-container-high focus:ring-2 focus:ring-primary/30 transition-[background-color,box-shadow] duration-200 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
                <button
                    type="button"
                    onClick={() => changeSearch('')}
                    aria-label="Clear search"
                    className="pop-in absolute right-2 inset-y-0 my-auto w-8 h-8 rounded-full bg-on-surface/10 text-on-surface-variant flex items-center justify-center hover:bg-on-surface/15 transition-colors"
                >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                </button>
            )}
        </div>
    );

    const emptyState = (
        <div className="text-center py-20 rise-in">
            <span className="material-symbols-outlined text-5xl text-outline-variant" aria-hidden="true">search_off</span>
            <p className="mt-3 font-headline text-xl text-on-surface">No recipes found</p>
            <p className="mt-1 font-body text-sm text-on-surface-variant">
                {hasQuery ? "Try a different search or filter." : "Recipes you add will appear here."}
            </p>
            {hasQuery && (
                <button
                    type="button"
                    onClick={() => { changeSearch(''); changeFilter(null); }}
                    className="pressable mt-5 px-5 h-10 rounded-full bg-primary/10 text-primary font-body text-sm font-semibold"
                >
                    Clear filters
                </button>
            )}
        </div>
    );

    return (
        <div className="bg-surface text-on-surface">
            <FloatingAlert message={actionError} type="error" onDismiss={() => setActionError(null)}/>

            {/* ── Mobile layout ── */}
            <div className="md:hidden pt-[calc(3.5rem+env(safe-area-inset-top))]">

                {/* Hero */}
                <section className="px-4 pt-4 pb-8" aria-label="Today's pick">
                    {loading ? (
                        <div className="shimmer w-full aspect-[4/5] rounded-[2rem]"/>
                    ) : heroRecipe && (
                        <div className="rise-in relative w-full aspect-[4/5] rounded-[2rem] overflow-hidden bg-surface-container shadow-[0_8px_32px_rgba(24,29,20,0.12)] transition-transform duration-150 ease-out has-[>.hero-hit:active]:scale-[0.985]">
                            <RecipeImage src={heroRecipe.imageUrl} fill loading="eager" sizes="100vw" iconClass="text-6xl" className="object-cover"/>
                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent pointer-events-none"/>

                            {/* Whole card opens the recipe */}
                            <button
                                type="button"
                                data-count="Open a recipe"
                                onClick={() => openRecipe(heroRecipe)}
                                className="hero-hit absolute inset-0 text-left flex flex-col justify-end p-6"
                            >
                                <span key={heroRecipe.recipeId} className="rise-in block">
                                    <span className="block font-label text-xs font-semibold uppercase tracking-[0.12em] text-white/85 mb-2">
                                        {isTodaysPick ? "Today’s Pick" : "Try This"}
                                        {heroRecipe.mealType?.[0] && ` · ${heroRecipe.mealType[0]}`}
                                    </span>
                                    <h2 className="font-headline text-[2rem] leading-[1.1] text-white font-bold">{heroRecipe.name}</h2>
                                    <RecipeMeta recipe={heroRecipe} className="mt-3 !text-white/85"/>
                                </span>
                            </button>
                            {shuffleButton}
                        </div>
                    )}
                </section>

                {/* Search + filter */}
                <section style={{ viewTransitionName: "recipe-search" }} className="vt-chrome sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 px-4 py-2 material-chrome">
                    <div className="flex gap-2 items-center">
                        {searchField("recipe-search-mobile")}
                        <button
                            type="button"
                            onClick={() => setFilterSheetOpen(true)}
                            aria-label={activeFilter ? `Filter: ${activeFilterLabel}` : "Filter recipes"}
                            className={`pressable flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center relative ${
                                activeFilter ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'
                            }`}
                        >
                            <span className="material-symbols-outlined icon-grow" aria-hidden="true">tune</span>
                            {activeFilter && <span className="pop-in absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-secondary-container ring-2 ring-surface" aria-hidden="true"/>}
                        </button>
                    </div>
                </section>

                {/* Recipe feed */}
                <section className="px-4 pt-6" aria-labelledby="mobile-feed-title">
                    <div className="flex items-baseline justify-between mb-5 px-1">
                        <h2 id="mobile-feed-title" className="font-headline text-2xl font-bold">
                            {activeFilter ? activeFilterLabel : "All Recipes"}
                        </h2>
                        {!loading && (
                            <span className="font-label text-sm text-on-surface-variant">{filteredRecipes.length}</span>
                        )}
                    </div>
                    {loading ? (
                        <div className="space-y-10">{Array.from({ length: 3 }).map((_, i) => <TileSkeleton key={i}/>)}</div>
                    ) : filteredRecipes.length === 0 ? emptyState : (
                        <RecipeList className="space-y-10" recipes={filteredRecipes} intro={intro} onOpen={openRecipe}/>
                    )}
                </section>
            </div>

            {/* ── Mobile filter sheet ── */}
            <Sheet open={filterSheetOpen} onClose={() => setFilterSheetOpen(false)} title="Filter recipes">
                <SheetDragArea className="px-6 pt-8 pb-3 flex items-center justify-between">
                    <h2 className="text-2xl font-headline font-bold text-on-surface">Filter</h2>
                    <button
                        type="button"
                        onClick={() => setFilterSheetOpen(false)}
                        className="pressable px-4 h-9 rounded-full bg-primary text-on-primary font-body text-sm font-semibold"
                    >
                        Done
                    </button>
                </SheetDragArea>
                <div className="px-4 pb-6 overflow-y-auto overscroll-contain">
                    <div role="group" aria-label="Category" className="rounded-2xl bg-surface-container-lowest overflow-hidden divide-y divide-on-surface/5">
                        {filterOptions.map(item => {
                            const isActive = activeFilter === item.value;
                            return (
                                <button
                                    key={item.label}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => changeFilter(item.value)}
                                    className="w-full flex items-center gap-4 px-4 h-14 text-left hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors"
                                >
                                    <span
                                        className={`material-symbols-outlined transition-colors ${isActive ? 'text-primary' : 'text-on-surface-variant'}`}
                                        style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                    <span className="flex-1 font-body text-on-surface">{item.label}</span>
                                    {isActive && (
                                        <span className="pop-in material-symbols-outlined text-primary text-[22px]" aria-hidden="true">check</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </Sheet>

            {/* ── Desktop layout ── */}
            <div className="hidden md:block pt-28 pb-12 max-w-screen-2xl mx-auto">
                {/* Hero Section */}
                <section className="px-8 mb-16">
                    <div className="flex flex-row gap-12 items-center">
                        <div className="w-5/12 space-y-6 rise-in">
                            <h1 className="text-5xl lg:text-7xl font-headline font-bold leading-[1.05] text-on-surface">
                                The Art of <br />
                                <span className="text-primary italic">Mindful Cooking</span>
                            </h1>
                            <p className="text-lg text-on-surface-variant max-w-md leading-relaxed">
                                Discover a curated collection of seasonal recipes designed for the modern kitchen. Earthy, vibrant, and intentionally crafted.
                            </p>
                        </div>

                        <div className="w-7/12 relative rise-in" style={{ "--i": 2 } as React.CSSProperties}>
                            {loading ? (
                                <div className="shimmer rounded-[2rem] h-[360px] lg:h-[450px]"/>
                            ) : (
                                <div className="group relative rounded-[2rem] overflow-hidden shadow-[0_24px_64px_rgba(24,29,20,0.18)] h-[360px] lg:h-[450px] bg-surface-container">
                                    <RecipeImage
                                        src={heroRecipe ? heroRecipe.imageUrl : HERO_IMAGE}
                                        fill
                                        loading="eager"
                                        sizes="58vw"
                                        iconClass="text-7xl"
                                        className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none"/>
                                    {heroRecipe && (
                                        <button
                                            type="button"
                                            data-count="Open a recipe"
                                            onClick={() => openRecipe(heroRecipe)}
                                            className="absolute inset-0 text-left flex flex-col justify-end p-8 focus-visible:outline-offset-[-4px]"
                                        >
                                            <span key={heroRecipe.recipeId} className="rise-in block">
                                                <span className="block font-label text-xs font-semibold uppercase tracking-[0.12em] text-white/85 mb-2">
                                                    {isTodaysPick ? "Today’s Pick" : "Try This"}
                                                </span>
                                                <span className="block font-headline text-3xl lg:text-4xl font-bold text-white leading-tight max-w-lg">{heroRecipe.name}</span>
                                                <RecipeMeta recipe={heroRecipe} className="mt-3 !text-white/85"/>
                                            </span>
                                        </button>
                                    )}
                                    {shuffleButton}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Search + category filters */}
                <section className="px-8 mb-12 space-y-5">
                    {searchField("recipe-search")}
                    <div role="group" aria-label="Category" className="relative flex gap-2 overflow-x-auto scrollbar-hide">
                        <SlidingIndicator activeKey={activeFilter ?? "all"} className="z-10 rounded-full bg-primary"/>
                        {filterOptions.map(item => {
                            const isActive = activeFilter === item.value;
                            return (
                                <button
                                    key={item.label}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => changeFilter(item.value)}
                                    data-active={isActive}
                                    className={`pressable h-10 px-4 rounded-full flex items-center gap-2 whitespace-nowrap font-body text-[15px] font-medium ${
                                        isActive
                                            ? "relative z-20 text-on-primary"
                                            : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                                    }`}
                                >
                                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span>
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Recipe Grid */}
                <section id="recipes" className="px-8" aria-label="Recipes">
                    {loading ? (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                            {Array.from({ length: 6 }).map((_, i) => <TileSkeleton key={i}/>)}
                        </div>
                    ) : filteredRecipes.length === 0 ? emptyState : (
                        <RecipeList className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12" recipes={filteredRecipes} intro={intro} onOpen={openRecipe}/>
                    )}
                </section>
            </div>

            {/* Confirm delete */}
            <ConfirmDialog
                isOpen={confirmDeleteOpen}
                title="Delete Recipe?"
                message={selectedRecipe ? `“${selectedRecipe.name}” will be permanently deleted. This can’t be undone.` : ''}
                confirmLabel="Delete"
                onConfirm={handleConfirmDelete}
                onCancel={() => setConfirmDeleteOpen(false)}
                variant="danger"
            />

            {/* Recipe detail — stays mounted so it can animate out */}
            {selectedRecipe && (
                <RecipeDetailsTemplate
                    isOpen={detailOpen}
                    recipe={selectedRecipe}
                    setIsOpenAction={setDetailOpen}
                    onDelete={canManage(selectedRecipe) ? () => setConfirmDeleteOpen(true) : undefined}
                    onEdit={canManage(selectedRecipe) ? () => { setDetailOpen(false); setEditSession(s => s + 1); setEditOpen(true); } : undefined}
                    onTogglePublic={canManage(selectedRecipe) && selectedRecipe.createdBy !== globalUserId ? () => handleTogglePublic(selectedRecipe) : undefined}
                />
            )}
            {selectedRecipe && editSession > 0 && (
                <EditRecipeModal
                    key={editSession}
                    isOpen={editOpen}
                    recipe={selectedRecipe}
                    setIsOpenAction={setEditOpen}
                />
            )}
        </div>
    );
}
