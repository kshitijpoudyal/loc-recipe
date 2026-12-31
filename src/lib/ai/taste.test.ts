import {describe, expect, it} from "vitest";
import {DailySchedule, Recipe} from "@/app/data/DataInterface";
import {activeFacts, dayPhrase, DEFAULT_TASTE, emptyDinnerDays, hitsNever, mainFoods, pickLibrary, readTaste, tasteFacts} from "./taste";

const recipe = (id: string, foods: string[], extra: Partial<Recipe> = {}): Recipe => ({
    recipeId: id, name: `Recipe ${id}`, createdBy: "me", mealType: ["dinner"], cookTime: 30,
    ingredients: foods.map(name => ({name, quantity: 1, unit: ""})), ...extra,
});
const day = (weekday: string, dinner: string[]): DailySchedule => ({weekday, breakfast: [], lunch: [], dinner});

describe("tasteFacts", () => {
    const recipes = [
        recipe("1", ["boneless chicken, cubed", "oil"]), recipe("2", ["chicken thighs"]), recipe("3", ["chicken stock", "chicken"]),
        recipe("4", ["eggs"], {createdBy: "library"}), recipe("5", ["lamb"], {cookTime: 120}),
    ];
    const plan = [day("monday", ["1"]), day("tuesday", ["1"]), day("wednesday", ["2"]), day("sunday", ["5"])];
    const ids = tasteFacts("me", recipes, plan).map(f => f.id);

    it("notices repeated foods, regular dishes and cooking times", () => {
        expect(ids).toEqual(["food:chicken", "repeat:1", "time:weeknight", "time:weekend"]);
    });
    it("says nothing when there is little to go on", () => {
        expect(tasteFacts("me", recipes.slice(3), [])).toEqual([]);
    });
    it("respects removed facts and the learning switch", () => {
        const facts = tasteFacts("me", recipes, plan);
        expect(activeFacts(facts, {...DEFAULT_TASTE, dismissed: ["food:chicken"]}).map(f => f.id)).not.toContain("food:chicken");
        expect(activeFacts(facts, {...DEFAULT_TASTE, learning: false})).toEqual([]);
    });
    it("doesn't mistake stock or eggplant for the food itself", () => {
        expect(mainFoods(recipe("x", ["chicken stock", "eggplant", "tomatoes, chopped"]))).toEqual(["tomato"]);
    });
});

describe("choosing saved recipes", () => {
    it("leaves out anything on the never list, plural or not", () => {
        expect(hitsNever(recipe("1", ["mushroom, sliced"]), ["Mushrooms"])).toBe(true);
        expect(hitsNever(recipe("1", ["spinach"], {name: "Mushroom Pie"}), ["mushroom"])).toBe(true);
        expect(hitsNever(recipe("1", ["spinach"]), ["Mushrooms"])).toBe(false);
    });
    it("puts recipes that use what's in the fridge first", () => {
        const list = pickLibrary([recipe("1", ["lamb"]), recipe("2", ["tomatoes", "egg"], {createdBy: "x"}), recipe("3", ["egg"], {mealType: ["breakfast"]})],
            {uid: "me", have: ["Eggs", "Tomatoes"]});
        expect(list.map(r => r.id)).toEqual(["2", "3", "1"]);
    });
    it("only offers dinners for dinner", () => {
        expect(pickLibrary([recipe("1", ["egg"], {mealType: ["Breakfast"]}), recipe("2", ["egg"])], {uid: "me", dinnerOnly: true}).map(r => r.id)).toEqual(["2"]);
    });
});

describe("gaps in the week", () => {
    it("counts a deleted recipe as an empty dinner", () => {
        expect(emptyDinnerDays([recipe("1", [])], [day("monday", ["1"]), day("tuesday", ["gone"])]))
            .toEqual(["tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]);
    });
    it("reads naturally", () => {
        expect(dayPhrase(["friday", "saturday", "sunday"])).toBe("Friday to Sunday");
        expect(dayPhrase(["monday", "wednesday", "friday"])).toBe("Monday, Wednesday and Friday");
        expect(dayPhrase(["saturday", "sunday"])).toBe("Saturday and Sunday");
        expect(dayPhrase(["monday"])).toBe("Monday");
    });
});

it("reads taste settings that were never saved or are malformed", () => {
    expect(readTaste(undefined)).toEqual(DEFAULT_TASTE);
    expect(readTaste({never: ["Nuts", 4], learning: false})).toEqual({never: ["Nuts"], dismissed: [], learning: false});
});
