import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import {Recipe} from "@/app/data/DataInterface";
import React, {useState} from "react";
import Link from "next/link";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useAiAccess} from "@/lib/ai/client";
import {Menu, MenuButton, MenuItem, MenuItems} from "@headlessui/react";
import {AddToPlanButton} from "@/app/components/AddToPlan";
import NutritionCheck from "@/app/components/NutritionCheck";
import {formatIngredient} from "@/app/utils/ingredientUtils";
import {describeOccasion} from "@/app/utils/mealTypeUtils";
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

function Fact({icon, children}: {icon: string; children: React.ReactNode}) {
    return (
        <li className="flex items-center gap-1 whitespace-nowrap">
            <span className="material-symbols-outlined text-primary !text-[18px]" aria-hidden="true">{icon}</span>
            {children}
        </li>
    );
}

const menuItemCss = "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-left data-[focus]:bg-on-surface/5";

function MenuIcon({name}: {name: string}) {
    return <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{name}</span>;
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

    const canManage = !!(onEdit || onDelete || onTogglePublic);
    const occasion = describeOccasion(recipe.mealType, recipe.ageGroup);
    const nutrition = [
        {label: "kcal", value: recipe.nutrition?.calories, unit: ""},
        {label: "protein", value: recipe.nutrition?.protein, unit: "g"},
        {label: "carbs", value: recipe.nutrition?.carbohydrates, unit: "g"},
        {label: "fat", value: recipe.nutrition?.fats, unit: "g"},
        {label: "fiber", value: recipe.nutrition?.fiber, unit: "g"},
    ].filter(n => (n.value ?? 0) > 0);
    const hasIngredients = !!recipe.ingredients?.length;
    const hasSteps = !!recipe.steps?.length;
    const reelHref = user && recipe.recipeId && hasSteps ? `/make-reel?recipe=${encodeURIComponent(recipe.recipeId)}` : null;
    const remixHref = aiAccess === "ready" && recipe.recipeId && hasSteps ? `/remix?recipe=${encodeURIComponent(recipe.recipeId)}` : null;
    // The bar has room for one action beside Add to plan; Remix takes it and the reel moves into the menu
    const secondary = remixHref ? {href: remixHref, icon: "autorenew", label: "Remix"}
        : reelHref && !canManage ? {href: reelHref, icon: "movie", label: "Make a reel"} : null;
    const hasMenu = canManage || !!(remixHref && reelHref);

    const nutritionList = nutrition.length > 0 && (
        <dl className="flex-1 flex gap-2">
            {nutrition.map(n => (
                <div key={n.label} className="flex-1 flex flex-col-reverse">
                    <dt className="font-label text-[13px] text-on-surface-variant">{n.label}</dt>
                    <dd className="font-headline text-[17px] leading-snug font-bold text-on-surface tabular-nums whitespace-nowrap">{n.value}{n.unit && ` ${n.unit}`}</dd>
                </div>
            ))}
        </dl>
    );

    return (
        <Sheet
            open={isOpen}
            onClose={() => setIsOpenAction(false)}
            title={recipe.name}
            size="large"
            maxWidthClass="md:max-w-4xl"
        >
            {/* Top strip doubles as a drag handle on phones */}
            <SheetDragArea className="absolute top-0 inset-x-0 md:left-auto z-20 h-16 flex items-start justify-end p-3">
                <button
                    type="button"
                    onClick={() => setIsOpenAction(false)}
                    aria-label="Close"
                    className="pressable w-9 h-9 rounded-full material-thin text-on-surface flex items-center justify-center shadow-sm"
                >
                    <span className="material-symbols-outlined icon-turn text-[20px]" aria-hidden="true">close</span>
                </button>
            </SheetDragArea>

            {/* Phones: one scrolling column above a fixed action bar. Larger screens: photo, summary and
                actions stay on the left while the recipe scrolls on the right. */}
            <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[23.25rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto]">
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col md:contents">
                    <div className="contents md:block md:min-h-0 md:overflow-y-auto md:overscroll-contain md:bg-surface-container">
                        <header className="relative w-full h-52 md:h-64 flex-shrink-0 bg-surface-container-high">
                            <RecipeImage src={recipe.imageUrl} fill sizes="(max-width: 767px) 100vw, 372px" iconClass="text-6xl" className="object-cover"/>
                        </header>

                        <div className="px-6 md:px-7 pt-5 md:pt-6">
                            <h1 className={`font-headline ${recipe.name.length > 45 ? "text-2xl" : "text-[1.875rem]"} font-bold text-on-surface leading-[1.12] break-words`}>
                                {recipe.name}
                            </h1>
                            {recipe.createdByName && (
                                <p className="mt-1.5 font-body text-sm text-on-surface-variant">by {recipe.createdByName}</p>
                            )}
                            {recipe.aiGenerated && (
                                <p className="mt-1.5 font-body text-sm text-on-surface-variant flex gap-1.5">
                                    <span className="material-symbols-outlined !text-[18px]" aria-hidden="true">info</span>
                                    Written by AI. Taste as you go, and check the timings and ingredients.
                                </p>
                            )}
                            {occasion && <p className="mt-2 font-body text-[15px] text-on-surface-variant">{occasion}</p>}
                            <ul className="mt-3 flex flex-wrap gap-x-2.5 gap-y-2 font-body text-sm font-medium text-on-surface">
                                {(recipe.prepTime ?? 0) > 0 && <Fact icon="schedule">{recipe.prepTime} min prep</Fact>}
                                {(recipe.cookTime ?? 0) > 0 && <Fact icon="cooking">{recipe.cookTime} min cook</Fact>}
                                {(recipe.servings ?? 0) > 0 && <Fact icon="group">Serves {recipe.servings}</Fact>}
                                {onTogglePublic && <Fact icon={recipe.isPublic ? "public" : "lock"}>{recipe.isPublic ? "Public" : "Private"}</Fact>}
                            </ul>
                        </div>

                        {(nutrition.length > 0 || hasIngredients) && (
                            <section aria-label="Nutrition per serving" className="order-last md:order-none px-6 md:px-7 pt-2 md:pt-4 pb-8 md:pb-6">
                                {nutrition.length > 0 && (
                                    <div className="md:hidden flex items-baseline justify-between mb-2" aria-hidden="true">
                                        <p className="font-headline text-2xl font-bold tracking-[-0.02em]">Nutrition</p>
                                        <span className="font-label text-sm text-on-surface-variant">per serving</span>
                                    </div>
                                )}
                                {hasIngredients
                                    ? <NutritionCheck key={recipe.recipeId} recipe={recipe}>{nutritionList}</NutritionCheck>
                                    : nutritionList}
                            </section>
                        )}
                    </div>

                    <div className="px-6 md:px-9 pt-7 md:pt-8 pb-8 flex flex-col gap-8 md:col-start-2 md:row-start-1 md:row-span-2 md:min-h-0 md:overflow-y-auto md:overscroll-contain">
                    {hasIngredients && (
                        <section>
                            <div className="flex items-baseline justify-between mb-2 md:pr-10">
                                <h2 className="font-headline text-2xl font-bold">Ingredients</h2>
                                <span className="font-label text-sm text-on-surface-variant tabular-nums">
                                    {checkedItems.size > 0 ? `${checkedItems.size} of ${recipe.ingredients!.length}` : `${recipe.ingredients!.length} items`}
                                </span>
                            </div>
                            <ul className={`-mx-2 ${recipe.ingredients!.length > 5 ? "lg:columns-2 lg:gap-6" : ""}`}>
                                {recipe.ingredients!.map((ingredient, idx) => {
                                    const isChecked = checkedItems.has(idx);
                                    return (
                                        <li key={idx} className="break-inside-avoid">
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
                        <section>
                            <h2 className="font-headline text-2xl font-bold mb-4">Method</h2>
                            <ol className="space-y-4">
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
                        <p className="font-body text-on-surface-variant">This recipe doesn’t have ingredients or steps yet.</p>
                    )}
                    </div>
                </div>

                <div className="relative z-10 flex flex-wrap gap-2 px-5 py-4 md:px-7 md:pb-7 bg-background md:bg-surface-container shadow-[0_-8px_24px_rgba(24,29,20,0.08)] md:shadow-none empty:hidden">
                    <AddToPlanButton recipe={recipe} onAdded={onAddedToPlan}/>
                    {/* Kept together, so a narrow bar wraps them as one row under Add to plan */}
                    {(secondary || hasMenu) && (
                        <div className={`flex gap-2 ${secondary ? "flex-1" : ""}`}>
                            {secondary && (
                                <Link href={secondary.href} className="pressable h-12 px-5 flex-1 rounded-full bg-surface-container-highest md:bg-surface-container-lowest text-on-surface font-body font-semibold flex items-center justify-center gap-2 whitespace-nowrap">
                                    <MenuIcon name={secondary.icon}/>
                                    {secondary.label}
                                </Link>
                            )}
                            {hasMenu && (
                                <Menu>
                                    <MenuButton aria-label="More actions" className="pressable w-12 h-12 flex-shrink-0 rounded-full bg-surface-container-highest md:bg-surface-container-lowest text-on-surface flex items-center justify-center">
                                        <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
                                    </MenuButton>
                                    <MenuItems
                                        transition
                                        anchor={{to: "top end", gap: 8, padding: 16}}
                                        className="z-[70] w-52 origin-bottom-right rounded-2xl bg-surface-container-lowest shadow-[0_12px_40px_rgba(24,29,20,0.2)] p-1.5 text-on-surface focus:outline-none transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
                                    >
                                        {reelHref && (
                                            <MenuItem>
                                                <Link href={reelHref} className={menuItemCss}><MenuIcon name="movie"/>Make a reel</Link>
                                            </MenuItem>
                                        )}
                                        {onEdit && (
                                            <MenuItem>
                                                <button type="button" onClick={onEdit} className={menuItemCss}><MenuIcon name="edit"/>Edit</button>
                                            </MenuItem>
                                        )}
                                        {onTogglePublic && (
                                            <MenuItem>
                                                <button type="button" onClick={onTogglePublic} className={menuItemCss}>
                                                    <MenuIcon name={recipe.isPublic ? "lock" : "public"}/>
                                                    {recipe.isPublic ? "Make private" : "Make public"}
                                                </button>
                                            </MenuItem>
                                        )}
                                        {onDelete && (
                                            <MenuItem>
                                                <button type="button" onClick={onDelete} className={`${menuItemCss} text-error`}><MenuIcon name="delete"/>Delete</button>
                                            </MenuItem>
                                        )}
                                    </MenuItems>
                                </Menu>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </Sheet>
    );
}
