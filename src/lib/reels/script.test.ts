import {describe, expect, it} from "vitest";
import {LIBRARY_RECIPES} from "@/app/data/libraryRecipes";
import {Recipe} from "@/app/data/DataInterface";
import {layoutScenes} from "./draw";
import {planPans} from "./draw/pan";
import {buildReelScript, chooseArt, formatMinutes, ingredientsInStep, shortenStep, shortIngredientName} from "./script";

const recipe = (name: string) => LIBRARY_RECIPES.find(r => r.name.startsWith(name)) as Recipe;

describe("shortenStep", () => {
    it("splits the instruction from its condition", () => {
        expect(shortenStep("Meanwhile, warm the oil in a pan until golden.")).toEqual({title: "Warm the oil in a pan", note: "Until golden"});
        expect(shortenStep("Simmer for 60–90 minutes.")).toEqual({title: "Simmer", note: "For 60–90 minutes"});
    });
    it("carries on a list that was too long for the big line", () => {
        expect(shortenStep("Whisk together the flour, baking soda, baking powder, cinnamon and salt.").note).toBe("Plus baking powder, cinnamon and salt");
    });
    it("only says more is coming when a list was cut", () => {
        expect(shortenStep("Mix the onion, tomato, cucumber, green chilies, cilantro, chickpeas, peas, potato and lemon juice.").title).toMatch(/ and more$/);
        expect(shortenStep("Serve right away, before the puffed rice loses its crunch and turns chewy and soft.").title).toBe("Serve right away");
    });
    it("copes with empty and odd steps", () => {
        expect(shortenStep("")).toEqual({title: "", note: ""});
        expect(shortenStep("Bake")).toEqual({title: "Bake", note: ""});
        expect(shortenStep("x".repeat(200)).title.length).toBeLessThanOrEqual(44);
    });
});

describe("chooseArt", () => {
    it("matches the main action", () => {
        expect(chooseArt("Preheat the oven to 350°F.")).toBe("oven");
        expect(chooseArt("Dice the onion.")).toBe("board");
        expect(chooseArt("Serve hot.")).toBe("plate");
        expect(chooseArt("Soak the lentils overnight.")).toBe("clock");
    });
    it("isn't fooled by a rest mentioned after the mixing", () => {
        expect(chooseArt("Mix the filling. Cover and refrigerate for 30 minutes.")).toBe("bowl");
    });
});

describe("ingredientsInStep", () => {
    const list = ["bell pepper", "black pepper", "olive oil", "spaghetti", "broccoli"].map(name => ({name, quantity: "1", unit: ""}));
    it("finds named ingredients and groups", () => {
        expect(ingredientsInStep("Add the bell pepper", list as never)).toEqual([0]);
        expect(ingredientsInStep("Cook the pasta", list as never)).toEqual([3]);
        expect(ingredientsInStep("Scoop out some pasta water", list as never)).toEqual([]);
        expect(ingredientsInStep("Chop the vegetables", list as never)).toEqual([0, 4]);
    });
});

it("formats times and names", () => {
    expect([45, 60, 95].map(formatMinutes)).toEqual(["45 min", "1 h", "1 h 35 min"]);
    expect(shortIngredientName("large ripe tomatoes, finely chopped (about 200 g)")).not.toMatch(/,|\(/);
});

describe("buildReelScript", () => {
    it("gives every library recipe a watchable reel", () => {
        for (const r of LIBRARY_RECIPES) {
            const script = buildReelScript(r as Recipe, "example.com");
            const shown = script.steps.filter(s => s.included);
            expect(shown.length, r.name).toBeGreaterThan(0);
            expect(shown.length, r.name).toBeLessThanOrEqual(10);
            for (const s of shown) {
                expect(s.title, s.source).not.toBe("");
                expect(s.title, s.source).not.toMatch(/\b(?:the|a|and|of|with|in)$/);
                expect(s.note.length, s.source).toBeLessThanOrEqual(46);
            }
            const {duration} = layoutScenes(script);
            expect(duration, r.name).toBeGreaterThan(12);
            expect(duration, r.name).toBeLessThan(60);
        }
    });
    it("handles a recipe with nothing in it", () => {
        const script = buildReelScript({name: "Toast"} as Recipe, "");
        expect(script.steps).toEqual([]);
        expect(layoutScenes(script).scenes.map(s => s.kind)).toEqual(["intro", "end"]);
    });
});

describe("planPans", () => {
    it("moves the food from the pot to the pan and keeps adding to it", () => {
        const script = buildReelScript(recipe("Spaghetti Aglio"), "");
        const plan = planPans({script, steps: script.steps});
        expect(plan.map(p => p.vessel)).toEqual(["pot", "pot", "pan", "pan", "pan", "pan"]);
        const names = (i: number) => plan[i].items.map(x => script.ingredients[x.ingredient].name);
        expect(names(2)).toEqual(["garlic", "olive oil"]);
        expect(names(5)).toEqual(expect.arrayContaining(["garlic", "olive oil", "spaghetti", "parsley"]));
    });
});
