import {describe, expect, it} from "vitest";
import {normalizeIngredient, readAmount, toGrams} from "./grams";
import {coreName, FoodIndex, singular} from "./match";
import {Food, FoodRow} from "./types";
import {checkNutrition, toStoredNutrition} from "./validate";

const rows: FoodRow[] = [
    [1, "Butter, salted", 717, 0.85, 0.06, 81.11, 0, 0.06, [["tbsp", 14.2], ["cup", 227]]],
    [2, "Wheat flour, white, all-purpose, enriched, bleached", 364, 10.33, 76.31, 0.98, 2.7, 0.27, [["cup", 125]]],
    [3, "Egg, whole, raw, fresh", 143, 12.56, 0.72, 9.51, 0, 0.37, [["large", 50], ["medium", 44]]],
    [4, "Oil, canola", 884, 0, 0, 100, 0, 0, [["tbsp", 14]]],
    [5, "Onions, raw", 40, 1.1, 9.34, 0.1, 1.7, 4.24, [["cup, chopped", 160], ["medium (2-1/2\" dia)", 110], ["large", 150]]],
    [6, "Garlic, raw", 149, 6.36, 33.06, 0.5, 2.1, 1, [["clove", 3]]],
    [7, "Rutabagas, raw", 37, 1.08, 8.62, 0.16, 2.3, 4.46, [["cup, cubes", 140]]],
    [8, "Chicken, broilers or fryers, meat only, raw", 119, 21.39, 0, 3.08, 0, 0, []],
];
const index = new FoodIndex({source: "test", foods: rows});
const food = (id: number): Food => {
    const [fdcId, description, calories, protein, carbohydrates, fats, fiber, sugar, portions] = rows.find(r => r[0] === id)!;
    return {fdcId, description, per100g: {calories, protein, carbohydrates, fats, fiber, sugar}, portions};
};
const matched = (name: string) => { const m = index.match(name); return m.kind === "food" ? m.food.fdcId : m.kind; };

describe("names", () => {
    it("singularises", () => {
        expect(["tomatoes", "cloves", "leaves", "berries", "radishes", "hummus", "eggs"].map(singular))
            .toEqual(["tomato", "clove", "leaf", "berry", "radish", "hummus", "egg"]);
    });
    it("keeps only the food", () => {
        expect(coreName("ghee or butter, melted")).toEqual(["ghee"]);
        expect(coreName("macaroni (about 100 g)")).toEqual(["macaroni"]);
        expect(coreName("oil, for frying")).toEqual(["oil"]);
    });
    it("matches through size and preparation words", () => {
        expect(matched("large onion, finely chopped")).toBe(5);
        expect(matched("butter, softened")).toBe(1);
        expect(matched("boneless chicken, cut into pieces")).toBe(8);
    });
    it("doesn't mistake one food for another that contains its name", () => {
        expect(matched("chicken sausage")).toBe("none");
        expect(matched("butter lettuce")).toBe("none");
    });
    it("searches for foods outside the reviewed list and says so", () => {
        expect(index.match("rutabaga, cubed")).toMatchObject({kind: "food", guess: true});
    });
    it("ignores water, salt and leavening", () => {
        expect(matched("salt, for the pasta water")).toBe("negligible");
        expect(matched("baking soda")).toBe("negligible");
    });
});

describe("weights", () => {
    const g = (name: string, quantity: number, unit: string, id: number) => toGrams(name, readAmount({quantity, unit}), food(id));
    it("reads mass, volume, counts and sizes", () => {
        expect(g("butter", 200, "g", 1)).toBe(200);
        expect(g("flour", 1.5, "cups", 2)).toBeCloseTo(187.5, 0);
        expect(g("oil", 1, "tsp", 4)).toBeCloseTo(4.67, 1);
        expect(g("large onion", 1, "", 5)).toBe(150);
        expect(g("onion", 2, "", 5)).toBe(220);
        expect(g("garlic", 3, "cloves", 6)).toBe(9);
    });
    it("reads amounts older recipes keep as text", () => {
        expect(readAmount({quantity: 0, unit: "2-3 cloves"})).toEqual({quantity: 2.5, unit: "clove"});
        expect(readAmount({quantity: 0, unit: "a pinch"})).toEqual({quantity: 1, unit: "pinch"});
    });
    it("reads amounts older recipes keep in the name", () => {
        expect(readAmount({quantity: 0, unit: "", name: "200g pecorino cheese, grated"})).toEqual({quantity: 200, unit: "g"});
        expect(readAmount({quantity: 0, unit: "", name: "3 egg yolks"})).toEqual({quantity: 3, unit: ""});
        expect(readAmount({quantity: 3, unit: "count", name: "garlic cloves"})).toEqual({quantity: 3, unit: "clove"});
        expect(coreName("200g pecorino cheese, grated")).toEqual(["pecorino", "cheese"]);
        expect(coreName("ghee/butter")).toEqual(["ghee"]);
    });
    it("puts part of the name back when it was stored as the unit", () => {
        expect(normalizeIngredient({quantity: 0, unit: "3 egg", name: "yolks"})).toEqual({name: "egg yolks", amount: {quantity: 3, unit: ""}});
        expect(normalizeIngredient({quantity: 0, unit: "salt", name: "and pepper"}).name).toBe("salt and pepper");
        expect(normalizeIngredient({quantity: 0, unit: "2 1/2 Cm", name: "Ginger"}).amount).toEqual({quantity: 2.5, unit: "cm"});
    });
    it("prefers a weight written in the ingredient", () => {
        expect(g("onion, sliced (about 80 g)", 1, "cup", 5)).toBe(80);
    });
    it("gives up instead of guessing", () => {
        expect(g("chicken", 1, "tray", 8)).toBeNull();
        expect(g("chicken", 0, "", 8)).toBeNull();
    });
});

describe("checkNutrition", () => {
    const dough = {servings: 2, ingredients: [{quantity: 200, unit: "g", name: "flour"}, {quantity: 100, unit: "g", name: "butter"}]};
    const right = {calories: 720, protein: 11, carbohydrates: 76, fats: 41, fiber: 2.5};

    it("accepts numbers that fit", () => {
        expect(checkNutrition({...dough, nutrition: right}, index).verdict).toBe("ok");
    });
    it("flags only the number that is wrong", () => {
        const r = checkNutrition({...dough, nutrition: {...right, calories: 350}}, index);
        expect(r.verdict).toBe("off");
        expect(r.checks.filter(c => c.status !== "ok").map(c => [c.key, c.status])).toEqual([["calories", "low"]]);
    });
    it("catches whole-recipe totals entered as per serving", () => {
        const doubled = Object.fromEntries(Object.entries(right).map(([k, v]) => [k, v * 2]));
        expect(checkNutrition({...dough, nutrition: doubled}, index).checks[0].status).toBe("high");
    });
    it("treats all-zero nutrition as not entered", () => {
        expect(checkNutrition({...dough, nutrition: {calories: 0, protein: 0}}, index).verdict).toBe("missing");
    });
    it("doesn't call a number high when an ingredient is uncounted", () => {
        const recipe = {...dough, ingredients: [...dough.ingredients, {quantity: 1, unit: "", name: "mystery thing"}]};
        const r = checkNutrition({...recipe, nutrition: {...right, calories: 1500}}, index);
        expect(r.verdict).toBe("partial");
        expect(r.checks[0].status).toBe("unsure");
    });
    it("allows for frying oil that stays in the pan", () => {
        const fried = {servings: 2, ingredients: [...dough.ingredients, {quantity: 200, unit: "g", name: "oil, for frying"}]};
        expect(checkNutrition({...fried, nutrition: {...right, calories: 900, fats: 60}}, index).verdict).toBe("ok");
    });
    it("doesn't call a recipe off for a nutrient nobody entered", () => {
        const r = checkNutrition({servings: 1, ingredients: dough.ingredients, nutrition: {calories: 1440, protein: 21, carbohydrates: 152, fats: 83}}, index);
        expect(r.verdict).toBe("ok");
        expect(r.checks.find(c => c.key === "fiber")?.status).toBe("missing");
    });
    it("needs servings", () => {
        expect(checkNutrition({...dough, servings: undefined, nutrition: right}, index).verdict).toBe("unavailable");
    });
    it("rounds for the form", () => {
        expect(toStoredNutrition({calories: 723, protein: 11.2, carbohydrates: 76.3, fats: 41.4, fiber: 2.7, sugar: 0}))
            .toEqual({calories: 725, protein: 11, carbohydrates: 76.5, fats: 41.5, fiber: 2.5});
    });
});
