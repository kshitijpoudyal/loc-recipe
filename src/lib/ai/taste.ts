import {DailySchedule, Recipe} from "@/app/data/DataInterface";
import {MEAL_TYPES, WEEK_DAYS} from "@/app/data/ConstData";
import {normalizeMealTypes} from "@/app/utils/mealTypeUtils";
import {LibraryItem} from "./types";

// What the app has noticed about someone's cooking. It is counted from their own
// recipes and planner on the device: nothing is guessed and no AI is involved.

export interface TastePrefs {
    /** Ingredients or dishes AI must never suggest. */
    never: string[];
    /** Ids of facts the person removed. */
    dismissed: string[];
    /** Off: suggestions ignore the person's recipes and plan. */
    learning: boolean;
}

export const DEFAULT_TASTE: TastePrefs = {never: [], dismissed: [], learning: true};

export interface TasteFact {
    id: string;
    text: string;
    source: string;
}

export function readTaste(v: unknown): TastePrefs {
    const t = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
    const strings = (list: unknown) => Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
    return {never: strings(t.never), dismissed: strings(t.dismissed), learning: t.learning !== false};
}

export const totalMinutes = (r: Recipe): number => (r.prepTime ?? 0) + (r.cookTime ?? 0);

// In nearly every dish, so they say nothing about taste
const STAPLES = /\b(salt|water|oil|pepper|peppercorns?|sugar|butter|garlic|onions?|flour|stock|broth|ginger|baking (powder|soda)|cornstarch|cornflour)\b/;

/** "Boneless chicken breast, cut into pieces" -> "boneless chicken breast" */
export const ingredientHead = (name: string): string =>
    name.toLowerCase().split(/[,(]/)[0].replace(/\s+/g, " ").trim();

const MAINS = [
    "chicken", "beef", "lamb", "pork", "turkey", "mutton", "goat", "salmon", "tuna", "fish", "shrimp", "prawn", "egg", "tofu",
    "paneer", "lentil", "chickpea", "bean", "mushroom", "potato", "spinach", "broccoli", "cauliflower", "tomato", "pasta",
    "spaghetti", "noodle", "rice", "quinoa", "yogurt", "cheese", "coconut",
];

/** The recognisable foods in a recipe, each once. */
export function mainFoods(recipe: Recipe): string[] {
    const found = new Set<string>();
    for (const {name} of recipe.ingredients ?? []) {
        const head = ingredientHead(name ?? "");
        if (STAPLES.test(head)) continue;
        const main = MAINS.find(m => new RegExp(`\\b${m}(e?s)?\\b`).test(head));
        if (main) found.add(main);
    }
    return [...found];
}

const PLURAL = new Set(["egg", "lentil", "chickpea", "bean", "mushroom", "potato", "tomato", "noodle", "prawn"]);
const foodName = (food: string) => PLURAL.has(food) ? `${food}${/o$/.test(food) ? "es" : "s"}` : food;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Facts worth using for suggestions, strongest first. Few recipes give few facts, rather than weak ones. */
export function tasteFacts(uid: string, recipes: Recipe[], schedules: DailySchedule[]): TasteFact[] {
    const byId = new Map(recipes.map(r => [r.recipeId, r]));
    const slots = schedules.flatMap(s => MEAL_TYPES.flatMap(meal =>
        [...new Set(s[meal] ?? [])].flatMap(id => {
            const recipe = byId.get(id);
            return recipe ? [{day: s.weekday ?? s.scheduleId ?? "", meal, recipe}] : [];
        })));
    const cooked = new Map<string, Recipe>();
    for (const r of recipes) if (r.createdBy === uid && r.recipeId) cooked.set(r.recipeId, r);
    for (const {recipe} of slots) cooked.set(recipe.recipeId!, recipe);

    const facts: TasteFact[] = [];
    const count = (n: number) => `${n} of your recipes and planned meals`;

    const foods = new Map<string, number>();
    for (const r of cooked.values()) for (const f of mainFoods(r)) foods.set(f, (foods.get(f) ?? 0) + 1);
    [...foods].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3)
        .forEach(([food, n]) => facts.push({id: `food:${food}`, text: `${capital(foodName(food))} often`, source: `In ${count(n)}`}));

    const planned = new Map<string, number>();
    for (const {recipe} of slots) planned.set(recipe.recipeId!, (planned.get(recipe.recipeId!) ?? 0) + 1);
    [...planned].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2)
        .forEach(([id, n]) => facts.push({id: `repeat:${id}`, text: `${byId.get(id)!.name} is a regular`, source: `Planned ${n} times this week`}));

    const weekend = new Set(["saturday", "sunday"]);
    const dinners = (isWeekend: boolean) => slots
        .filter(s => s.meal === "dinner" && weekend.has(s.day) === isWeekend && totalMinutes(s.recipe) > 0)
        .map(s => totalMinutes(s.recipe));
    const weeknights = dinners(false);
    if (weeknights.length >= 3) {
        const longest = Math.ceil(Math.max(...weeknights) / 5) * 5;
        if (longest <= 60) facts.push({id: "time:weeknight", text: `${longest} minutes or less on weeknights`, source: "From your planned dinners"});
    }
    const weekends = dinners(true);
    if (weekends.length && weeknights.length >= 2) {
        const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
        if (average(weekends) >= average(weeknights) + 15) {
            facts.push({id: "time:weekend", text: "Longer cooking at the weekend", source: "From your planned dinners"});
        }
    }
    return facts;
}

/** The facts still in use after the person's own corrections. */
export const activeFacts = (facts: TasteFact[], prefs: TastePrefs): TasteFact[] =>
    prefs.learning ? facts.filter(f => !prefs.dismissed.includes(f.id)) : [];

/** Does a recipe contain something on the never list? Used to keep saved recipes out of suggestions. */
export function hitsNever(recipe: Recipe, never: string[]): boolean {
    const words = [recipe.name, ...(recipe.ingredients ?? []).map(i => i.name)].join(" | ").toLowerCase();
    return never.some(n => {
        const word = n.trim().toLowerCase().replace(/(es|s)$/, "");
        return !!word && words.includes(word);
    });
}

/** Up to 60 saved recipes for AI to choose from: best matches first, then the person's own. */
export function pickLibrary(
    recipes: Recipe[],
    {uid, never = [], have = [], dinnerOnly = false}: {uid: string; never?: string[]; have?: string[]; dinnerOnly?: boolean},
): LibraryItem[] {
    const wanted = have.map(h => h.toLowerCase().replace(/(es|s)$/, "")).filter(Boolean);
    const score = (r: Recipe) => {
        const heads = (r.ingredients ?? []).map(i => ingredientHead(i.name ?? "")).join(" | ");
        return wanted.filter(w => heads.includes(w)).length * 10 + (r.createdBy === uid ? 5 : 0);
    };
    return recipes
        .filter(r => r.recipeId && r.name && !hitsNever(r, never))
        .filter(r => !dinnerOnly || normalizeMealTypes(r.mealType).includes("dinner"))
        .map(r => ({r, s: score(r)}))
        .sort((a, b) => b.s - a.s)
        .slice(0, 60)
        .map(({r}) => ({
            id: r.recipeId!,
            name: r.name,
            minutes: totalMinutes(r) || undefined,
            ingredients: (r.ingredients ?? []).map(i => ingredientHead(i.name ?? "")).filter(Boolean).slice(0, 15),
        }));
}

/* ── Gaps in the week ── */

/** Days with no dinner, in week order. Dishes that were deleted since don't count as planned. */
export function emptyDinnerDays(recipes: Recipe[], schedules: DailySchedule[]): string[] {
    const ids = new Set(recipes.map(r => r.recipeId));
    const filled = new Set(schedules
        .filter(s => (s.dinner ?? []).some(id => ids.has(id)))
        .map(s => s.weekday ?? s.scheduleId));
    return WEEK_DAYS.map(d => d.value).filter(d => !filled.has(d));
}

export const dayName = (value: string): string => WEEK_DAYS.find(d => d.value === value)?.name ?? value;

/** ["friday","saturday","sunday"] -> "Friday to Sunday"; ["monday","friday"] -> "Monday and Friday" */
export function dayPhrase(days: string[]): string {
    const names = days.map(dayName);
    const at = days.map(d => WEEK_DAYS.findIndex(w => w.value === d));
    if (days.length > 2 && at.every((n, i) => i === 0 || n === at[i - 1] + 1)) return `${names[0]} to ${names[names.length - 1]}`;
    if (names.length < 2) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
