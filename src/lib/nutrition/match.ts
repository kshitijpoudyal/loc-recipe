import {ALIASES, Alias, NEGLIGIBLE} from "./aliases";
import {Food, FoodTable} from "./types";

export type Match =
    | {kind: "food"; food: Food; alias?: Alias; /** Found by searching, not from the reviewed list. */ guess: boolean}
    | {kind: "negligible"}
    | {kind: "none"};

/**
 * Words about size or preparation, which don't change which food it is. "Dried", "cooked"
 * and "canned" aren't here: the same weight of dried and fresh is very different food.
 */
const DESCRIPTORS = new Set(("small medium large extra big ripe fresh freshly raw frozen organic boneless skinless lean firm soft warm cold hot " +
    "chopped minced diced sliced grated shredded crushed cubed melted softened beaten peeled mashed cracked toasted roasted thinly finely roughly coarsely " +
    "uncooked dry plain unsweetened optional of a an the few leftover good quality popular whole ground").split(" "));

/** Foods filed under these are products, so they only match when the recipe names one. */
const PRODUCTS = /^(candies|snacks|milk shakes|cereals|cookies|cake|pie|soup|beverages|ice creams|frozen novelties|puddings|babyfood|infant formula)\b/i;

const IRREGULAR: Record<string, string> = {
    leaves: "leaf", loaves: "loaf", halves: "half", tomatoes: "tomato", potatoes: "potato", mangoes: "mango",
    chilies: "chili", chillies: "chilli", radishes: "radish", hummus: "hummus", asparagus: "asparagus", couscous: "couscous", molasses: "molasses",
};

export function singular(word: string): string {
    if (IRREGULAR[word]) return IRREGULAR[word];
    if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
    if (word.length > 4 && /(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s") && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
}

/** Measures people write after the food: "bread slices", "garlic cloves". */
export const TRAILING_MEASURE = /\s(slice|clove|stalk|leaf|leave|head|stick)s?$/;

const words = (text: string): string[] =>
    text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z-]*/g)?.map(singular) ?? [];

/** The food part of an ingredient name: no notes in brackets, no preparation, first of any alternatives. */
export function coreName(name: string): string[] {
    const text = name.toLowerCase()
        .replace(/\([^)]*\)?/g, " ")
        .replace(/^\s*[\d¼½¾⅓⅔⅛./ -]+(?:(?:g|kg|oz|lb|ml)\b)?/, "")
        .split(/,|;|\/|\s-/)[0]
        .split(/\s(?:or|for|with|plus|such as|to taste|to season|as per taste|as needed)\b/)[0];
    return words(text);
}

const ALIAS_BY_NAME = new Map(ALIASES.flatMap(a => a.names.map(n => [n, a] as const)));
const NEGLIGIBLE_NAMES = new Set(NEGLIGIBLE);

export class FoodIndex {
    readonly source: string;
    private readonly foods: Food[];
    private readonly tokens: {all: Set<string>; head: Set<string>}[];

    constructor(table: FoodTable) {
        this.source = table.source;
        this.foods = table.foods.map(([fdcId, description, calories, protein, carbohydrates, fats, fiber, sugar, portions]) =>
            ({fdcId, description, per100g: {calories, protein, carbohydrates, fats, fiber, sugar}, portions}));
        this.tokens = this.foods.map(f => ({
            all: new Set(words(f.description)),
            head: new Set(words(f.description.split(",").slice(0, 2).join(" "))),
        }));
    }

    /** Shortest description starting with `prefix`: the plainest version of that food. */
    byDescription(prefix: string): Food | undefined {
        let best: Food | undefined;
        for (const f of this.foods) {
            if (f.description.startsWith(prefix) && (!best || f.description.length < best.description.length)) best = f;
        }
        return best;
    }

    match(name: string): Match {
        const full = coreName(name);
        if (full.length === 0) return {kind: "none"};
        // Try the whole name, then without size and preparation words. The known name has to
        // be the last thing said: "chicken" must not match "chicken sausage".
        const plain = full.filter(w => !DESCRIPTORS.has(w));
        // "bread slices" is bread, but "bay leaf" and "coriander leaves" are names, so those come first
        const bare = words(plain.join(" ").replace(TRAILING_MEASURE, ""));
        for (const tokens of [full, plain, bare]) {
            for (let start = 0; start < tokens.length; start++) {
                // Skipping over a word is only safe when it's a descriptor, or it changes the food
                if (tokens.slice(0, start).some(w => !DESCRIPTORS.has(w))) break;
                const phrase = tokens.slice(start).join(" ");
                if (NEGLIGIBLE_NAMES.has(phrase)) return {kind: "negligible"};
                const alias = ALIAS_BY_NAME.get(phrase);
                const food = alias && this.byDescription(alias.usda);
                if (food) return {kind: "food", food, alias, guess: false};
            }
        }
        const found = this.search(bare);
        return found ? {kind: "food", food: found, guess: true} : {kind: "none"};
    }

    /** Every word must appear, and the last (the noun) near the front of the description. */
    private search(query: string[]): Food | undefined {
        if (query.length === 0) return undefined;
        const noun = query[query.length - 1];
        let best: Food | undefined;
        let bestScore = -Infinity;
        this.tokens.forEach(({all, head}, n) => {
            if (!head.has(noun) || !query.every(w => all.has(w))) return;
            const food = this.foods[n];
            const product = food.description.match(PRODUCTS)?.[1];
            if (product && !words(product).every(w => query.includes(w))) return;
            const score = (all.has("raw") ? 2 : 0) - (all.has("cooked") ? 3 : 0) + (words(food.description)[0] === noun ? 3 : 0) - all.size * 0.5;
            if (score > bestScore) { bestScore = score; best = food; }
        });
        return best;
    }
}

let loading: Promise<FoodIndex> | null = null;

/** Download the food table on first use; later calls share it. */
export function loadFoodIndex(): Promise<FoodIndex> {
    loading ??= fetch("/usda/foods.json")
        .then(res => {
            if (!res.ok) throw new Error(`USDA food table: HTTP ${res.status}`);
            return res.json() as Promise<FoodTable>;
        })
        .then(table => new FoodIndex(table))
        .catch(e => { loading = null; throw e; });
    return loading;
}
