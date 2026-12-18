import React, {useState, useRef, useCallback, useEffect, useMemo} from 'react';
import Image from 'next/image';
import {isOptimizableImage} from "@/app/utils/imageUtils";
import Link from 'next/link';
import {MealType, Recipe, WeekDay} from "@/app/data/DataInterface";
import {DEFAULT_RECIPE, MEAL_TYPES, WEEK_DAYS} from "@/app/data/ConstData";
import {fetchAllDailySchedules, mapAllRecipesToSchedule} from "@/app/utils/firebaseUtils/DailySchedule";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {AssignRecipeToWeekDay, AssignRecipeToWeekDayProps} from "@/app/components/AssignRecipeToWeekDay";
import RecipeDetailsTemplate from "@/app/components/RecipeDetailsTemplate";
import {FloatingAlert} from "@/app/components/Alerts";

const DAY_SHORT: Record<string, string> = {
    Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed',
    Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun',
};

const MEAL_ICONS: Record<string, string> = {
    breakfast: 'bakery_dining',
    lunch: 'lunch_dining',
    dinner: 'dinner_dining',
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Evaluated per mount on the client — a module-level constant would go stale past midnight
// and would be computed in the server's timezone during prerender.
const getToday = () => new Date().toLocaleDateString('en-US', {weekday: 'long'}).toLowerCase();

export default function DailyScheduleComponent() {
    const {recipes: allRecipe} = useRecipes();
    const {user} = useAuth();
    const [TODAY] = useState(getToday);
    const [recipesMap, setRecipesMap] = useState<Record<string, Record<MealType, Recipe[]>>>({});
    const [selectedDay, setSelectedDay] = useState<string>(TODAY);
    const [assignSession, setAssignSession] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshingDay, setRefreshingDay] = useState<string | null>(null);
    const [isAddRecipeOpen, setIsAddRecipeOpen] = useState(false);
    const [isRecipeDetailsOpen, setIsRecipeDetailsOpen] = useState(false);
    const [selectedRecipeForDetails, setSelectedRecipeForDetails] = useState<Recipe>(DEFAULT_RECIPE);
    const editingDayRef = useRef<string | null>(null);

    const weekDates = useMemo(() => {
        const today = new Date();
        const dow = today.getDay(); // 0=Sun
        const monday = new Date(today);
        monday.setDate(today.getDate() + (dow === 0 ? -6 : 1 - dow));
        return WEEK_DAYS.reduce((acc, day, i) => {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            acc[day.value] = d.getDate();
            return acc;
        }, {} as Record<string, number>);
    }, []);

    const weekLabel = useMemo(() => {
        const today = new Date();
        const dow = today.getDay();
        const monday = new Date(today);
        monday.setDate(today.getDate() + (dow === 0 ? -6 : 1 - dow));
        return monday.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    }, []);

    const openDetails = (recipe: Recipe) => {
        setSelectedRecipeForDetails(recipe);
        setIsRecipeDetailsOpen(true);
    };

    const loadSchedule = useCallback(async () => {
        if (!user?.uid) return;
        try {
            const dailySchedules = await fetchAllDailySchedules(user.uid);
            setRecipesMap(mapAllRecipesToSchedule(allRecipe, dailySchedules));
        } catch (err) {
            console.error("Error loading schedule:", err);
            setError("Couldn't load your weekly plan. Please check your connection and try again.");
        } finally {
            setLoading(false);
            setRefreshingDay(null);
        }
    }, [allRecipe, user?.uid]);

    const callbackAfterRecipeChange = useCallback((isOpen: boolean, refresh?: boolean) => {
        setIsAddRecipeOpen(isOpen);
        if (refresh) {
            setRefreshingDay(editingDayRef.current);
            loadSchedule();
        }
    }, [loadSchedule]);

    const [recipeToWeekDayProps, setRecipeToWeekDayProps] = useState<AssignRecipeToWeekDayProps>({
        isOpen: false,
        recipes: [DEFAULT_RECIPE],
        setIsOpenAction: callbackAfterRecipeChange,
        weekDay: WEEK_DAYS[0],
        mealType: MEAL_TYPES[0],
        selectedRecipeList: [DEFAULT_RECIPE],
    });

    useEffect(() => {
        loadSchedule();
    }, [loadSchedule]);

    const handleAddClick = useCallback(
        (day: WeekDay, mealType: MealType, selectedRecipes: Recipe[]) => {
            editingDayRef.current = day.value;
            setAssignSession(s => s + 1);
            setIsAddRecipeOpen(true);
            setRecipeToWeekDayProps({
                isOpen: true,
                recipes: allRecipe,
                setIsOpenAction: callbackAfterRecipeChange,
                weekDay: day,
                mealType: mealType,
                selectedRecipeList: selectedRecipes ?? [],
            });
        },
        [allRecipe, callbackAfterRecipeChange]
    );


    function renderMealSlot(day: WeekDay, mealType: MealType, heightClass = 'h-[180px]') {
        if (refreshingDay === day.value) {
            return (
                <div key={mealType} className={`shimmer rounded-xl ${heightClass}`}/>
            );
        }
        const recipes = recipesMap[day.value]?.[mealType] ?? [];
        const firstRecipe = recipes[0];

        if (!firstRecipe) {
            return (
                <button
                    type="button"
                    key={mealType}
                    onClick={() => handleAddClick(day, mealType, [])}
                    aria-label={`Add ${mealType} for ${day.name}`}
                    className={`pressable w-full bg-surface-container-low/60 border-2 border-dashed border-outline-variant/40 rounded-2xl p-4 ${heightClass} flex flex-col items-center justify-center text-on-surface-variant/70 hover:border-primary/50 hover:text-primary`}
                >
                    <span className="material-symbols-outlined" aria-hidden="true">add_circle</span>
                    <span className="text-xs font-label font-semibold capitalize mt-1">{mealType}</span>
                </button>
            );
        }

        // Single recipe with image — hero card
        if (recipes.length === 1 && firstRecipe.imageUrl) {
            return (
                <div key={mealType} className={`group relative overflow-hidden rounded-2xl ${heightClass} w-full shadow-sm transition-transform duration-150 has-[>.slot-hit:active]:scale-[0.98]`}>
                    <Image src={firstRecipe.imageUrl} unoptimized={!isOptimizableImage(firstRecipe.imageUrl)} alt=""
                        width={600} height={400}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"/>
                    <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-on-surface/10 to-transparent pointer-events-none"/>
                    <button type="button" onClick={() => openDetails(firstRecipe)}
                        className="slot-hit absolute inset-0 w-full text-left flex flex-col justify-end p-3 focus-visible:outline-offset-[-3px]">
                        <span className="font-label text-[11px] capitalize text-white/80 font-semibold mb-0.5 block">{mealType}</span>
                        <span className="font-headline text-sm font-semibold text-white leading-tight line-clamp-3">{firstRecipe.name}</span>
                    </button>
                    <button type="button" onClick={() => handleAddClick(day, mealType, recipes)}
                        aria-label={`Change ${mealType} for ${day.name}`}
                        className="pressable absolute top-2 right-2 w-8 h-8 rounded-full material-thin text-on-surface flex items-center justify-center [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                    </button>
                </div>
            );
        }

        // Multiple recipes — stacked list
        return (
            <div key={mealType} className="rounded-2xl overflow-hidden bg-surface-container-low">
                {/* Meal label header */}
                <div className="flex items-center justify-between pl-3 pr-1.5 py-1.5 bg-surface-container-high">
                    <span className="font-label text-xs capitalize font-semibold text-on-surface-variant">{mealType}</span>
                    <button type="button" onClick={() => handleAddClick(day, mealType, recipes)}
                        aria-label={`Change ${mealType} for ${day.name}`}
                        className="pressable w-7 h-7 flex items-center justify-center text-primary hover:bg-primary/10 rounded-full">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                    </button>
                </div>
                {/* Recipe rows */}
                <div className="divide-y divide-outline-variant/10 bg-surface-container-low">
                    {recipes.map((recipe) => (
                        <button type="button" key={recipe.recipeId}
                            className="w-full text-left flex items-center gap-2 px-3 py-2 hover:bg-surface-container active:bg-surface-container transition-colors group"
                            onClick={() => openDetails(recipe)}>
                            <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container-high">
                                {recipe.imageUrl ? (
                                    <Image src={recipe.imageUrl} unoptimized={!isOptimizableImage(recipe.imageUrl)} alt={recipe.name} width={32} height={32} className="w-full h-full object-cover"/>
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <span className="material-symbols-outlined text-outline-variant" style={{fontSize: '14px'}}>restaurant</span>
                                    </div>
                                )}
                            </div>
                            <span className="font-body text-xs flex-1 min-w-0 truncate group-hover:text-primary transition-colors">{recipe.name}</span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    function renderMobileMealSlot(day: WeekDay, mealType: MealType) {
        if (refreshingDay === day.value) {
            return (
                <div key={mealType} className="space-y-3">
                    <div className="shimmer h-6 w-40 rounded-lg"/>
                    <div className="shimmer rounded-xl h-32"/>
                </div>
            );
        }
        const recipes = recipesMap[day.value]?.[mealType] ?? [];
        const firstRecipe = recipes[0];

        return (
            <div key={mealType} className="space-y-3">
                <div className="flex justify-between items-end">
                    <h3 className="font-headline text-xl font-bold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary text-[22px]" aria-hidden="true">{MEAL_ICONS[mealType]}</span>
                        {capitalize(mealType)}
                    </h3>
                    {recipes.length > 0 && (
                        <button type="button" onClick={() => handleAddClick(day, mealType, recipes)}
                            className="pressable h-8 px-3 -mr-2 rounded-full text-primary font-body text-sm font-semibold hover:bg-primary/10">
                            Edit
                        </button>
                    )}
                </div>

                {!firstRecipe ? (
                    <button
                        onClick={() => handleAddClick(day, mealType, [])}
                        className="pressable w-full h-20 rounded-2xl border-2 border-dashed border-outline-variant/40 bg-surface-container-low/60 flex items-center justify-center gap-2 text-primary"
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">add_circle</span>
                        <span className="font-body text-[15px] font-semibold">Add {mealType}</span>
                    </button>
                ) : recipes.length > 1 ? (
                    // Multiple recipes — stacked list
                    <div className="rounded-2xl overflow-hidden bg-surface-container-lowest">
                        <div className="divide-y divide-on-surface/5">
                            {recipes.map((recipe) => (
                                <button type="button" key={recipe.recipeId}
                                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 active:bg-surface-container transition-colors"
                                    onClick={() => openDetails(recipe)}>
                                    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container-high">
                                        {recipe.imageUrl ? (
                                            <Image src={recipe.imageUrl} unoptimized={!isOptimizableImage(recipe.imageUrl)} alt={recipe.name} width={40} height={40} className="w-full h-full object-cover"/>
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center">
                                                <span className="material-symbols-outlined text-outline-variant" style={{fontSize: '16px'}}>restaurant</span>
                                            </div>
                                        )}
                                    </div>
                                    <span className="font-body text-[15px] flex-1 min-w-0 truncate">{recipe.name}</span>
                                    <span className="material-symbols-outlined text-on-surface-variant/40 text-[20px]" aria-hidden="true">chevron_right</span>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    // Single recipe
                    <button
                        type="button"
                        className="pressable w-full text-left rounded-2xl overflow-hidden flex h-28 bg-surface-container-lowest"
                        onClick={() => openDetails(firstRecipe)}
                    >
                        <span className="block w-28 h-full overflow-hidden flex-shrink-0">
                            {firstRecipe.imageUrl ? (
                                <Image
                                    src={firstRecipe.imageUrl} unoptimized={!isOptimizableImage(firstRecipe.imageUrl)}
                                    alt=""
                                    width={120}
                                    height={128}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span className="w-full h-full bg-surface-container-high flex items-center justify-center">
                                    <span className="material-symbols-outlined text-outline-variant" aria-hidden="true">restaurant</span>
                                </span>
                            )}
                        </span>
                        <span className="flex-1 min-w-0 p-4 flex flex-col justify-between">
                            <span className="font-headline text-lg font-bold leading-tight text-on-surface line-clamp-2">{firstRecipe.name}</span>
                            {((firstRecipe.prepTime ?? 0) + (firstRecipe.cookTime ?? 0) > 0) && (
                                <span className="font-body text-sm text-on-surface-variant flex items-center gap-1">
                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>
                                    {(firstRecipe.prepTime ?? 0) + (firstRecipe.cookTime ?? 0)} min
                                </span>
                            )}
                        </span>
                    </button>
                )}
            </div>
        );
    }

    // Stable-size day picker: the selected day fills a circle rather than growing, so nothing shifts
    function renderDayPicker() {
        return (
            <div role="tablist" aria-label="Day of the week" className="grid grid-cols-7 gap-1 mb-8">
                {WEEK_DAYS.map((day) => {
                    const isActive = day.value === selectedDay;
                    const isToday = day.value === TODAY;
                    return (
                        <button
                            key={day.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`${day.name}${isToday ? ', today' : ''}`}
                            onClick={() => setSelectedDay(day.value)}
                            className="pressable flex flex-col items-center gap-1 py-1"
                        >
                            <span className={`font-label text-xs font-semibold ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                                {DAY_SHORT[day.name]}
                            </span>
                            <span className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center font-headline text-lg md:text-xl font-bold tabular-nums transition-colors duration-200 ${
                                isActive
                                    ? isToday ? 'bg-primary text-on-primary' : 'bg-on-surface text-surface'
                                    : isToday ? 'text-primary' : 'text-on-surface'
                            }`}>
                                {weekDates[day.value]}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    if (loading) return (
        <div className="pb-12 px-4 sm:px-6 lg:px-12 max-w-[1600px] mx-auto">
            {/* Mobile shimmer */}
            <div className="md:hidden space-y-8">
                <div className="shimmer h-4 w-28 rounded-full"/>
                <div className="shimmer h-9 w-64 rounded-xl"/>
                <div className="flex gap-1">
                    {Array.from({length: 7}).map((_, i) => (
                        <div key={i} className="flex-1 shimmer h-12 rounded-lg"/>
                    ))}
                </div>
                {Array.from({length: 3}).map((_, i) => (
                    <div key={i} className="space-y-2">
                        <div className="shimmer h-5 w-24 rounded-lg"/>
                        <div className="shimmer rounded-xl h-[130px]"/>
                    </div>
                ))}
            </div>
            {/* Tablet shimmer */}
            <div className="hidden md:block lg:hidden space-y-6">
                <div className="shimmer h-9 w-48 rounded-xl"/>
                <div className="shimmer h-3 w-40 rounded-full"/>
                <div className="flex gap-2">
                    {Array.from({length: 7}).map((_, i) => (
                        <div key={i} className="shimmer h-16 w-14 rounded-2xl flex-shrink-0"/>
                    ))}
                </div>
                <div className="grid grid-cols-3 gap-4">
                    {Array.from({length: 3}).map((_, i) => (
                        <div key={i} className="space-y-3">
                            <div className="shimmer h-6 w-28 rounded-lg"/>
                            <div className="shimmer rounded-xl h-32"/>
                        </div>
                    ))}
                </div>
            </div>
            {/* Desktop shimmer */}
            <div className="hidden lg:grid grid-cols-12 gap-8">
                <div className="col-span-9">
                    <header className="mb-10">
                        <div className="shimmer h-3 w-28 rounded-full mb-3"/>
                        <div className="shimmer h-10 w-80 rounded-xl"/>
                    </header>
                    <div className="grid grid-cols-7 gap-4">
                        {Array.from({length: 7}).map((_, dayIdx) => (
                            <div key={dayIdx} className="col-span-1 flex flex-col gap-4">
                                <div className="pb-2 border-b border-outline-variant/20">
                                    <div className="shimmer h-6 w-10 rounded-lg"/>
                                </div>
                                <div className="space-y-3">
                                    {Array.from({length: 3}).map((_, slotIdx) => (
                                        <div key={slotIdx} className="shimmer rounded-xl h-[180px]"/>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <aside className="col-span-3">
                    <div className="sticky top-28 space-y-6">
                        <div className="bg-surface-container-low rounded-3xl p-6 space-y-6">
                            <div className="shimmer h-3 w-36 rounded-full"/>
                            <div className="shimmer h-6 w-44 rounded-xl"/>
                            {Array.from({length: 3}).map((_, i) => (
                                <div key={i} className="flex gap-4 items-start">
                                    <div className="shimmer w-16 h-16 rounded-xl flex-shrink-0"/>
                                    <div className="flex-grow space-y-2">
                                        <div className="shimmer h-4 w-full rounded-lg"/>
                                        <div className="shimmer h-3 w-2/3 rounded-lg"/>
                                    </div>
                                </div>
                            ))}
                            <div className="shimmer h-12 w-full rounded-full"/>
                        </div>
                        <div className="shimmer h-28 rounded-3xl"/>
                    </div>
                </aside>
            </div>
        </div>
    );

    return (
        <div>
            {error && <FloatingAlert message={error} type="error" onDismiss={() => setError(null)}/>}
            {assignSession > 0 && (
                <AssignRecipeToWeekDay key={assignSession} {...recipeToWeekDayProps} isOpen={isAddRecipeOpen}/>
            )}
            <RecipeDetailsTemplate
                isOpen={isRecipeDetailsOpen}
                recipe={selectedRecipeForDetails}
                setIsOpenAction={setIsRecipeDetailsOpen}
                onAddedToPlan={loadSchedule}
            />

            <div className="pb-12 px-4 sm:px-6 lg:px-12 max-w-[1600px] mx-auto">

                {/* ── Mobile layout ── */}
                <div className="md:hidden pb-8">

                    <header className="mb-8">
                        <span className="font-label text-sm font-semibold text-primary mb-1 block">Week of {weekLabel}</span>
                        <h1 className="font-headline text-3xl font-bold">This Week&apos;s Menu</h1>
                    </header>

                    {renderDayPicker()}

                    {/* Vertical meal list for selected day */}
                    {WEEK_DAYS.filter(d => d.value === selectedDay).map(day => (
                        <div key={day.id} className="space-y-6">
                            {MEAL_TYPES.map(mealType => renderMobileMealSlot(day, mealType))}
                        </div>
                    ))}

                </div>

                {/* ── Tablet layout ── */}
                <div className="hidden md:block lg:hidden pb-8">

                    <header className="mb-8">
                        <span className="font-label text-sm font-semibold text-primary mb-1 block">Week of {weekLabel}</span>
                        <h1 className="font-headline text-4xl font-bold">This Week&apos;s Menu</h1>
                    </header>

                    {renderDayPicker()}

                    {/* 3-column meal grid — same cards as desktop */}
                    {WEEK_DAYS.filter(d => d.value === selectedDay).map(day => (
                        <div key={day.id} className="grid grid-cols-3 gap-4">
                            {MEAL_TYPES.map(mealType => (
                                <div key={mealType} className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                                        <span className="font-headline text-base font-bold text-on-surface flex items-center gap-1.5">
                                            <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">{MEAL_ICONS[mealType]}</span>
                                            {capitalize(mealType)}
                                        </span>
                                    </div>
                                    {renderMealSlot(day, mealType)}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                {/* ── Desktop layout ── */}
                <div className="hidden lg:grid grid-cols-12 gap-8">

                    {/* Weekly Planner */}
                    <div className="col-span-9">
                        <header className="mb-10">
                            <span className="font-label text-sm font-semibold text-primary mb-1 block">Week of {weekLabel}</span>
                            <h1 className="font-headline text-5xl font-bold">This Week&apos;s Menu</h1>
                        </header>

                        <div className="grid grid-cols-7 gap-4">
                            {WEEK_DAYS.map((day) => {
                                const isSelected = day.value === selectedDay;
                                const isToday = day.value === TODAY;
                                return (
                                    <div
                                        key={day.id}
                                        className={`col-span-1 flex flex-col gap-4 rounded-3xl p-2 -m-2 transition-colors duration-300 ${isSelected ? 'bg-primary/[0.07]' : ''}`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSelectedDay(day.value)}
                                            aria-pressed={isSelected}
                                            className={`text-left pb-2 border-b ${isSelected ? 'border-primary/30' : 'border-outline-variant/20'}`}
                                        >
                                            <span className={`font-headline text-xl font-bold flex items-baseline gap-1.5 ${isToday ? 'text-primary' : ''}`}>
                                                {DAY_SHORT[day.name]}
                                                <span className={`font-label text-sm font-semibold tabular-nums ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>{weekDates[day.value]}</span>
                                                {isToday && <span className="ml-auto self-center text-[11px] font-label font-semibold text-primary">Today</span>}
                                            </span>
                                        </button>
                                        <div className="space-y-3">
                                            {MEAL_TYPES.map(mealType => renderMealSlot(day, mealType))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Sidebar */}
                    <aside className="col-span-3">
                        <div className="sticky top-28">
                            <div className="bg-surface-container-low rounded-3xl p-6 overflow-hidden relative">
                                <div className="relative z-10">
                                    <span className="font-label text-[10px] font-bold uppercase tracking-widest text-primary mb-2 block">Curated Just For You</span>
                                    <h2 className="font-headline text-2xl font-bold mb-6">Recommendations</h2>
                                    <div className="space-y-6">
                                        {allRecipe.slice(0, 3).map(recipe => (
                                            <button
                                                type="button"
                                                key={recipe.recipeId}
                                                className="group block w-full text-left"
                                                onClick={() => openDetails(recipe)}
                                            >
                                                <div className="flex gap-4 items-start">
                                                    <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-surface-container-high">
                                                        {recipe.imageUrl ? (
                                                            <Image
                                                                src={recipe.imageUrl} unoptimized={!isOptimizableImage(recipe.imageUrl)}
                                                                alt={recipe.name}
                                                                width={64}
                                                                height={64}
                                                                className="w-full h-full object-cover transition-transform group-hover:scale-110"
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center">
                                                                <span className="material-symbols-outlined text-outline-variant">restaurant</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex-grow">
                                                        <span className="block font-headline text-sm font-semibold leading-tight group-hover:text-primary transition-colors">
                                                            {recipe.name}
                                                        </span>
                                                        <div className="flex gap-2 mt-2 items-center flex-wrap">
                                                            {recipe.mealType?.slice(0, 1).map(tag => (
                                                                <span key={tag} className="bg-secondary-fixed text-on-secondary-fixed px-2 py-0.5 rounded-full text-[9px] font-bold font-label uppercase tracking-tighter">
                                                                    {tag}
                                                                </span>
                                                            ))}
                                                            {((recipe.prepTime ?? 0) + (recipe.cookTime ?? 0) > 0) && (
                                                                <span className="text-[10px] text-outline font-label">
                                                                    {(recipe.prepTime ?? 0) + (recipe.cookTime ?? 0)}m
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                    <Link href="/" className="pressable flex items-center justify-center w-full mt-10 h-12 bg-primary text-on-primary rounded-full font-body text-[15px] font-semibold hover:bg-primary/90">
                                        Browse All Recipes
                                    </Link>
                                </div>
                                <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-secondary/5 rounded-full blur-3xl"/>
                                <div className="absolute -top-10 -left-10 w-40 h-40 bg-primary/5 rounded-full blur-3xl"/>
                            </div>

                            <div className="mt-6 p-6 bg-surface-container-high rounded-3xl border border-outline-variant/10">
                                <div className="flex items-center gap-3 mb-3">
                                    <span className="material-symbols-outlined text-secondary">flare</span>
                                    <h4 className="font-label text-[10px] font-bold uppercase tracking-widest">Chef&apos;s Note</h4>
                                </div>
                                <p className="font-headline text-xs leading-relaxed italic text-on-surface-variant">
                                    &quot;Plan your week with seasonal ingredients. Prep sauces and bases on the weekend to save time on weeknights.&quot;
                                </p>
                            </div>
                        </div>
                    </aside>

                </div>
            </div>
        </div>
    );
}
