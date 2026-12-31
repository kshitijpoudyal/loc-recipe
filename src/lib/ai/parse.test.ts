import {describe, expect, it} from "vitest";
import {describeRecipe, parseRequest, toChat, toDinners, toDishes, toDraftRecipe, toRemix} from "./parse";

const written = {
    name: "  Red lentil  soup ", prepTime: 10, cookTime: 20.4, servings: 4, mealType: ["lunch", "dinner"],
    ingredients: [{amount: "1 1/2 cups", name: "red lentils, rinsed"}, {amount: "to taste", name: "salt"}, {amount: "2", name: ""}],
    steps: ["Simmer for 15 minutes.", " "],
    nutrition: {calories: 440, protein: 17, carbohydrates: 45, fats: 20, fiber: 9, sugar: 5},
};
const library = [{id: "a", name: "Dal", minutes: 40}, {id: "b", name: "Pasta"}];

describe("toDraftRecipe", () => {
    it("stores amounts the way the recipe form does and drops blanks", () => {
        const r = toDraftRecipe(written)!;
        expect(r.name).toBe("Red lentil soup");
        expect(r.cookTime).toBe(20);
        expect(r.ingredients).toEqual([
            {name: "red lentils, rinsed", quantity: 1.5, unit: "cups"},
            {name: "salt, to taste", quantity: 0, unit: ""},
        ]);
        expect(r.steps).toEqual(["Simmer for 15 minutes."]);
        expect(r.aiGenerated).toBe(true);
    });
    it("always gives a planner slot, at least one serving and safe numbers", () => {
        const r = toDraftRecipe({...written, mealType: ["snack"], servings: 0, prepTime: -5, cookTime: "20", nutrition: null})!;
        expect(r.mealType).toEqual(["dinner"]);
        expect(r.servings).toBe(1);
        expect([r.prepTime, r.cookTime, r.nutrition.calories]).toEqual([0, 0, 0]);
    });
    it("refuses something that can't be cooked from", () => {
        for (const bad of [null, "x", {...written, name: ""}, {...written, ingredients: []}, {...written, steps: []}]) {
            expect(toDraftRecipe(bad)).toBeNull();
        }
    });
});

describe("other answers", () => {
    it("allows a chat reply without a recipe", () => {
        expect(toChat({reply: "Rest it for 5 minutes.", recipe: null})).toEqual({reply: "Rest it for 5 minutes.", recipe: null});
        expect(toChat({reply: "", recipe: null})).toBeNull();
    });
    it("links dishes to saved recipes by number and ignores numbers that don't exist", () => {
        const {dishes} = toDishes({dishes: [
            {ref: 1, name: "Something else", minutes: 5, have: ["Lentils"], missing: []},
            {ref: 9, name: "Omelette", minutes: 10, have: ["Eggs"], missing: ["Chives"]},
            {ref: null, name: "omelette", minutes: 10, have: [], missing: []},
        ]}, library)!;
        expect(dishes.map(d => [d.recipeId, d.name, d.minutes])).toEqual([["a", "Dal", 40], [null, "Omelette", 10]]);
    });
    it("keeps one dinner per requested day, in week order", () => {
        const {dinners} = toDinners({dinners: [
            {day: "sunday", ref: 2, name: "x", minutes: 25, why: "Quick."},
            {day: "friday", ref: null, name: "Curry", minutes: 30, why: ""},
            {day: "friday", ref: null, name: "Again", minutes: 30, why: ""},
            {day: "monday", ref: null, name: "Not asked", minutes: 30, why: ""},
        ]}, ["friday", "sunday"], library)!;
        expect(dinners.map(d => [d.day, d.name, d.recipeId, d.minutes])).toEqual([["friday", "Curry", null, 30], ["sunday", "Pasta", "b", 25]]);
    });
    it("drops changes that change nothing", () => {
        const {changes} = toRemix({recipe: written, changes: [{before: "a", after: "a", why: ""}, {before: "chicken", after: "", why: "Meat free"}]})!;
        expect(changes).toEqual([{before: "chicken", after: "", why: "Meat free"}]);
    });
});

describe("parseRequest", () => {
    it("keeps the last turns, starting and ending with the person", () => {
        const messages = Array.from({length: 15}, (_, i) => ({role: i % 2 ? "assistant" : "user", text: `m${i}`}));
        const req = parseRequest({task: "chat", input: {messages}});
        if (typeof req === "string" || req.task !== "chat") throw new Error("not a chat");
        expect(req.input.messages[0].role).toBe("user");
        expect(req.input.messages.at(-1)?.text).toBe("m14");
        expect(req.input.messages.length).toBeLessThanOrEqual(12);
        expect(parseRequest({task: "chat", input: {messages: messages.slice(0, 2)}})).toMatch(/feel like/);
    });
    it("cuts long messages and never-suggest lists down", () => {
        const req = parseRequest({task: "chat", input: {messages: [{role: "user", text: "a".repeat(5000)}], avoid: ["Nuts", "nuts", "", 3]}});
        if (typeof req === "string" || req.task !== "chat") throw new Error("not a chat");
        expect(req.input.messages[0].text).toHaveLength(1000);
        expect(req.input.avoid).toEqual(["Nuts"]);
    });
    it("rejects what can't be used, before it costs anything", () => {
        expect(typeof parseRequest(null)).toBe("string");
        expect(typeof parseRequest({task: "nope", input: {}})).toBe("string");
        expect(typeof parseRequest({task: "fridge-scan", input: {image: "https://example.com/a.jpg"}})).toBe("string");
        expect(typeof parseRequest({task: "fridge-scan", input: {image: "A".repeat(3_000_004)}})).toBe("string");
        expect(typeof parseRequest({task: "fridge-dishes", input: {ingredients: [" "]}})).toBe("string");
        expect(typeof parseRequest({task: "remix", input: {recipe: {name: "Dal"}, changes: []}})).toBe("string");
        expect(typeof parseRequest({task: "week", input: {days: ["someday"]}})).toBe("string");
    });
    it("describes a stored recipe without its owner, id or photo", () => {
        const d = describeRecipe({recipeId: "id", createdBy: "uid", createdByName: "Name", imageUrl: "u", name: "Dal",
            ingredients: [{name: "lentils", quantity: 1.5, unit: "cups"}], steps: ["Boil."]});
        expect(JSON.stringify(d)).not.toMatch(/uid|Name"|"u"|"id"/);
        expect(d.ingredients).toEqual([{amount: "1.5 cups", name: "lentils"}]);
    });
});
