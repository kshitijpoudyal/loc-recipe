import {Ingredients} from "@/app/data/DataInterface";
import {splitAmount} from "@/app/utils/ingredientUtils";
import {Alias} from "./aliases";
import {singular, TRAILING_MEASURE} from "./match";
import {Food} from "./types";

const MASS: Record<string, number> = {
    g: 1, gm: 1, gram: 1, kg: 1000, kilogram: 1000, mg: 0.001, oz: 28.35, ounce: 28.35, lb: 453.6, pound: 453.6,
};
const VOLUME_ML: Record<string, number> = {
    ml: 1, milliliter: 1, millilitre: 1, cl: 10, dl: 100, l: 1000, liter: 1000, litre: 1000,
    tsp: 4.93, teaspoon: 4.93, tbsp: 14.79, tablespoon: 14.79, tb: 14.79, "tea s": 4.93, "table s": 14.79, cup: 236.6, "fl oz": 29.57, "fluid ounce": 29.57, pint: 473, quart: 946,
};
// A few grams at most: the exact weight can't matter
const TRACE: Record<string, number> = {pinch: 0.4, dash: 0.6, drop: 0.05, sprig: 1, "to taste": 0};
// Portions that are less than one whole item
const PARTS = /\b(cup|slice|strip|wedge|ring|tbsp|tsp|oz|serving|package|sections?|skin)\b/;
const COUNT_UNITS = new Set(["", "piece", "whole", "count", "pc", "no", "nos"]);
const SIZES = ["extra large", "small", "medium", "large"];

export interface Amount {quantity: number; unit: string}

/**
 * Older recipes keep the whole amount as text in `unit` ("2-3 cloves"), or even
 * in the name ("200g pecorino", "2 bread slices"), with quantity 0.
 */
export function readAmount({quantity, unit, name = ""}: Pick<Ingredients, "quantity" | "unit"> & {name?: string}): Amount {
    if (!(Number(quantity) > 0) && !unit?.trim()) unit = name.match(/^\s*[\d¼½¾⅓⅔⅛][\d¼½¾⅓⅔⅛./ -]*(?:(?:g|kg|oz|lb|ml)\b)?/)?.[0] ?? "";
    const amount = readUnit(quantity, unit);
    const trailing = name.toLowerCase().split(/[,(]/)[0].trim().match(TRAILING_MEASURE);
    return trailing && COUNT_UNITS.has(amount.unit) ? {...amount, unit: singular(trailing[0].trim())} : amount;
}

function readUnit(quantity: number, unit: string): Amount {
    let amount = {quantity: Number(quantity) || 0, unit: (unit ?? "").trim().toLowerCase()};
    if (amount.quantity === 0 && amount.unit) {
        const range = amount.unit.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(.*)$/);
        if (range) amount = {quantity: (Number(range[1]) + Number(range[2])) / 2, unit: range[3]};
        else {
            const text = amount.unit.replace(/^(a|an|one)\s+/, "1 ").replace(/^half\s+(a\s+)?/, "1/2 ");
            amount = splitAmount(text);
        }
    }
    return {...amount, unit: normalUnit(amount.unit)};
}

function normalUnit(unit: string): string {
    const text = unit.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\./g, "").replace(/\bof\b/g, " ").trim().replace(/\s+/g, " ");
    return text.split(" ").map(singular).join(" ");
}

const MEASURES = new Set([
    ...Object.keys(MASS), ...Object.keys(VOLUME_ML), ...Object.keys(TRACE), ...SIZES, ...COUNT_UNITS,
    "clove", "slice", "stalk", "leaf", "head", "inch", "cm", "packet", "can", "tin", "bunch", "handful", "stick", "strip", "ear", "bulb", "fillet",
]);

/** The amount and the full name. "3 egg" + "yolks" was split in the wrong place, so its unit goes back to the name. */
export function normalizeIngredient(ingredient: Ingredients): {name: string; amount: Amount} {
    const amount = readAmount(ingredient);
    if (MEASURES.has(amount.unit)) return {name: ingredient.name, amount};
    return {name: `${amount.unit} ${ingredient.name}`, amount: {...amount, unit: ""}};
}

/** Grams of the ingredient, or null when the amount can't be turned into a weight. */
export function toGrams(name: string, amount: Amount, food: Food, alias?: Alias): number | null {
    const {quantity, unit} = amount;
    // "macaroni (about 100 g)": the cook's own weight for the whole line beats any table
    const noted = name.match(/\((?:about|approx\.?|around|~)?\s*(\d+(?:\.\d+)?)\s*(g|kg|oz|lb)\b[^)]*\)/i);
    if (noted) return Number(noted[1]) * MASS[noted[2].toLowerCase()];
    if (!(quantity > 0)) return null;
    if (MASS[unit]) return quantity * MASS[unit];
    if (TRACE[unit] !== undefined) return quantity * TRACE[unit];

    const own = alias?.grams ?? {};
    if (own[unit] !== undefined && unit) return quantity * own[unit];

    if (VOLUME_ML[unit]) {
        const density = densityOf(food, own);
        return density === null ? null : quantity * VOLUME_ML[unit] * density;
    }
    return countGrams(name, quantity, unit, food, own);
}

/** g per ml, from whichever household measure is known. */
function densityOf(food: Food, own: Record<string, number>): number | null {
    for (const unit of ["cup", "tbsp", "tsp"]) {
        if (own[unit] !== undefined) return own[unit] / VOLUME_ML[unit];
    }
    // "cup, whole" and "cup, melted" are last resorts: recipes usually measure chopped or grated
    for (const usual of [true, false]) {
        for (const unit of ["cup", "tbsp", "tsp", "fl oz"]) {
            const portion = food.portions.find(([label]) => new RegExp(`^${unit}\\b`).test(label) && /whole|melted/.test(label) !== usual);
            if (portion) return portion[1] / VOLUME_ML[unit];
        }
    }
    return null;
}

function countGrams(name: string, quantity: number, unit: string, food: Food, own: Record<string, number>): number | null {
    const text = `${unit} ${name}`.toLowerCase();
    const size = SIZES.find(s => new RegExp(`\\b${s}\\b`).test(text));
    const measure = SIZES.includes(unit) || COUNT_UNITS.has(unit) ? "" : unit;
    if (measure) {
        const portion = food.portions.find(([label]) => label.split(/[\s,(]+/).map(singular).includes(measure));
        return portion ? quantity * portion[1] : null;
    }
    if (size && own[size] !== undefined) return quantity * own[size];
    const each = food.portions.filter(([label]) => !PARTS.test(label));
    const sized = each.find(([label]) => new RegExp(`\\b${size ?? "medium"}\\b`).test(label));
    if (sized && (size || own[""] === undefined)) return quantity * sized[1];
    if (own[""] !== undefined) return quantity * own[""];
    const whole = each.find(([label]) => /^(whole|fruit|each|item|piece)\b/.test(label));
    return whole ? quantity * whole[1] : null;
}
