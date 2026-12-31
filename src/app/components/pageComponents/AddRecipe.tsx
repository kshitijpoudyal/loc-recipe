"use client";

import React, {useEffect, useState} from "react";
import NutritionCheck from "@/app/components/NutritionCheck";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {collapseRow} from "@/app/utils/collapseRow";
import {addRecipeToFirebase, uploadImage} from "@/app/utils/firebaseUtils/Recipe";
import {Recipe} from "@/app/data/DataInterface";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {getUserDisplayName} from "@/app/utils/firebaseUtils/User";
import {takeDraft} from "@/lib/ai/client";
import {joinAmount, rowsToIngredients} from "@/app/utils/ingredientUtils";
import {MEAL_TYPE_REQUIRED_MESSAGE, mealTypeLabel, normalizeMealTypes} from "@/app/utils/mealTypeUtils";
import ConfirmDialog from "@/app/components/baseComponents/ConfirmDialog";

const MEAL_TYPE_OPTIONS = ["Breakfast", "Lunch", "Dinner"];
const AGE_GROUP_OPTIONS = ["Adult", "Kids"];

type IngredientRow = { qty: string; name: string };

export default function AddRecipeComponent() {
    const { user } = useAuth();
    const { invalidate } = useRecipes();
    const [firestoreDisplayName, setFirestoreDisplayName] = useState<string | null>(null);

    useEffect(() => {
        if (user?.uid) {
            getUserDisplayName(user.uid).then(setFirestoreDisplayName);
        }
    }, [user?.uid]);

    const [toast, setToast] = useState<{type: 'success' | 'error'; message: string} | null>(null);
    const [confirmClearOpen, setConfirmClearOpen] = useState(false);

    // Toasts confirm and get out of the way
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), toast.type === 'success' ? 3500 : 6000);
        return () => clearTimeout(t);
    }, [toast]);
    const [name, setName] = useState('');
    const [prepTime, setPrepTime] = useState<number | ''>('');
    const [cookTime, setCookTime] = useState<number | ''>('');
    const [servings, setServings] = useState<number | ''>('');
    const [mealType, setMealType] = useState<string[]>([]);
    const [ageGroup, setAgeGroup] = useState<string[]>([]);
    const [ingredientRows, setIngredientRows] = useState<IngredientRow[]>([{qty: '', name: ''}, {qty: '', name: ''}]);
    const [steps, setSteps] = useState<string[]>(['', '']);
    const [calories, setCalories] = useState('');
    const [protein, setProtein] = useState('');
    const [carbohydrates, setCarbohydrates] = useState('');
    const [fats, setFats] = useState('');
    const [fiber, setFiber] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [importedImageUrl, setImportedImageUrl] = useState<string | null>(null);
    const [aiGenerated, setAiGenerated] = useState(false);
    const [loading, setLoading] = useState(false);
    // Every import opens the nutrition check, so wrong numbers are seen before saving
    const [importCount, setImportCount] = useState(0);
    const [importUrl, setImportUrl] = useState('');
    const [importLoading, setImportLoading] = useState(false);
    const [importStatus, setImportStatus] = useState<{type: 'success' | 'error'; message: string} | null>(null);
    const [showJsonImport, setShowJsonImport] = useState(false);
    const [jsonText, setJsonText] = useState('');
    const [jsonStatus, setJsonStatus] = useState<{type: 'success' | 'error'; message: string} | null>(null);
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

    const addIngredientRow = () => {
        setIngredientRows(rows => [...rows, {qty: '', name: ''}]);
    };

    const updateStep = (index: number, value: string) => {
        setSteps(s => s.map((step, i) => i === index ? value : step));
    };

    const removeStep = (index: number) => {
        setSteps(s => s.filter((_, i) => i !== index));
    };

    const addStep = () => {
        setSteps(s => [...s, '']);
    };

    const hasDraft = !!(name || prepTime !== '' || cookTime !== '' || servings !== '' || mealType.length || ageGroup.length
        || ingredientRows.some(r => r.qty || r.name) || steps.some(Boolean) || calories || protein || carbohydrates || fats || fiber || selectedImage);

    const requestClear = () => {
        if (hasDraft) setConfirmClearOpen(true);
    };

    const clearForm = () => {
        setName('');
        setPrepTime('');
        setCookTime('');
        setServings('');
        setMealType([]);
        setAgeGroup([]);
        setIngredientRows([{qty: '', name: ''}, {qty: '', name: ''}]);
        setSteps(['', '']);
        setCalories('');
        setProtein('');
        setCarbohydrates('');
        setFats('');
        setFiber('');
        setImageFile(null);
        setSelectedImage(null);
        setImportedImageUrl(null);
        setImportUrl('');
        setImportStatus(null);
        setAiGenerated(false);
        setImportCount(0);
    };

    const prefillForm = (data: {
        name?: string; prepTime?: number; cookTime?: number; servings?: number;
        mealType?: string[]; ingredients?: {qty: string; name: string}[]; steps?: string[];
        nutrition?: {calories?: number; protein?: number; carbohydrates?: number; fats?: number; fiber?: number};
        imageUrl?: string;
    }) => {
        setImportCount(n => n + 1);
        if (data.name) setName(data.name);
        if (data.prepTime) setPrepTime(data.prepTime);
        if (data.cookTime) setCookTime(data.cookTime);
        if (data.servings) setServings(data.servings);
        const importedMealTypes = normalizeMealTypes(data.mealType);
        if (importedMealTypes.length) setMealType(importedMealTypes.map(mealTypeLabel));
        if (data.ingredients?.length) setIngredientRows(data.ingredients);
        if (data.steps?.length) setSteps(data.steps);
        if (data.nutrition) {
            if (data.nutrition.calories) setCalories(String(data.nutrition.calories));
            if (data.nutrition.protein) setProtein(String(data.nutrition.protein));
            if (data.nutrition.carbohydrates) setCarbohydrates(String(data.nutrition.carbohydrates));
            if (data.nutrition.fats) setFats(String(data.nutrition.fats));
            if (data.nutrition.fiber) setFiber(String(data.nutrition.fiber));
        }
        if (data.imageUrl) {
            setSelectedImage(data.imageUrl);
            setImportedImageUrl(data.imageUrl);
        }
    };

    // An AI recipe sent here by "Edit before saving"
    useEffect(() => {
        const draft = takeDraft();
        if (!draft) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft lives in browser storage
        prefillForm({...draft, ingredients: draft.ingredients.map(i => ({qty: joinAmount(i), name: i.name}))});
        setAiGenerated(true);
    }, []);

    const handleImport = async () => {
        if (!importUrl.trim()) return;
        setImportLoading(true);
        setImportStatus(null);
        try {
            const idToken = await user?.getIdToken();
            const res = await fetch('/api/import-recipe', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(idToken ? {Authorization: `Bearer ${idToken}`} : {}),
                },
                body: JSON.stringify({url: importUrl.trim()}),
            });
            const data = await res.json();
            if (!res.ok) {
                setImportStatus({type: 'error', message: data.error ?? 'Could not import recipe'});
                return;
            }
            prefillForm(data);
            setAiGenerated(false);
            const domain = new URL(importUrl.trim()).hostname.replace('www.', '');
            setImportStatus({type: 'success', message: `Imported from ${domain} — review and publish`});
        } catch {
            setImportStatus({type: 'error', message: 'Failed to reach the URL'});
        } finally {
            setImportLoading(false);
        }
    };

    const handleJsonImport = () => {
        setJsonStatus(null);
        try {
            const data = JSON.parse(jsonText) as Record<string, unknown>;
            const rawIngredients = data.ingredients as {qty?: string; name?: string; quantity?: number; unit?: string}[] | undefined;
            const ingredients = rawIngredients?.map(ing => ({
                qty: ing.qty ?? [ing.quantity, ing.unit].filter(Boolean).join(' '),
                name: ing.name ?? '',
            }));
            prefillForm({...(data as Parameters<typeof prefillForm>[0]), ingredients});
            setJsonStatus({type: 'success', message: 'Applied'});
            setJsonText('');
            setShowJsonImport(false);
        } catch {
            setJsonStatus({type: 'error', message: 'Invalid JSON'});
        }
    };

    // What the form would save, for checking against USDA values as you type
    const nutritionCheck = (
        <NutritionCheck
            className="mt-4"
            openSignal={importCount}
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
        if (!user) {
            setToast({type: 'error', message: 'Please sign in again to save recipes.'});
            return;
        }
        if (normalizeMealTypes(mealType).length === 0) {
            setToast({type: 'error', message: MEAL_TYPE_REQUIRED_MESSAGE});
            return;
        }
        setLoading(true);
        setToast(null);

        try {
            const ingredients = rowsToIngredients(ingredientRows);

            const recipe: Recipe = {
                name,
                prepTime: prepTime !== '' ? Number(prepTime) : undefined,
                cookTime: cookTime !== '' ? Number(cookTime) : undefined,
                servings: servings !== '' ? Number(servings) : undefined,
                mealType: normalizeMealTypes(mealType),
                ageGroup: ageGroup.map(a => a.toLowerCase()),
                // Never fall back to the email: the name is stored on shared-library copies.
                createdByName: firestoreDisplayName || user?.displayName || undefined,
                ingredients,
                steps: steps.filter(s => s.trim()),
                nutrition: {
                    calories: calories ? parseInt(calories) : 0,
                    protein: protein ? parseFloat(protein) : 0,
                    carbohydrates: carbohydrates ? parseFloat(carbohydrates) : 0,
                    fats: fats ? parseFloat(fats) : 0,
                    fiber: fiber ? parseFloat(fiber) : 0,
                },
                aiGenerated,
            };

            if (imageFile) {
                recipe.imageUrl = await uploadImage(imageFile, user.uid);
            } else if (importedImageUrl) {
                recipe.imageUrl = importedImageUrl;
            }

            await addRecipeToFirebase(recipe, user.uid);
            invalidate();
            setToast({type: 'success', message: `“${name}” published`});
            clearForm();
            window.scrollTo({top: 0, behavior: 'smooth'});
        } catch (error) {
            console.error("Error adding recipe:", error);
            setToast({type: 'error', message: error instanceof Error && /^(Images|Please)/.test(error.message)
                ? error.message
                : 'Couldn’t publish. Check your connection and try again — your draft is still here.'});
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>

            {/* Toast — anchored under the header, announced to screen readers */}
            <div aria-live="polite" className="fixed top-[calc(4.25rem+env(safe-area-inset-top))] md:top-20 inset-x-0 z-[90] flex justify-center px-4 pointer-events-none">
                <Presence show={!!toast} variant="toast" className="pointer-events-auto">
                    <div
                        role={toast?.type === 'error' ? 'alert' : 'status'}
                        className="flex items-center gap-2.5 max-w-sm pl-4 pr-2 py-2 rounded-full bg-inverse-surface/95 backdrop-blur-xl text-inverse-on-surface shadow-[0_12px_40px_rgba(24,29,20,0.25)]"
                    >
                        <span className={`material-symbols-outlined text-[20px] ${toast?.type === 'success' ? 'text-inverse-primary' : 'text-error-container'}`} aria-hidden="true">
                            {toast?.type === 'success' ? 'check_circle' : 'error'}
                        </span>
                        <span className="font-body text-sm">{toast?.message}</span>
                        <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="pressable ml-1 w-8 h-8 flex-shrink-0 rounded-full flex items-center justify-center hover:bg-white/10">
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                        </button>
                    </div>
                </Presence>
            </div>

            <ConfirmDialog
                isOpen={confirmClearOpen}
                title="Clear Draft?"
                message="Everything you’ve entered for this recipe will be removed."
                confirmLabel="Clear"
                variant="danger"
                onConfirm={() => { clearForm(); setConfirmClearOpen(false); }}
                onCancel={() => setConfirmClearOpen(false)}
            />

            {/* ── Mobile layout ── */}
            <div className="md:hidden pt-[calc(3.5rem+env(safe-area-inset-top)+1.5rem)] pb-48 px-5 max-w-2xl mx-auto space-y-10">

                {/* 0. Import from URL */}
                <section className="bg-surface-container-low rounded-2xl p-5">
                    <h3 className="font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-3 flex items-center gap-2">
                        <span className="material-symbols-outlined text-base">link</span>
                        Import from URL
                        <button
                            type="button"
                            onClick={() => { setShowJsonImport(v => !v); setJsonStatus(null); }}
                            className="ml-auto -my-1 px-2 py-1 rounded-md text-[11px] font-mono text-on-surface-variant hover:text-primary hover:bg-primary/10 pressable"
                            title="Paste JSON"
                            aria-label="Paste recipe JSON"
                            aria-expanded={showJsonImport}
                        >{'{}'}</button>
                    </h3>
                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={importUrl}
                            onChange={e => setImportUrl(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleImport())}
                            placeholder="Paste recipe URL…"
                            aria-label="Recipe URL"
                            className="flex-1 min-w-0 bg-background rounded-xl transition-shadow px-4 py-3 font-body text-sm outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline"
                        />
                        <button
                            type="button"
                            onClick={handleImport}
                            disabled={importLoading || !importUrl.trim()}
                            aria-label={importLoading ? "Importing" : "Import recipe"}
                            className="pressable px-4 py-3 rounded-xl bg-primary text-on-primary font-label text-xs font-bold disabled:opacity-40 flex items-center gap-1"
                        >
                            {importLoading
                                ? <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                                : <span className="material-symbols-outlined text-sm">download</span>
                            }
                        </button>
                    </div>
                    <Presence show={!!importStatus}>
                        <p className={`pt-3 text-xs font-label flex items-center gap-1 ${importStatus?.type === 'success' ? 'text-primary' : 'text-error'}`}>
                            <span className="material-symbols-outlined text-sm">{importStatus?.type === 'success' ? 'check_circle' : 'error'}</span>
                            {importStatus?.message}
                        </p>
                    </Presence>
                    <Presence show={showJsonImport}>
                        <div className="pt-3 px-0.5 pb-0.5 space-y-2">
                            <textarea
                                rows={6}
                                value={jsonText}
                                onChange={e => setJsonText(e.target.value)}
                                placeholder={'{\n  "name": "...",\n  "ingredients": [...]\n}'}
                                className="w-full bg-background rounded-xl px-4 py-3 font-mono text-xs outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline resize-none"
                            />
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={handleJsonImport}
                                    disabled={!jsonText.trim()}
                                    className="px-4 py-2 rounded-xl bg-primary text-on-primary font-mono text-xs font-bold disabled:opacity-40 pressable"
                                >apply</button>
                                {jsonStatus && (
                                    <span className={`text-xs font-mono ${jsonStatus.type === 'success' ? 'text-primary' : 'text-error'}`}>
                                        {jsonStatus.message}
                                    </span>
                                )}
                            </div>
                        </div>
                    </Presence>
                </section>

                {/* 1. Hero image upload */}
                <section>
                    <label htmlFor="imageUploadMobile" className="cursor-pointer block">
                        <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-surface-container-low border-2 border-dashed border-outline-variant/30 flex flex-col items-center justify-center text-center p-8 transition-colors hover:bg-surface-container-high/50">
                            {selectedImage && <RecipeImage src={selectedImage} alt="Recipe preview" fill sizes="100vw" iconClass="text-5xl" className="object-cover"/>}
                            <div className={`relative z-10 ${selectedImage ? 'opacity-0' : ''}`}>
                                <span className="material-symbols-outlined text-5xl text-primary-container mb-4 block" style={{fontVariationSettings: "'FILL' 1"}}>add_a_photo</span>
                                <p className="font-headline italic text-lg text-on-surface-variant">Capture the soul of your dish</p>
                                <p className="font-label text-sm text-outline tracking-wide mt-2">TAP TO UPLOAD HERO PHOTO</p>
                            </div>
                        </div>
                    </label>
                    <input id="imageUploadMobile" type="file" accept="image/*" onChange={handleImageChange} className="sr-only"/>
                </section>

                {/* 2. Recipe title */}
                <section>
                    <label className="block font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-3">
                        Recipe Title
                    </label>
                    <input
                        type="text"
                        required
                        aria-label="Recipe title"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g. Heirloom Tomato & Basil Tart"
                        className="w-full font-headline text-2xl bg-surface-container-low border-none rounded-xl p-5 focus:ring-2 focus:ring-primary/20 focus:bg-surface-container-highest transition-colors placeholder:text-outline placeholder:italic outline-none"
                    />
                </section>

                {/* 3. Prep Time / Cook Time / Servings */}
                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                    {[
                        {label: 'Prep Time', icon: 'schedule', value: prepTime, onChange: (v: string) => setPrepTime(v === '' ? '' : parseInt(v)), placeholder: '30'},
                        {label: 'Cook Time', icon: 'cooking', value: cookTime, onChange: (v: string) => setCookTime(v === '' ? '' : parseInt(v)), placeholder: '20'},
                        {label: 'Servings', icon: 'restaurant', value: servings, onChange: (v: string) => setServings(v === '' ? '' : parseInt(v)), placeholder: '4'},
                    ].map(field => (
                        <div key={field.label} className="field bg-surface-container-low rounded-xl p-3 sm:p-4">
                            <label className="block font-label text-[11px] uppercase tracking-normal sm:tracking-wider font-semibold text-on-surface-variant mb-2 truncate">{field.label}</label>
                            <div className="flex items-center gap-2">
                                <span className="!hidden min-[360px]:!inline-block material-symbols-outlined text-primary text-base" aria-hidden="true">{field.icon}</span>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    aria-label={field.label}
                                    value={field.value}
                                    onChange={e => field.onChange(e.target.value)}
                                    placeholder={field.placeholder}
                                    className="w-full bg-transparent border-none p-0 focus:ring-0 font-headline text-lg font-bold outline-none"
                                />
                            </div>
                        </div>
                    ))}
                </div>

                {/* 4. Meal Type + Age Group */}
                <section>
                    <h3 className="font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-4">Meal Type<span className="text-error" aria-hidden="true"> *</span><span className="sr-only"> (required)</span> &amp; Age Group</h3>
                    <div className="flex flex-wrap gap-2">
                        {MEAL_TYPE_OPTIONS.map(option => (
                            <button
                                key={option}
                                type="button"
                                onClick={() => toggleChip(option, mealType, setMealType)}
                                aria-pressed={mealType.includes(option)}
                                className={`pressable px-4 py-2 rounded-full font-label text-xs font-bold flex items-center gap-1 ${
                                    mealType.includes(option)
                                        ? 'bg-primary text-on-primary'
                                        : 'bg-surface-container-high text-on-surface'
                                }`}
                            >
                                {option}
                                {mealType.includes(option) && <span className="pop-in material-symbols-outlined text-xs" aria-hidden="true">close</span>}
                            </button>
                        ))}
                        {AGE_GROUP_OPTIONS.map(option => (
                            <button
                                key={option}
                                type="button"
                                onClick={() => toggleChip(option, ageGroup, setAgeGroup)}
                                aria-pressed={ageGroup.includes(option)}
                                className={`pressable px-4 py-2 rounded-full font-label text-xs font-bold flex items-center gap-1 ${
                                    ageGroup.includes(option)
                                        ? 'bg-secondary-fixed text-on-secondary-fixed'
                                        : 'bg-surface-container-high text-on-surface'
                                }`}
                            >
                                {option}
                                {ageGroup.includes(option) && <span className="pop-in material-symbols-outlined text-xs" aria-hidden="true">close</span>}
                            </button>
                        ))}
                    </div>
                </section>

                {/* 5. Nutrition */}
                <section>
                    <h3 className="font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-4">Nutrition <span className="normal-case text-outline font-normal">(optional)</span></h3>
                    <div className="grid grid-cols-2 gap-4">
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
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        step="any"
                                        aria-label={field.label}
                                        value={field.value}
                                        onChange={e => field.onChange(e.target.value)}
                                        className="w-full bg-transparent border-none p-0 focus:ring-0 font-headline text-xl font-bold outline-none"
                                    />
                                    <span className="text-xs text-outline font-label mb-0.5">{field.unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                    {nutritionCheck}
                </section>

                {/* 6. Ingredients */}
                <section>
                    <div className="flex items-baseline gap-2 mb-6">
                        <h2 className="font-headline text-xl font-bold">Ingredients</h2>
                        <span className="font-label text-xs uppercase tracking-widest text-outline">The Palette</span>
                    </div>
                    <div className="space-y-3">
                        {ingredientRows.map((row, index) => (
                            <div key={index} data-row className="field rise-in flex items-center gap-3 bg-surface-container-low p-3 rounded-xl">
                                <div className="w-16 flex-shrink-0">
                                    <input
                                        type="text"
                                        value={row.qty}
                                        onChange={e => updateIngredientRow(index, 'qty', e.target.value)}
                                        placeholder="Qty"
                                        aria-label={`Quantity for ingredient ${index + 1}`}
                                        className="w-full border-none bg-transparent rounded-lg p-2 text-center text-sm font-body focus:ring-1 focus:ring-primary/30 outline-none"
                                    />
                                </div>
                                <div className="flex-1">
                                    <input
                                        type="text"
                                        value={row.name}
                                        onChange={e => updateIngredientRow(index, 'name', e.target.value)}
                                        placeholder="Ingredient name"
                                        aria-label={`Ingredient ${index + 1}`}
                                        className="w-full border-none bg-transparent rounded-lg p-2 text-sm font-body focus:ring-1 focus:ring-primary/30 outline-none"
                                    />
                                </div>
                                <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeIngredientRow(index))} aria-label={`Remove ingredient ${index + 1}`} className="pressable text-on-surface-variant/70 hover:text-error hover:bg-error/10 rounded-full w-9 h-9 flex items-center justify-center flex-shrink-0 -m-1">
                                    <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                                </button>
                            </div>
                        ))}
                    </div>
                    <button type="button" onClick={addIngredientRow} className="mt-4 flex items-center gap-1 text-primary hover:bg-primary/10 px-3 py-2 -ml-3 rounded-full pressable">
                        <span className="material-symbols-outlined text-lg">add</span>
                        <span className="font-label text-xs font-bold">ADD ITEM</span>
                    </button>
                </section>

                {/* 7. Steps */}
                <section>
                    <div className="flex items-baseline gap-2 mb-6">
                        <h2 className="font-headline text-xl font-bold">Preparation</h2>
                        <span className="font-label text-xs uppercase tracking-widest text-outline">The Process</span>
                    </div>
                    <div className="space-y-6">
                        {steps.map((step, index) => (
                            <div key={index} data-row className="rise-in flex gap-3 items-start">
                                <div className={`flex-none w-10 h-10 rounded-full font-headline font-bold flex items-center justify-center mt-1 bg-primary-fixed text-on-primary-fixed`}>
                                    {index + 1}
                                </div>
                                <div className="flex-1">
                                    <textarea
                                        rows={2}
                                        value={step}
                                        onChange={e => updateStep(index, e.target.value)}
                                        placeholder="Describe this step..."
                                        aria-label={`Step ${index + 1}`}
                                        className="w-full border-none bg-surface-container-low rounded-xl p-4 text-sm font-body focus:ring-1 focus:ring-primary/30 resize-none outline-none"
                                    />
                                </div>
                                {steps.length > 1 && (
                                    <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeStep(index))} aria-label={`Remove step ${index + 1}`} className="pressable text-on-surface-variant/70 hover:text-error hover:bg-error/10 rounded-full w-9 h-9 flex items-center justify-center flex-shrink-0 mt-2">
                                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                    <button type="button" onClick={addStep} className="mt-6 flex items-center gap-1 text-primary hover:bg-primary/10 px-3 py-2 -ml-3 rounded-full pressable">
                        <span className="material-symbols-outlined text-lg">playlist_add</span>
                        <span className="font-label text-xs font-bold">ADD STEP</span>
                    </button>
                </section>
            </div>

            {/* Mobile fixed footer */}
            <footer className="fixed bottom-0 left-0 w-full z-30 pt-3 pb-[calc(var(--tabbar-h)+0.75rem)] px-5 material-chrome md:hidden">
                <div className="max-w-2xl mx-auto grid grid-cols-[2fr_3fr] gap-3">
                    <button
                        type="button"
                        onClick={requestClear}
                        disabled={!hasDraft}
                        className="pressable w-full h-12 rounded-full font-body font-semibold text-on-surface bg-on-surface/5 disabled:opacity-40"
                    >
                        Clear Draft
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="pressable w-full h-12 rounded-full font-body font-semibold text-on-primary bg-primary disabled:opacity-60 flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                        {loading && <Spinner/>}
                        {loading ? 'Publishing…' : 'Publish Recipe'}
                    </button>
                </div>
            </footer>

            {/* ── Desktop layout ── */}
            <div className="hidden md:block pt-12 pb-24 px-8 max-w-5xl mx-auto">
                {/* Page Header */}
                <header className="mb-12 text-center rise-in">
                    <span className="inline-block text-sm uppercase tracking-[0.2em] font-label font-semibold text-secondary mb-3">
                        New Creation
                    </span>
                    <h1 className="font-headline text-4xl md:text-5xl font-bold text-on-surface">
                        Draft Your Masterpiece
                    </h1>
                    <p className="text-on-surface-variant mt-4 max-w-xl mx-auto font-body">
                        Document your culinary secrets with elegance. Every detail counts in the art of storytelling through food.
                    </p>
                </header>

                <div className="space-y-12">
                    {/* Import from URL */}
                    <section className="bg-surface-container-low rounded-2xl p-6">
                        <h3 className="font-label text-xs uppercase tracking-[0.15em] font-semibold text-primary mb-4 flex items-center gap-2">
                            <span className="material-symbols-outlined text-base">link</span>
                            Import from URL
                            <button
                                type="button"
                                onClick={() => { setShowJsonImport(v => !v); setJsonStatus(null); }}
                                className="ml-auto -my-1 px-2 py-1 rounded-md text-[11px] font-mono text-on-surface-variant hover:text-primary hover:bg-primary/10 pressable"
                                title="Paste JSON"
                                aria-label="Paste recipe JSON"
                                aria-expanded={showJsonImport}
                            >{'{}'}</button>
                        </h3>
                        <div className="flex gap-3">
                            <input
                                type="url"
                                value={importUrl}
                                onChange={e => setImportUrl(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleImport())}
                                placeholder="Paste a recipe URL from any website…"
                                aria-label="Recipe URL"
                                className="flex-1 min-w-0 bg-background rounded-xl transition-shadow px-5 py-3 font-body text-sm outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline"
                            />
                            <button
                                type="button"
                                onClick={handleImport}
                                disabled={importLoading || !importUrl.trim()}
                                className="pressable lift px-6 py-3 rounded-xl bg-primary text-on-primary font-label text-sm font-bold disabled:opacity-40 flex items-center gap-2"
                            >
                                {importLoading
                                    ? <><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span> Importing…</>
                                    : <><span className="material-symbols-outlined text-sm">download</span> Import</>
                                }
                            </button>
                        </div>
                        <Presence show={!!importStatus}>
                            <p className={`pt-3 text-sm font-label flex items-center gap-1.5 ${importStatus?.type === 'success' ? 'text-primary' : 'text-error'}`}>
                                <span className="material-symbols-outlined text-base">{importStatus?.type === 'success' ? 'check_circle' : 'error'}</span>
                                {importStatus?.message}
                            </p>
                        </Presence>
                        <Presence show={showJsonImport}>
                            <div className="pt-4 px-0.5 pb-0.5 space-y-3">
                                <textarea
                                    rows={8}
                                    value={jsonText}
                                    onChange={e => setJsonText(e.target.value)}
                                    placeholder={'{\n  "name": "...",\n  "ingredients": [...]\n}'}
                                    className="w-full bg-background rounded-xl px-5 py-4 font-mono text-xs outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline resize-none"
                                />
                                <div className="flex items-center gap-4">
                                    <button
                                        type="button"
                                        onClick={handleJsonImport}
                                        disabled={!jsonText.trim()}
                                        className="px-5 py-2 rounded-xl bg-primary text-on-primary font-mono text-xs font-bold disabled:opacity-40 pressable"
                                    >apply</button>
                                    {jsonStatus && (
                                        <span className={`text-xs font-mono ${jsonStatus.type === 'success' ? 'text-primary' : 'text-error'}`}>
                                            {jsonStatus.message}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </Presence>
                    </section>

                    {/* Hero Image Upload */}
                    <section className="relative group">
                        <label htmlFor="imageUpload" className="cursor-pointer block">
                            <div className="w-full h-80 rounded-xl bg-surface-container-low flex flex-col items-center justify-center border-2 border-dashed border-outline-variant/30 overflow-hidden group-hover:border-primary/50 transition-colors relative">
                                {selectedImage && <RecipeImage src={selectedImage} alt="Recipe preview" fill sizes="(max-width: 767px) 100vw, 600px" iconClass="text-5xl" className="object-cover"/>}
                                <div className={`z-10 text-center p-6 bg-surface-container-lowest/90 backdrop-blur rounded-xl shadow-sm ${selectedImage ? 'opacity-0 group-hover:opacity-100 transition-opacity' : ''}`}>
                                    <span className="material-symbols-outlined text-4xl text-primary mb-2 block">add_a_photo</span>
                                    <p className="font-headline text-lg font-semibold text-on-surface">
                                        {selectedImage ? 'Change Hero Image' : 'Upload Hero Image'}
                                    </p>
                                    <p className="font-label text-sm text-on-surface-variant">
                                        High resolution horizontal format recommended
                                    </p>
                                </div>
                            </div>
                        </label>
                        <input id="imageUpload" type="file" accept="image/*" onChange={handleImageChange} className="sr-only"/>
                    </section>

                    {/* Basic Info Bento */}
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-4 lg:gap-6">
                        <div className="md:col-span-6 field bg-surface-container-low p-5 sm:p-8 rounded-2xl">
                            <label className="block text-xs uppercase tracking-widest font-label font-bold text-on-surface-variant mb-4">Recipe Title</label>
                            <input
                                type="text"
                                required
                                aria-label="Recipe title"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="e.g., Heirloom Tomato & Burrata Salad"
                                className="w-full bg-transparent border-0 border-b border-outline-variant focus:border-primary focus:ring-0 text-xl sm:text-3xl font-headline font-bold text-on-surface placeholder:text-outline transition-colors pb-2 outline-none"
                            />
                        </div>
                        {[
                            {label: 'Prep Time', value: prepTime, onChange: (v: string) => setPrepTime(v === '' ? '' : parseInt(v)), unit: 'mins'},
                            {label: 'Cook Time', value: cookTime, onChange: (v: string) => setCookTime(v === '' ? '' : parseInt(v)), unit: 'mins'},
                            {label: 'Servings', value: servings, onChange: (v: string) => setServings(v === '' ? '' : parseInt(v)), unit: 'people'},
                        ].map(field => (
                            <div key={field.label} className="md:col-span-2 field bg-surface-container-low p-5 sm:p-8 rounded-2xl flex flex-col justify-between">
                                <label className="block text-xs uppercase tracking-widest font-label font-bold text-on-surface-variant mb-4">{field.label}</label>
                                <div className="flex items-end gap-2">
                                    <input
                                        type="number"
                                        inputMode="numeric"
                                        min={0}
                                        aria-label={field.label}
                                        value={field.value}
                                        onChange={e => field.onChange(e.target.value)}
                                        className="w-20 bg-transparent border-0 border-b border-outline-variant focus:border-primary focus:ring-0 text-2xl font-headline font-bold text-on-surface transition-colors outline-none"
                                    />
                                    <span className="text-on-surface-variant font-label font-medium mb-1">{field.unit}</span>
                                </div>
                            </div>
                        ))}
                        <div className="md:col-span-3 bg-surface-container-low p-5 sm:p-8 rounded-2xl flex flex-col justify-between">
                            <label className="block text-xs uppercase tracking-widest font-label font-bold text-on-surface-variant mb-4">Meal Type<span className="text-error" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></label>
                            <div className="flex flex-wrap gap-2">
                                {MEAL_TYPE_OPTIONS.map(option => (
                                    <button key={option} type="button" onClick={() => toggleChip(option, mealType, setMealType)}
                                        aria-pressed={mealType.includes(option)}
                                        className={`pressable px-4 py-2 rounded-full text-xs font-semibold font-label ${mealType.includes(option) ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant hover:bg-surface-container-high'}`}>
                                        {option}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="md:col-span-3 bg-surface-container-low p-5 sm:p-8 rounded-2xl flex flex-col justify-between">
                            <label className="block text-xs uppercase tracking-widest font-label font-bold text-on-surface-variant mb-4">Age Group</label>
                            <div className="flex flex-wrap gap-2">
                                {AGE_GROUP_OPTIONS.map(option => (
                                    <button key={option} type="button" onClick={() => toggleChip(option, ageGroup, setAgeGroup)}
                                        aria-pressed={ageGroup.includes(option)}
                                        className={`pressable px-4 py-2 rounded-full text-xs font-semibold font-label ${ageGroup.includes(option) ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-highest text-on-surface-variant hover:bg-surface-container-high'}`}>
                                        {option}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="md:col-span-6 field bg-surface-container-low p-5 sm:p-8 rounded-2xl">
                            <label className="block text-xs uppercase tracking-widest font-label font-bold text-on-surface-variant mb-6">Nutrition (optional)</label>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                                {[
                                    {label: 'Calories', unit: 'kcal', value: calories, onChange: setCalories},
                                    {label: 'Protein', unit: 'g', value: protein, onChange: setProtein},
                                    {label: 'Carbs', unit: 'g', value: carbohydrates, onChange: setCarbohydrates},
                                    {label: 'Fats', unit: 'g', value: fats, onChange: setFats},
                                    {label: 'Fiber', unit: 'g', value: fiber, onChange: setFiber},
                                ].map(field => (
                                    <div key={field.label}>
                                        <p className="text-[11px] uppercase tracking-wider font-label font-semibold text-on-surface-variant mb-2">{field.label}</p>
                                        <div className="flex items-end gap-1">
                                            <input type="number" inputMode="decimal" min={0} step="any" aria-label={field.label} value={field.value} onChange={e => field.onChange(e.target.value)}
                                                className="w-16 bg-transparent border-0 border-b border-outline-variant focus:border-primary focus:ring-0 text-xl font-headline font-bold text-on-surface transition-colors outline-none"/>
                                            <span className="text-xs text-on-surface-variant font-label mb-1">{field.unit}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {nutritionCheck}
                        </div>
                    </div>

                    {/* Ingredients */}
                    <section className="bg-surface-container-low p-5 sm:p-8 rounded-2xl">
                        <div className="mb-8">
                            <h2 className="font-headline text-2xl font-bold text-on-surface">Ingredients</h2>
                            <p className="text-sm text-on-surface-variant font-label">The building blocks of flavor</p>
                        </div>
                        <div className="space-y-4">
                            {ingredientRows.map((row, index) => (
                                <div key={index} data-row className="rise-in grid grid-cols-12 gap-2 sm:gap-4 items-center">
                                    <div className="col-span-3">
                                        <input type="text" value={row.qty} onChange={e => updateIngredientRow(index, 'qty', e.target.value)} placeholder="Qty (e.g. 200g)" aria-label={`Quantity for ingredient ${index + 1}`}
                                            className="w-full bg-background border-0 rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary/20 transition-colors outline-none"/>
                                    </div>
                                    <div className="col-span-8">
                                        <input type="text" value={row.name} onChange={e => updateIngredientRow(index, 'name', e.target.value)} placeholder="Ingredient name" aria-label={`Ingredient ${index + 1}`}
                                            className="w-full bg-background border-0 rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary/20 transition-colors outline-none"/>
                                    </div>
                                    <div className="col-span-1 text-right">
                                        <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeIngredientRow(index))} aria-label={`Remove ingredient ${index + 1}`} className="pressable text-on-surface-variant/70 hover:text-error hover:bg-error/10 rounded-full w-9 h-9 flex items-center justify-center flex-shrink-0 ml-auto"><span className="material-symbols-outlined" aria-hidden="true">delete</span></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button type="button" onClick={addIngredientRow} className="mt-6 flex items-center gap-2 text-primary font-semibold text-sm px-4 py-2 -ml-4 rounded-full hover:bg-primary/10 pressable">
                            <span className="material-symbols-outlined text-lg">add_circle</span>
                            Add Ingredient
                        </button>
                    </section>

                    {/* Instructions */}
                    <section className="space-y-6">
                        <div>
                            <h2 className="font-headline text-2xl font-bold text-on-surface">Instructions</h2>
                            <p className="text-sm text-on-surface-variant font-label">Guide them through the process</p>
                        </div>
                        <div className="space-y-6">
                            {steps.map((step, index) => (
                                <div key={index} data-row className="rise-in flex gap-6 group">
                                    <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-headline font-bold bg-primary-fixed text-on-primary-fixed`}>
                                        {index + 1}
                                    </div>
                                    <div className="field flex-grow bg-surface-container-low p-6 pr-12 rounded-xl relative">
                                        <textarea rows={3} value={step} onChange={e => updateStep(index, e.target.value)} aria-label={`Step ${index + 1}`}
                                            placeholder={index === 0 ? "Describe the first step of your culinary journey..." : "What happens next?"}
                                            className="w-full bg-transparent border-0 p-0 focus:ring-0 text-on-surface placeholder:text-outline resize-none outline-none"/>
                                        {steps.length > 1 && (
                                            <button type="button" onClick={e => collapseRow(e.currentTarget, () => removeStep(index))} aria-label={`Remove step ${index + 1}`} className="absolute top-3 right-3 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-8 h-8 rounded-full flex items-center justify-center hover:bg-error/10 pressable text-on-surface-variant hover:text-error">
                                                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button type="button" onClick={addStep} className="mt-6 flex items-center gap-2 text-primary font-semibold text-sm px-4 py-2 -ml-4 rounded-full hover:bg-primary/10 pressable">
                            <span className="material-symbols-outlined text-lg">add_task</span>
                            Add Step
                        </button>
                    </section>

                    {/* Sticky Action Bar */}
                    <div className="sticky bottom-8 z-20 flex justify-center pt-8 pointer-events-none">
                        <div className="pointer-events-auto material-chrome p-1.5 rounded-full shadow-[0_12px_40px_rgba(24,29,20,0.16)] ring-1 ring-on-surface/5 flex items-center gap-1">
                            <button type="button" onClick={requestClear} disabled={!hasDraft} className="pressable px-6 h-11 rounded-full text-on-surface font-body font-semibold text-[15px] hover:bg-on-surface/5 disabled:opacity-40">
                                Clear Draft
                            </button>
                            <button type="submit" disabled={loading}
                                className="pressable lift bg-primary px-8 h-11 rounded-full text-on-primary font-body font-semibold text-[15px] flex items-center gap-2 disabled:opacity-60">
                                {loading && <Spinner/>}
                                {loading ? 'Publishing…' : 'Publish Recipe'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </form>
    );
}
