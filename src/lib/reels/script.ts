import {Ingredients, Recipe} from "@/app/data/DataInterface";
import {joinAmount} from "@/app/utils/ingredientUtils";
import {Art, ReelScript, ReelStep} from "./types";
import {isFruit, isMeat, isPasta, isPowder, isVegetable} from "./food";

// Turns a recipe into the few words a reel can show. Everything here is a starting point the
// creator can edit, so it favours short and plausible over complete.

const TITLE_MAX = 44;
const NOTE_MAX = 46;

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Words that can't end a line on their own ("Whisk in the"). */
const DANGLING = /[\s,;:–-]+(?:and|or|the|a|an|of|with|in|into|to|on|onto|over|for|from|until|then|about|if|your|its|it|them|at|by|as|plus|another|large|small|all|each|per|some|both|through|while|just|topped)$/i;

function trimDangling(s: string): string {
    let out = s.replace(/[\s,;:–-]+$/, "");
    while (DANGLING.test(out)) out = out.replace(DANGLING, "");
    return out;
}

/** Cut at the last natural break before `max` characters. */
function cutAt(s: string, max: number): string {
    if (s.length <= max) return trimDangling(s);
    const breaks = [...s.matchAll(/,? (?:in|into|to|with|over|on|onto|from|and|until|for|at|per|through|by)\b|[,;]/g)]
        .map(m => m.index).filter(i => i >= 12 && i <= max);
    const at = breaks.length ? breaks[breaks.length - 1] : s.slice(0, max + 1).lastIndexOf(" ");
    // "Drain the macaroni and add" (it to the sauce): the second instruction belongs in the note
    return trimDangling(trimDangling(s.slice(0, at > 0 ? at : max)).replace(/(?:,? and|,) (?:add|cook|set|stir|mix|serve|bake|put|tuck|toss|season|simmer|spread|pour|divide)$/i, ""));
}

const plain = (s: string) => s.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();

/** Drop scene-setting before the instruction: "Meanwhile, ", "In a bowl, ", "Dough: ". */
function instruction(step: string): string {
    return plain(step)
        .replace(/^start (?:the|a) day (?:before|ahead)[^:]*:\s*/i, "")
        .replace(/^[A-Z][\w ]{1,18}:\s*/, "")
        .replace(/^(?:meanwhile|next|then|now|finally|first|afterwards?|off the heat|in (?:a|an|another)(?: \w+){1,2}|when ready to bake|while [^,]+|before [^,]+|once [^,]+|after [^,]+),\s*/i, "");
}

const TIME = String.raw`(?:about |another |at least )*\d+(?:\s?[–-]\s?\d+)? ?(?:minutes?|mins?|seconds?|hours?)\b`;
const VERB = "add|bake|beat|coat|divide|leave|pour|season|spread|warm|boil|chill|cook|cool|fry|grease|knead|line|mix|rest|roast|serve|set|simmer|steam|stir|stir-fry|sauté|toss|wash|whisk";

/** "Meanwhile, warm the oil in a pan until golden." → {title: "Warm the oil in a pan", note: "Until golden"} */
export function shortenStep(step: string): {title: string; note: string} {
    const first = instruction(step).split(/(?<=[.!?])\s+(?=[A-Z])/)[0].replace(/[.!?]+$/, "");
    // The instruction ends where its condition, or an aside, begins
    const clause = first.split(/;|,? until |,? for (?=(?:about |another |at least )?\d)|, then |, stirring|, whisking|, scraping| while |, so /)[0];
    const title = cutAt(clause, TITLE_MAX);

    const list = first.slice(title.length);
    const rest = list.replace(/^[\s,;]+/, "").replace(/^(?:and|then)\s+/i, "");
    let note = "";
    // The title stopped partway through a list of ingredients
    if (/^(?:,| and )/.test(list) && !new RegExp(`^(?:or|${VERB})(?=\\s|$)`, "i").test(rest)) {
        const more = rest.split(/,? (?:in|into|until|for|over)\b|, (?=then|stirring)/)[0];
        if (`plus ${more}`.length <= NOTE_MAX) note = `plus ${trimDangling(more)}`;
    } else if (rest.length <= NOTE_MAX) {
        note = trimDangling(rest);
    }
    if (!note) {
        const action = rest.match(new RegExp(`\\b(?:${VERB})(?: for)? ${TIME}`, "i"))?.[0];
        const details = [
            rest.match(/\bover (?:low|medium|high|medium-high|medium-low) heat\b/i)?.[0],
            action ?? rest.match(new RegExp(`\\bfor ${TIME}`, "i"))?.[0],
            rest.match(/\buntil [^.;,(]+/i)?.[0],
        ].filter((d): d is string => !!d);
        for (const d of details) {
            const next = note ? `${note}, ${d}` : d;
            if (next.length <= NOTE_MAX) note = next;
            else if (!note) note = cutAt(d, NOTE_MAX);
        }
    }
    if (!note && /\bovernight\b/i.test(first) && !/overnight/i.test(title)) note = "overnight";
    if (!note && /^off the heat/i.test(step)) note = "off the heat";
    const unfinished = !note && title.includes(",") && /^, /.test(list) && !new RegExp(`^(?:or|then|${VERB})(?=\\s|$)`, "i").test(rest);
    return {title: capitalise(unfinished ? `${title} and more` : title), note: capitalise(note)};
}

/** "large onion, finely chopped" → "onion"-ish: what fits on one line. */
export function shortIngredientName(name: string): string {
    const base = plain(name).split(/,| or | for the | plus | such as /)[0].replace(/^(?:large|medium|small|ripe|fresh|freshly) /i, "").trim();
    return base || plain(name);
}

const singular = (w: string) => w.replace(/ies$/, "y").replace(/(tomato|potato)es$/, "$1").replace(/([^s])s$/, "$1").replace(/^chil(?:l?i|l?y|e)$/, "chili");
const words = (s: string) => (s.toLowerCase().match(/[a-zà-ÿ]+/g) ?? []).map(singular);

// Describe an ingredient without naming it, so matching on them would match the wrong thing
const VAGUE = new Set(words("large medium small ripe fresh freshly dried ground olive all purpose baking black white red green brown hot warm cold extra virgin unsalted salted powder sauce juice extract seasoning mix piece clove cube popular or and of the for with to taste about finely chopped sliced minced in your favourite plain whole firm frying water pasta cooking"));

function ingredientKeys(name: string): string[] {
    const w = words(plain(name).split(",")[0]);
    if (w.includes("bell")) return ["bell"];
    if (w.includes("flake")) return ["flake"];
    const keys = w.filter(x => x.length > 2 && !VAGUE.has(x));
    if (keys.length) return keys;
    return w.slice(-1);
}

/** Which ingredients a step mentions. */
export function ingredientsInStep(step: string, ingredients: Ingredients[]): number[] {
    // "Bell pepper" and "pepper flakes" aren't the pepper in the grinder
    const text = new Set(words(step.replace(/\b(bell) peppers?\b/gi, "$1").replace(/\bpepper (flakes)\b/gi, "$1")));
    const everything = /(?<!cover )\b(?:everything|all the ingredients)\b/i.test(step);
    const groups: [boolean, (name: string) => boolean][] = [
        [text.has("vegetable") || text.has("veggy"), isVegetable],
        [/\bpasta\b(?! water)/i.test(step), isPasta],
        [text.has("fruit"), isFruit],
        [text.has("meat"), isMeat],
        [/\bdry ingredients\b/i.test(step), isPowder],
    ];
    return ingredients.flatMap((ing, i) => {
        const named = ingredientKeys(ing.name).some(k => text.has(k));
        return everything || named || groups.some(([on, is]) => on && is(ing.name)) ? [i] : [];
    });
}

const ACTIONS: [RegExp, Art][] = [
    [/\b(?:chop|dice|slice|cut|mince|peel|grate|shred|crush|between)\b/i, "board"],
    [/\b(?:bake|preheat|oven|roast|broil|baking sheet)\b/i, "oven"],
    [/\b(?:rest|chill|soak|refrigerate|overnight|cool|marinate|wait|day ahead|day before|hours in total)\b/i, "clock"],
    [/\b(?:knead|roll|wrapper|pleat|shape|dough|spread)\b/i, "roll"],
    [/\b(?:scoop out|ladle|reserve|set (?:it )?aside|pour in|strain)\b/i, "cup"],
    [/\b(?:boil|boiling|simmer|pot|saucepan|steam|steamer|soup|broth|stock|drain)\b/i, "pot"],
    [/\b(?:fry|frying|sauté|saute|pan|sear|wok|brown|browned|heat the|melt|flip|skillet|tawa|cook|stir-fry)\b/i, "pan"],
    [/\b(?:mix|whisk|combine|beat|cream|fold|blend|mash|bowl|stir|toss|season)\b/i, "bowl"],
    [/\b(?:serve|garnish|plate|top with|sprinkle|drizzle)\b/i, "plate"],
];
const THINGS: [RegExp, Art][] = [
    [/\b(?:spaghetti|noodles?|pasta(?! water)|linguine|fettuccine)\b/i, "noodles"],
    [/\bgarlic\b/i, "garlic"],
    [/\b(?:chil[il]i?(?:es)?|chiles?|pepper flakes|cayenne)\b/i, "chili"],
    [/\b(?:parsley|cilantro|coriander|basil|mint|lettuce|herbs?|oregano|spinach)\b/i, "leaf"],
    [/\b(?:eggs?|yolks?)\b/i, "egg"],
];
const ADDING = /^\W*(?:add|toss|stir in|sprinkle|top|beat in|whisk in|put|fold in|mix in|warm)\b/i;

const matches = (text: string, list: [RegExp, Art][]) => list
    .map(([r, art]) => ({at: text.search(r), art})).filter(m => m.at >= 0).sort((a, b) => a.at - b.at).map(m => m.art);

/** The drawing for a step. Steps that add one or two things show the thing rather than the same pan again. */
export function chooseArt(step: string, previous?: Art, uses = 1): Art {
    const text = instruction(step);
    const actions = matches(text, ACTIONS), things = matches(text, THINGS);
    if (/^\W*serve\b/i.test(text)) return "plate";
    const first = text.split(/[.!?]\s/)[0];
    if (/\b(?:chill|refrigerate|overnight|soak)\b/i.test(first) && !/^\W*(?:mix|combine|whisk|blend)\b/i.test(first)) return "clock";
    if (/\bbake\b/i.test(text)) return "oven";
    if (/^\W*cook\b.*\b(?:pasta|spaghetti|noodles|rice)\b/i.test(text)) return "pot";
    const adding = ADDING.test(text) && uses <= 2;
    const main = (adding ? things[0] : undefined) ?? actions[0] ?? things[0];
    // Stirring something into a hot pan happens in the pan
    if ((main === "bowl" || !main) && (previous === "pan" || previous === "pot") && !/\b(?:bowl|whisk|mash)\b/i.test(text)) {
        return things.find(t => t !== previous) ?? previous;
    }
    if (main && main === previous) return things.find(t => t !== previous) ?? main;
    return main ?? "bowl";
}

const ASIDE = /^\W*(?:tip|note|alternatively|optional(?:ly)?|allow about)\b/i;
/** Longer than this and people scroll away; the creator can still turn steps back on. */
const MAX_STEPS = 10;

export function formatMinutes(total: number): string {
    if (total < 60) return `${total} min`;
    const h = Math.floor(total / 60), m = total % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
}

export function buildReelScript(recipe: Recipe, signOff: string): ReelScript {
    const minutes = (recipe.prepTime ?? 0) + (recipe.cookTime ?? 0);
    const ingredients = recipe.ingredients ?? [];
    let art: Art | undefined;
    let shown = 0;
    const steps: ReelStep[] = (recipe.steps ?? []).filter(s => s.trim()).map(source => {
        const uses = ingredientsInStep(source, ingredients);
        art = chooseArt(source, art, uses.length);
        const included = !ASIDE.test(source) && shown < MAX_STEPS;
        if (included) shown++;
        return {
            source, ...shortenStep(source), art, included, uses,
            stirs: /\b(?:stir|toss|mix|whisk|fold|combine|beat|blend|cream|mash)/i.test(source),
        };
    });
    return {
        title: recipe.name.replace(/\s*\([^)]*\)/g, "").trim() || recipe.name,
        facts: [
            minutes > 0 ? formatMinutes(minutes) : "",
            recipe.servings ? `Serves ${recipe.servings}` : "",
        ].filter(Boolean),
        ingredients: ingredients.map(i => ({amount: joinAmount(i), name: shortIngredientName(i.name)})),
        steps,
        ending: minutes > 0 && minutes < 60 ? `Ready in ${minutes} minutes` : "Save it for later",
        signOff,
    };
}
