import {Ingredients, Recipe} from "@/app/data/DataInterface";
import {FoodIndex} from "./match";
import {normalizeIngredient, toGrams} from "./grams";
import {NUTRIENT_KEYS, NutrientKey, Nutrients} from "./types";

export interface IngredientLine {
    ingredient: Ingredients;
    status: "counted" | "negligible" | "unknown";
    /** USDA description, when a food was found. */
    food?: string;
    fdcId?: number;
    grams?: number;
    calories?: number;
    /** Matched by searching rather than from the reviewed list. */
    guess?: boolean;
    note?: string;
}

export interface NutrientCheck {
    key: NutrientKey;
    stated: number | null;
    /** Per serving, from USDA values. */
    estimate: number;
    status: "ok" | "high" | "low" | "missing" | "unsure";
}

export interface NutritionReport {
    /** off: a stated number doesn't fit. partial: nothing wrong found, but some ingredients couldn't be counted. */
    verdict: "ok" | "off" | "partial" | "missing" | "unavailable";
    reason?: string;
    servings: number;
    perServing: Nutrients;
    checks: NutrientCheck[];
    lines: IngredientLine[];
}

/** How far a stated value may sit from the estimate: whichever is larger, a share of it or a fixed amount. */
const TOLERANCE: Record<NutrientKey, [share: number, fixed: number]> = {
    calories: [0.25, 40], protein: [0.3, 4], carbohydrates: [0.3, 6], fats: [0.3, 5], fiber: [0.5, 2.5], sugar: [0.4, 6],
};
const CHECKED: NutrientKey[] = ["calories", "protein", "carbohydrates", "fats", "fiber"];

const zero = (): Nutrients => ({calories: 0, protein: 0, carbohydrates: 0, fats: 0, fiber: 0, sugar: 0});

/** How much of an ingredient ends up eaten: [least, best guess, most], as shares of the amount. */
function eaten(name: string): {share: [number, number, number]; note?: string} {
    if (/^[^,(]*\boil\b.*\bfor (deep[- ]?|shallow[- ]?)?(?:frying|cooking)\b/i.test(name)) return {share: [0.05, 0.25, 1], note: "Counted a quarter: most frying oil stays in the pan"};
    if (/\boptional\b/i.test(name)) return {share: [0, 1, 1], note: "Optional"};
    return {share: [1, 1, 1]};
}

export function checkNutrition(recipe: Pick<Recipe, "ingredients" | "servings" | "nutrition">, index: FoodIndex): NutritionReport {
    const servings = Number(recipe.servings) || 0;
    const low = zero(), mid = zero(), high = zero();
    let unknown = 0;

    const lines = (recipe.ingredients ?? []).map((ingredient): IngredientLine => {
        const {name, amount} = normalizeIngredient(ingredient);
        const match = index.match(name);
        if (match.kind === "negligible") return {ingredient, status: "negligible"};
        if (amount.quantity === 0 && /to taste|per taste|to season|to garnish|for garnish/i.test(name)) {
            return {ingredient, status: "negligible"};
        }
        if (match.kind === "none") {
            unknown++;
            return {ingredient, status: "unknown", note: "No USDA food matches this"};
        }
        const {food, alias, guess} = match;
        const base = {ingredient, food: food.description, fdcId: food.fdcId, guess};
        const grams = toGrams(name, amount, food, alias);
        if (grams === null) {
            unknown++;
            return {...base, status: "unknown", note: "Can’t turn this amount into a weight"};
        }
        const {share, note} = eaten(name);
        for (const key of NUTRIENT_KEYS) {
            const amountOf = food.per100g[key] * grams / 100;
            low[key] += amountOf * share[0];
            mid[key] += amountOf * share[1];
            high[key] += amountOf * share[2];
        }
        return {...base, status: "counted", grams: grams * share[1], calories: food.per100g.calories * grams * share[1] / 100, note};
    });

    const counted = lines.filter(l => l.status === "counted").length;
    const perServing = Object.fromEntries(NUTRIENT_KEYS.map(k => [k, servings > 0 ? mid[k] / servings : 0])) as Nutrients;
    const report = {servings, perServing, lines, checks: [] as NutrientCheck[]};
    if (servings <= 0) return {...report, verdict: "unavailable", reason: "Add the number of servings to check the nutrition."};
    if (counted === 0) return {...report, verdict: "unavailable", reason: "None of the ingredients could be matched and weighed."};

    // The forms save blank fields as 0, so 0 calories means nothing was entered
    const noneGiven = !((recipe.nutrition?.calories ?? 0) > 0);
    const checks = CHECKED.map((key): NutrientCheck => {
        const value = recipe.nutrition?.[key] ?? 0;
        const [share, fixed] = TOLERANCE[key];
        const least = low[key] / servings, most = high[key] / servings;
        const estimate = perServing[key];
        if (value <= 0) return {key, stated: null, estimate, status: least > fixed ? "missing" : "ok"};
        let status: NutrientCheck["status"] = "ok";
        if (value < least - Math.max(least * share, fixed)) status = "low";
        // With something uncounted the estimate is only a minimum, so a higher number proves nothing
        else if (value > most + Math.max(most * share, fixed)) status = unknown > 0 ? "unsure" : "high";
        return {key, stated: value, estimate, status};
    });

    const verdict = noneGiven ? "missing"
        : checks.some(c => c.status === "high" || c.status === "low") ? "off"
        : unknown > 0 ? "partial" : "ok";
    return {...report, verdict, checks};
}

/** Rounded the way the forms store it. */
export function toStoredNutrition(n: Nutrients): Pick<Nutrients, "calories" | "protein" | "carbohydrates" | "fats" | "fiber"> {
    const half = (x: number) => Math.round(x * 2) / 2;
    return {
        calories: Math.round(n.calories / 5) * 5, protein: half(n.protein), carbohydrates: half(n.carbohydrates),
        fats: half(n.fats), fiber: half(n.fiber),
    };
}
