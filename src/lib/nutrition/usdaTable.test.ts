import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {LIBRARY_RECIPES} from "@/app/data/libraryRecipes";
import {ALIASES} from "./aliases";
import {FoodIndex} from "./match";
import {FoodTable} from "./types";
import {checkNutrition} from "./validate";

describe("the imported USDA table", () => {
    const usda = new FoodIndex(JSON.parse(readFileSync("public/usda/foods.json", "utf8")) as FoodTable);

    it("has every food the alias list points to", () => {
        expect(ALIASES.filter(a => !usda.byDescription(a.usda)).map(a => a.usda)).toEqual([]);
    });
    it.each([
        ["coriander leaves", "Coriander (cilantro) leaves, raw"], ["bread slices", "Bread, white"], ["celery stalk", "Celery, raw"],
        ["dried cranberries", "Cranberries, dried"], ["cherry tomatoes", "Tomatoes, red, ripe, raw"], ["cooked rice", "Rice, white, long-grain, regular, enriched, cooked"],
    ])("matches %s", (name, description) => {
        const m = usda.match(name);
        expect(m.kind === "food" && m.food.description).toMatch(new RegExp(`^${description.replace(/[()]/g, "\\$&")}`));
    });
    it("ignores bay leaves and doesn't take a drink for a sweet", () => {
        expect(usda.match("bay leaf").kind).toBe("negligible");
        expect(usda.match("oat milk").kind).toBe("none");
    });
    it("counts nearly every ingredient in the shared library", () => {
        const lines = LIBRARY_RECIPES.flatMap(r => checkNutrition(r, usda).lines);
        const unknown = lines.filter(l => l.status === "unknown");
        expect(unknown.length / lines.length, unknown.map(l => l.ingredient.name).join("; ")).toBeLessThan(0.05);
    });
});
