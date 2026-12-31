"use client";

import React, {useState} from "react";
import NutritionCheck from "@/app/components/NutritionCheck";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {collapseRow} from "@/app/utils/collapseRow";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";
import {updateRecipeInFirebase, uploadImage} from "@/app/utils/firebaseUtils/Recipe";
import {Recipe} from "@/app/data/DataInterface";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {joinAmount, rowsToIngredients} from "@/app/utils/ingredientUtils";
import {MEAL_TYPE_REQUIRED_MESSAGE, mealTypeLabel, normalizeMealTypes} from "@/app/utils/mealTypeUtils";

const MEAL_TYPE_OPTIONS = ["Breakfast", "Lunch", "Dinner"];
const AGE_GROUP_OPTIONS = ["Adult", "Kids"];

type IngredientRow = { qty: string; name: string };

export interface EditRecipeProps {
    isOpen: boolean;
    recipe: Recipe;
    setIsOpenAction: (open: boolean) => void;
}

export default function EditRecipeModal({isOpen, recipe, setIsOpenAction}: EditRecipeProps) {
    const {invalidate} = useRecipes();
    const {user} = useAuth();

    const toIngredientRows = (r: Recipe): IngredientRow[] =>
        r.ingredients?.map(i => ({qty: joinAmount(i), name: i.name})) ?? [{qty: '', name: ''}];

    const [name, setName] = useState(recipe.name);
    const [prepTime, setPrepTime] = useState<number | ''>(recipe.prepTime ?? '');
    const [cookTime, setCookTime] = useState<number | ''>(recipe.cookTime ?? '');
    const [servings, setServings] = useState<number | ''>(recipe.servings ?? '');
    // Normalise so stored values like "snacks" or "Dinner" line up with the chips and can be fixed here.
    const [mealType, setMealType] = useState<string[]>(normalizeMealTypes(recipe.mealType).map(mealTypeLabel));
    const [ageGroup, setAgeGroup] = useState<string[]>(recipe.ageGroup?.map(a => a.charAt(0).toUpperCase() + a.slice(1)) ?? []);
    const [ingredientRows, setIngredientRows] = useState<IngredientRow[]>(toIngredientRows(recipe));
    const [steps, setSteps] = useState<string[]>(recipe.steps?.length ? recipe.steps : ['']);
    const [calories, setCalories] = useState(String(recipe.nutrition?.calories ?? ''));
    const [protein, setProtein] = useState(String(recipe.nutrition?.protein ?? ''));
    const [carbohydrates, setCarbohydrates] = useState(String(recipe.nutrition?.carbohydrates ?? ''));
    const [fats, setFats] = useState(String(recipe.nutrition?.fats ?? ''));
    const [fiber, setFiber] = useState(String(recipe.nutrition?.fiber ?? ''));
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [selectedImage, setSelectedImage] = useState<string | null>(recipe.imageUrl ?? null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const toggleChip = (value: string, list: string[], setList: (v: string[]) => void) => {
        setList(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onload = () => setSelectedImage(reader.result as string);
            reader.readAsDataURL(file);
            setImageFile(file);
        }
    };

    const updateIngredientRow = (index: number, field: keyof IngredientRow, value: string) => {
        setIngredientRows(rows => rows.map((r, i) => i === index ? {...r, [field]: value} : r));
    };

    const removeIngredientRow = (index: number) => {
        setIngredientRows(rows => rows.filter((_, i) => i !== index));
    };

    const updateStep = (index: number, value: string) => {
        setSteps(s => s.map((step, i) => i === index ? value : step));
    };

    const removeStep = (index: number) => {
        setSteps(s => s.filter((_, i) => i !== index));
    };

    // What the form would save, for checking against USDA values as you type
    const nutritionCheck = (
        <NutritionCheck
            className="mt-4"
            recipe={{
                ingredients: rowsToIngredients(ingredientRows),
                servings: Number(servings) || undefined,
                nutrition: {
                    calories: Number(calories) || 0, protein: Number(protein) || 0,
                    carbohydrates: Number(carbohydrates) || 0, fats: Number(fats) || 0, fiber: Number(fiber) || 0,
                },
            }}
            onApply={n => {
                setCalories(String(n.calories ?? ''));
                setProtein(String(n.protein ?? ''));
                setCarbohydrates(String(n.carbohydrates ?? ''));
                setFats(String(n.fats ?? ''));
                setFiber(String(n.fiber ?? ''));
            }}
        />
    );

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!recipe.recipeId) return;
        if (normalizeMealTypes(mealType).length === 0) {
            setError(MEAL_TYPE_REQUIRED_MESSAGE);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const ingredients = rowsToIngredients(ingredientRows);

            const updated: Recipe = {
                recipeId: recipe.recipeId,
                createdBy: recipe.createdBy,
                createdByName: recipe.createdByName,
                isPublic: recipe.isPublic,
                aiGenerated: recipe.aiGenerated,
                name,
                prepTime: prepTime !== '' ? Number(prepTime) : undefined,
                cookTime: cookTime !== '' ? Number(cookTime) : undefined,
                servings: servings !== '' ? Number(servings) : undefined,
                mealType: normalizeMealTypes(mealType),
                ageGroup: ageGroup.map(a => a.toLowerCase()),
                ingredients,
                steps: steps.filter(s => s.trim()),
                nutrition: {
                    calories: calories ? parseInt(calories) : 0,
                    protein: protein ? parseFloat(protein) : 0,
                    carbohydrates: carbohydrates ? parseFloat(carbohydrates) : 0,
                    fats: fats ? parseFloat(fats) : 0,
                    fiber: fiber ? parseFloat(fiber) : 0,
                },
            };

            if (imageFile) {
                if (!user) throw new Error("Please sign in again to upload images.");
                updated.imageUrl = await uploadImage(imageFile, user.uid);
            } else if (selectedImage) {
                updated.imageUrl = selectedImage;
            }

            await updateRecipeInFirebase(recipe.recipeId, updated);
            invalidate();
            setIsOpenAction(false);
        } catch (error) {
            console.error("Error updating recipe:", error);
            setError(error instanceof Error && /^(Images|Please)/.test(error.message)
                ? error.message
                : "Couldn’t save your changes. Check your connection and try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Sheet open={isOpen} onClose={() => setIsOpenAction(false)} title="Edit recipe" size="large" maxWidthClass="md:max-w-3xl">
                        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">

                            {/* Hero image — tap anywhere on it to change the photo */}
                            <header className="relative w-full h-44 md:h-52 flex-shrink-0 bg-surface-container-high">
                                <RecipeImage src={selectedImage} fill sizes="(max-width: 767px) 100vw, 768px" iconClass="text-5xl" className="object-cover"/>
                                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent pointer-events-none"/>
                                <SheetDragArea className="absolute inset-x-0 top-0 h-28 z-10"/>
                                <label htmlFor="editImageUpload" className="pressable absolute top-4 left-4 z-20 cursor-pointer material-thin rounded-full h-9 px-3.5 flex items-center gap-1.5 text-on-surface shadow-sm">
                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">photo_camera</span>
                                    <span className="font-body text-sm font-semibold">{selectedImage ? "Change photo" : "Add photo"}</span>
                                </label>
                                <input id="editImageUpload" type="file" accept="image/*" onChange={handleImageChange} className="sr-only"/>
                                <button
                                    type="button"
                                    onClick={() => setIsOpenAction(false)}
                                    aria-label="Close"
                                    className="pressable absolute top-4 right-4 z-20 w-9 h-9 rounded-full material-thin text-on-surface flex items-center justify-center shadow-sm"
                                >
                                    <span className="material-symbols-outlined icon-turn text-[20px]" aria-hidden="true">close</span>
                                </button>
                                <div className="absolute bottom-4 inset-x-6 md:inset-x-10 pointer-events-none">
                                    <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">Edit Recipe</h2>
                                </div>
                            </header>

                            {/* Body */}
                            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 md:px-10 py-6 space-y-8">

                                {/* Recipe title */}
                                <div>
                                    <label className="block font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-2">Recipe Title</label>
                                    <input
                                        type="text"
                                        required
                                        aria-label="Recipe title"
                                        value={name}
                                        onChange={e => setName(e.target.value)}
                                        className="w-full font-headline text-xl bg-surface-container-low border-none rounded-xl p-4 focus:ring-2 focus:ring-primary/20 outline-none"
                                    />
                                </div>

                                {/* Time + servings */}
                                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                                    {[
                                        {label: 'Prep Time', icon: 'schedule', value: prepTime, onChange: (v: string) => setPrepTime(v === '' ? '' : parseInt(v)), unit: 'min'},
                                        {label: 'Cook Time', icon: 'cooking', value: cookTime, onChange: (v: string) => setCookTime(v === '' ? '' : parseInt(v)), unit: 'min'},
                                        {label: 'Servings', icon: 'restaurant', value: servings, onChange: (v: string) => setServings(v === '' ? '' : parseInt(v)), unit: ''},
                                    ].map(field => (
                                        <div key={field.label} className="field bg-surface-container-low rounded-xl px-2.5 py-3 sm:p-4">
                                            <label className="block font-label text-[11px] uppercase tracking-tight sm:tracking-wider font-semibold text-on-surface-variant mb-2 truncate">{field.label}</label>
                                            <div className="flex items-center gap-1">
                                                <span className="!hidden sm:!inline-block material-symbols-outlined text-primary text-base" aria-hidden="true">{field.icon}</span>
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={0}
                                                    aria-label={field.label}
                                                    value={field.value}
                                                    onChange={e => field.onChange(e.target.value)}
                                                    className="w-full bg-transparent border-none p-0 focus:ring-0 font-headline text-lg font-bold outline-none"
                                                />
                                                <span className="text-xs text-on-surface-variant font-label">{field.unit}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Meal type + age group */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-3">Meal Type<span className="text-error" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></label>
                                        <div className="flex flex-wrap gap-2">
                                            {MEAL_TYPE_OPTIONS.map(option => (
                                                <button key={option} type="button" onClick={() => toggleChip(option, mealType, setMealType)} aria-pressed={mealType.includes(option)}
                                                    className={`pressable px-4 py-2 rounded-full font-label text-xs font-bold ${mealType.includes(option) ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}`}>
                                                    {option}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-3">Age Group</label>
                                        <div className="flex flex-wrap gap-2">
                                            {AGE_GROUP_OPTIONS.map(option => (
                                                <button key={option} type="button" onClick={() => toggleChip(option, ageGroup, setAgeGroup)} aria-pressed={ageGroup.includes(option)}
                                                    className={`pressable px-4 py-2 rounded-full font-label text-xs font-bold ${ageGroup.includes(option) ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant'}`}>
                                                    {option}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Nutrition */}
                                <div>
                                    <label className="block font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-3">Nutrition <span className="normal-case text-outline font-normal">(optional)</span></label>
                                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-4">
                                        {[
                                            {label: 'Calories', unit: 'kcal', value: calories, onChange: setCalories},
                                            {label: 'Protein', unit: 'g', value: protein, onChange: setProtein},
                                            {label: 'Carbs', unit: 'g', value: carbohydrates, onChange: setCarbohydrates},
                                            {label: 'Fats', unit: 'g', value: fats, onChange: setFats},
                                            {label: 'Fiber', unit: 'g', value: fiber, onChange: setFiber},
                                        ].map(field => (
                                            <div key={field.label} className="field bg-surface-container-low rounded-xl p-3 sm:p-4">
                                                <label className="block font-label text-[11px] uppercase tracking-normal sm:tracking-wider font-semibold text-on-surface-variant mb-2 truncate">{field.label}</label>
                                                <div className="flex items-end gap-1">
                                                    <input type="number" inputMode="decimal" min={0} step="any" aria-label={field.label} value={field.value} onChange={e => field.onChange(e.target.value)}
                                                        className="w-full bg-transparent border-none p-0 focus:ring-0 font-headline text-lg font-bold outline-none"/>
                                                    <span className="text-xs text-on-surface-variant font-label mb-0.5">{field.unit}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {nutritionCheck}
                                </div>

                                {/* Ingredients */}
                                <div>
                                    <div className="flex items-baseline gap-2 mb-4">
                                        <h2 className="font-headline text-lg font-bold">Ingredients</h2>
                                    </div>
                                    <div className="space-y-3">
                                        {ingredientRows.map((row, index) => (
                                            <div key={index} data-row className="field rise-in flex items-center gap-3 bg-surface-container-low p-3 rounded-xl">
                                                <div className="w-20 flex-shrink-0">
                                                    <input type="text" value={row.qty} onChange={e => updateIngredientRow(index, 'qty', e.target.value)} placeholder="Qty" aria-label={`Quantity for ingredient ${index + 1}`}
                                                        className="w-full border-none bg-transparent rounded-lg p-2 text-center text-sm font-body focus:ring-1 focus:ring-primary/30 outline-none"/>
                                                </div>
                                                <div className="flex-1">
                                                    <input type="text" value={row.name} onChange={e => updateIngredientRow(index, 'name', e.target.value)} placeholder="Ingredient name" aria-label={`Ingredient ${index + 1}`}
                                                        className="w-full border-none bg-transparent rounded-lg p-2 text-sm font-body focus:ring-1 focus:ring-primary/30 outline-none"/>
                                                </div>
                                                <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeIngredientRow(index))} aria-label={`Remove ingredient ${index + 1}`} className="pressable text-on-surface-variant/70 hover:text-error hover:bg-error/10 rounded-full w-9 h-9 -m-1 flex items-center justify-center">
                                                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <button type="button" onClick={() => setIngredientRows(r => [...r, {qty: '', name: ''}])}
                                        className="mt-3 flex items-center gap-1 text-primary hover:bg-primary/10 px-3 py-2 -ml-3 rounded-full pressable">
                                        <span className="material-symbols-outlined text-lg">add</span>
                                        <span className="font-label text-xs font-bold">ADD ITEM</span>
                                    </button>
                                </div>

                                {/* Steps */}
                                <div>
                                    <h2 className="font-headline text-lg font-bold mb-4">Instructions</h2>
                                    <div className="space-y-4">
                                        {steps.map((step, index) => (
                                            <div key={index} data-row className="rise-in flex gap-3 sm:gap-4 items-start">
                                                <div className={`flex-none w-8 h-8 rounded-full font-headline font-bold flex items-center justify-center mt-1 text-sm bg-primary-fixed text-on-primary-fixed`}>
                                                    {index + 1}
                                                </div>
                                                <div className="flex-1">
                                                    <textarea rows={2} value={step} onChange={e => updateStep(index, e.target.value)} placeholder="Describe this step..." aria-label={`Step ${index + 1}`}
                                                        className="w-full border-none bg-surface-container-low rounded-xl p-4 text-sm font-body focus:ring-1 focus:ring-primary/30 resize-none outline-none"/>
                                                </div>
                                                {steps.length > 1 && (
                                                    <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeStep(index))} aria-label={`Remove step ${index + 1}`} className="pressable text-on-surface-variant/70 hover:text-error hover:bg-error/10 rounded-full w-9 h-9 mt-1 flex items-center justify-center flex-shrink-0">
                                                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    <button type="button" onClick={() => setSteps(s => [...s, ''])}
                                        className="mt-4 flex items-center gap-1 text-primary hover:bg-primary/10 px-3 py-2 -ml-3 rounded-full pressable">
                                        <span className="material-symbols-outlined text-lg">playlist_add</span>
                                        <span className="font-label text-xs font-bold">ADD STEP</span>
                                    </button>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="flex-shrink-0 px-6 md:px-10 pt-3 pb-4 shadow-[0_-1px_0_rgba(24,29,20,0.06)]">
                                <Presence show={!!error}>
                                    <p role="alert" className="shake mb-3 flex items-center gap-1.5 text-sm font-body text-error">
                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
                                        {error}
                                    </p>
                                </Presence>
                                <div className="flex gap-3">
                                    <button type="button" onClick={() => setIsOpenAction(false)}
                                        className="pressable flex-1 h-12 rounded-full bg-on-surface/5 font-body text-[15px] font-semibold text-on-surface hover:bg-on-surface/10">
                                        Cancel
                                    </button>
                                    <button type="submit" disabled={loading}
                                        className="pressable lift flex-[2] h-12 rounded-full bg-primary text-on-primary font-body text-[15px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
                                        {loading && <Spinner/>}
                                        {loading ? 'Saving…' : 'Save Changes'}
                                    </button>
                                </div>
                            </div>

                        </form>
        </Sheet>
    );
}
