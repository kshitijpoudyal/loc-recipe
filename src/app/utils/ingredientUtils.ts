import {Ingredients} from "@/app/data/DataInterface";

const VULGAR_FRACTIONS: Record<string, number> = {
    "⅛": 1 / 8, "¼": 1 / 4, "⅓": 1 / 3, "⅜": 3 / 8, "½": 1 / 2,
    "⅝": 5 / 8, "⅔": 2 / 3, "¾": 3 / 4, "⅞": 7 / 8,
};
const VULGAR_CHARS = Object.keys(VULGAR_FRACTIONS).join("");

// A number must end at a space, the end of the text, or a letter ("200g").
const END = "(?=\\s|$|[a-zA-Z])";
const MIXED = new RegExp(`^(\\d+)\\s+(\\d+)/(\\d+)${END}`);              // 1 1/2
const SIMPLE_FRACTION = new RegExp(`^(\\d+)/(\\d+)${END}`);              // 1/2
const WITH_VULGAR = new RegExp(`^(\\d+)?\\s*([${VULGAR_CHARS}])${END}`); // ½, 1½, 1 ½
const DECIMAL = new RegExp(`^(\\d+(?:\\.\\d+)?)${END}`);                 // 2, 1.5

function parseLeadingQuantity(text: string): {value: number; rest: string} | null {
    let m = text.match(MIXED);
    if (m && Number(m[3]) > 0) {
        return {value: Number(m[1]) + Number(m[2]) / Number(m[3]), rest: text.slice(m[0].length)};
    }
    m = text.match(SIMPLE_FRACTION);
    if (m && Number(m[2]) > 0) {
        return {value: Number(m[1]) / Number(m[2]), rest: text.slice(m[0].length)};
    }
    m = text.match(WITH_VULGAR);
    if (m) {
        return {value: Number(m[1] ?? 0) + VULGAR_FRACTIONS[m[2]], rest: text.slice(m[0].length)};
    }
    m = text.match(DECIMAL);
    if (m) return {value: Number(m[1]), rest: text.slice(m[0].length)};
    return null;
}

/**
 * Turn the free-text amount from the form ("1.5 cups", "1 1/2 cups", "½ tsp",
 * "200g", "a pinch") into the stored {quantity, unit} shape. A leading number
 * or fraction becomes `quantity`; the rest is the unit. Text with no leading
 * amount ("a pinch", "to taste", "2-3") is kept whole in `unit` with quantity 0.
 */
export function splitAmount(amount: string): {quantity: number; unit: string} {
    const text = amount.trim();
    const parsed = parseLeadingQuantity(text);
    if (parsed && parsed.value > 0) {
        return {quantity: roundQuantity(parsed.value), unit: parsed.rest.trim()};
    }
    return {quantity: 0, unit: text};
}

// Keep thirds etc. stable in storage without long float tails.
function roundQuantity(value: number): number {
    return Math.round(value * 10000) / 10000;
}

/** 1.5 -> "1½", 0.25 -> "¼", 2 -> "2", 0.4 -> "0.4". */
export function formatQuantity(quantity: number): string {
    if (!(quantity > 0)) return "";
    const whole = Math.floor(quantity);
    const fraction = quantity - whole;
    if (fraction < 0.01) return String(whole);
    if (fraction > 0.99) return String(whole + 1);
    const match = Object.entries(VULGAR_FRACTIONS).find(([, v]) => Math.abs(v - fraction) < 0.01);
    if (match) return `${whole > 0 ? whole : ""}${match[0]}`;
    return String(Math.round(quantity * 100) / 100);
}

/** Inverse of splitAmount, for pre-filling the edit form. */
export function joinAmount(ingredient: Pick<Ingredients, "quantity" | "unit">): string {
    return [formatQuantity(ingredient.quantity), ingredient.unit ?? ""].filter(Boolean).join(" ");
}

/** "1½ cups flour", "salt, to taste": how an ingredient line reads. */
export function formatIngredient(ingredient: Ingredients): string {
    return [joinAmount(ingredient), ingredient.name].filter(Boolean).join(" ");
}

export function rowsToIngredients(rows: {qty: string; name: string}[]): Ingredients[] {
    return rows
        .filter(r => r.name.trim())
        .map(r => ({name: r.name.trim(), ...splitAmount(r.qty)}));
}
