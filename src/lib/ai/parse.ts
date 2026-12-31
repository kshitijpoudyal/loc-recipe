import {Recipe} from '@/app/data/DataInterface';
import {WEEK_DAYS} from '@/app/data/ConstData';
import {splitAmount} from '@/app/utils/ingredientUtils';
import {normalizeMealTypes} from '@/app/utils/mealTypeUtils';
import {AiTasks, ChatTurn, DinnerIdea, DishIdea, DraftRecipe, LibraryItem, MAX_IMAGE_CHARS, MAX_MESSAGE_CHARS, RecipeChange} from './types';

// Everything that crosses the AI route is checked here: what the browser sends
// before it is paid for, and what the model writes before the app uses it.

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const text = (v: unknown, max: number): string =>
    typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

const number = (v: unknown, max: number): number => {
    const n = typeof v === 'number' ? v : NaN;
    return Number.isFinite(n) ? Math.round(Math.min(Math.max(n, 0), max)) : 0;
};

/** A clean list of short texts, without blanks or repeats. */
export function textList(v: unknown, maxItems: number, maxChars = 60): string[] {
    if (!Array.isArray(v)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of v) {
        const t = text(item, maxChars);
        if (!t || seen.has(t.toLowerCase())) continue;
        seen.add(t.toLowerCase());
        out.push(t);
        if (out.length === maxItems) break;
    }
    return out;
}

/* ── What the model writes ── */

// Amounts without a number read better after the name, as in the library: "salt, to taste"
const toIngredient = (name: string, amount: string) => {
    const split = splitAmount(amount);
    return split.quantity === 0 && split.unit && !/^\d/.test(split.unit)
        ? {name: `${name}, ${split.unit}`, quantity: 0, unit: ''}
        : {name, ...split};
};

/** Turn the model's recipe into the app's shape, or null when it isn't a usable recipe. */
export function toDraftRecipe(v: unknown): DraftRecipe | null {
    if (!isObject(v)) return null;
    const name = text(v.name, 120);
    const ingredients = (Array.isArray(v.ingredients) ? v.ingredients : [])
        .filter(isObject)
        .filter(i => text(i.name, 120))
        .map(i => toIngredient(text(i.name, 120), text(i.amount, 40)))
        .slice(0, 60);
    const steps = (Array.isArray(v.steps) ? v.steps : []).map(s => text(s, 1000)).filter(Boolean).slice(0, 40);
    if (!name || !ingredients.length || !steps.length) return null;

    const mealType = normalizeMealTypes(v.mealType);
    const n = isObject(v.nutrition) ? v.nutrition : {};
    return {
        name,
        prepTime: number(v.prepTime, 1440),
        cookTime: number(v.cookTime, 1440),
        servings: Math.max(1, number(v.servings, 100)),
        // A recipe without a slot can't be planned, so one always has at least one.
        mealType: mealType.length ? mealType : ['dinner'],
        ingredients,
        steps,
        nutrition: {
            calories: number(n.calories, 5000),
            protein: number(n.protein, 500),
            carbohydrates: number(n.carbohydrates, 1000),
            fats: number(n.fats, 500),
            fiber: number(n.fiber, 200),
            sugar: number(n.sugar, 500),
        },
        aiGenerated: true,
    };
}

export function toChat(v: unknown): AiTasks['chat']['output'] | null {
    if (!isObject(v)) return null;
    const reply = text(v.reply, 1500);
    const recipe = toDraftRecipe(v.recipe);
    if (!reply && !recipe) return null;
    return {reply: reply || 'Here’s an idea.', recipe};
}

export function toIngredients(v: unknown): AiTasks['fridge-scan']['output'] | null {
    return isObject(v) ? {ingredients: textList(v.ingredients, 40, 40)} : null;
}

/** `ref` is the number the prompt gave a library recipe. Anything else is a new dish. */
const fromLibrary = (ref: unknown, library: LibraryItem[]): LibraryItem | undefined =>
    typeof ref === 'number' && Number.isInteger(ref) ? library[ref - 1] : undefined;

export function toDishes(v: unknown, library: LibraryItem[]): AiTasks['fridge-dishes']['output'] | null {
    if (!isObject(v) || !Array.isArray(v.dishes)) return null;
    const seen = new Set<string>();
    const dishes = v.dishes.filter(isObject).map((d): DishIdea => {
        const own = fromLibrary(d.ref, library);
        return {
            recipeId: own?.id ?? null,
            name: own?.name ?? text(d.name, 120),
            minutes: own?.minutes || number(d.minutes, 1440),
            have: textList(d.have, 12, 40),
            missing: textList(d.missing, 12, 40),
        };
    }).filter(d => {
        const key = d.name.toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    }).slice(0, 3);
    return dishes.length ? {dishes} : null;
}

export function toRemix(v: unknown): AiTasks['remix']['output'] | null {
    if (!isObject(v)) return null;
    const recipe = toDraftRecipe(v.recipe);
    if (!recipe) return null;
    const changes = (Array.isArray(v.changes) ? v.changes : []).filter(isObject)
        .map((c): RecipeChange => ({before: text(c.before, 200), after: text(c.after, 200), why: text(c.why, 240)}))
        .filter(c => (c.before || c.after) && c.before !== c.after)
        .slice(0, 12);
    return {recipe, changes};
}

export function toDinners(v: unknown, days: string[], library: LibraryItem[]): AiTasks['week']['output'] | null {
    if (!isObject(v) || !Array.isArray(v.dinners)) return null;
    const rows = v.dinners.filter(isObject);
    const dinners = days.flatMap((day): DinnerIdea[] => {
        const row = rows.find(r => r.day === day);
        if (!row) return [];
        const own = fromLibrary(row.ref, library);
        const name = own?.name ?? text(row.name, 120);
        if (!name) return [];
        return [{day, recipeId: own?.id ?? null, name, minutes: own?.minutes || number(row.minutes, 1440), why: text(row.why, 200)}];
    });
    return dinners.length ? {dinners} : null;
}

/* ── What the browser sends ── */

const toLibrary = (v: unknown): LibraryItem[] =>
    (Array.isArray(v) ? v : []).filter(isObject).map(r => ({
        id: typeof r.id === 'string' ? r.id.slice(0, 200) : '',
        name: text(r.name, 120),
        minutes: number(r.minutes, 1440) || undefined,
        ingredients: textList(r.ingredients, 20, 40),
    })).filter(r => r.id && r.name).slice(0, 60);

/** The parts of a stored recipe that matter for cooking, in the form the model writes them. */
export function describeRecipe(recipe: Partial<Recipe>): Json {
    return {
        name: text(recipe.name, 120),
        prepTime: number(recipe.prepTime, 1440),
        cookTime: number(recipe.cookTime, 1440),
        servings: number(recipe.servings, 100),
        mealType: normalizeMealTypes(recipe.mealType),
        ingredients: (Array.isArray(recipe.ingredients) ? recipe.ingredients : []).slice(0, 60).map(i => ({
            amount: text([i?.quantity > 0 ? i.quantity : '', i?.unit ?? ''].join(' '), 40),
            name: text(i?.name, 120),
        })),
        steps: (Array.isArray(recipe.steps) ? recipe.steps : []).slice(0, 40).map(s => text(s, 1000)),
        nutrition: isObject(recipe.nutrition)
            ? Object.fromEntries(['calories', 'protein', 'carbohydrates', 'fats', 'fiber', 'sugar'].map(k => [k, number((recipe.nutrition as Json)[k], 5000)]))
            : {},
    };
}

export type AiRequest = {[T in keyof AiTasks]: {task: T; input: AiTasks[T]['input']}}[keyof AiTasks];

/** Check and trim a request body. Returns a message for the person when it can't be used. */
export function parseRequest(body: unknown): AiRequest | string {
    if (!isObject(body) || !isObject(body.input)) return 'Something was missing from that request.';
    const {input} = body;
    const avoid = textList(input.avoid, 30, 40);

    switch (body.task) {
        case 'chat': {
            const messages = (Array.isArray(input.messages) ? input.messages : []).filter(isObject).flatMap((m): ChatTurn[] => {
                const t = text(m.text, MAX_MESSAGE_CHARS);
                if (m.role === 'user') return t ? [{role: 'user', text: t}] : [];
                if (m.role !== 'assistant') return [];
                const recipe = isObject(m.recipe) ? m.recipe as unknown as DraftRecipe : null;
                return t || recipe ? [{role: 'assistant', text: t, recipe}] : [];
            }).slice(-12);
            // The API wants the conversation to open with the person.
            while (messages.length && messages[0].role !== 'user') messages.shift();
            if (messages[messages.length - 1]?.role !== 'user') return 'Say what you feel like eating first.';
            return {task: 'chat', input: {messages, avoid}};
        }
        case 'fridge-scan': {
            const image = input.image;
            if (typeof image !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return 'That photo couldn’t be read. Try another one.';
            if (image.length > MAX_IMAGE_CHARS) return 'That photo is too large. Try another one.';
            return {task: 'fridge-scan', input: {image}};
        }
        case 'fridge-dishes': {
            const ingredients = textList(input.ingredients, 50, 40);
            if (!ingredients.length) return 'Add at least one ingredient first.';
            return {task: 'fridge-dishes', input: {
                ingredients, basics: input.basics === true, avoid,
                library: toLibrary(input.library), exclude: textList(input.exclude, 40, 120),
            }};
        }
        case 'remix': {
            const recipe = isObject(input.recipe) ? input.recipe as unknown as Recipe : null;
            const changes = textList(input.changes, 10, 40);
            const note = text(input.note, MAX_MESSAGE_CHARS);
            if (!recipe || !text(recipe.name, 120)) return 'That recipe couldn’t be read.';
            if (!changes.length && !note) return 'Choose a change, or write what you’d like.';
            return {task: 'remix', input: {recipe, changes, note, avoid}};
        }
        case 'week': {
            const known = new Set(WEEK_DAYS.map(d => d.value));
            const days = textList(input.days, 7, 10).filter(d => known.has(d));
            if (!days.length) return 'Every dinner is already planned.';
            return {task: 'week', input: {
                days, avoid, library: toLibrary(input.library), planned: textList(input.planned, 21, 120),
                exclude: textList(input.exclude, 40, 120), taste: textList(input.taste, 12, 200),
            }};
        }
        default:
            return 'Something was missing from that request.';
    }
}

