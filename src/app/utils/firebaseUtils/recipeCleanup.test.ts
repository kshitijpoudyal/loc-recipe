import {describe, expect, it, vi} from "vitest";

vi.mock("@/app/config/firebase", () => ({
    db: {},
    globalUserId: "LIB",
    userRecipeCol: (uid: string) => `users/${uid}/recipe`,
}));
vi.mock("@/app/config/roles", () => ({isAdminUser: (uid: string) => uid === "ADMIN"}));
vi.mock("firebase/firestore", () => ({doc: vi.fn(), writeBatch: vi.fn()}));

import {diffRecipe, planCleanup} from "./recipeCleanup";
import {LIBRARY_RECIPES} from "@/app/data/libraryRecipes";
import {Recipe} from "@/app/data/DataInterface";

const fix: Recipe = {
    recipeId: "r1", name: "Soup", servings: 2, mealType: ["lunch"],
    nutrition: {calories: 100, protein: 2},
};

describe("diffRecipe", () => {
    it("returns only the fields that change", () => {
        const current: Recipe = {...fix, servings: 4, createdBy: "u1"};
        expect(diffRecipe(current, fix)).toEqual({servings: 2});
    });

    it("ignores key order inside maps", () => {
        const current: Recipe = {...fix, nutrition: {protein: 2, calories: 100}, createdBy: "u1"};
        expect(diffRecipe(current, fix)).toEqual({});
    });

    it("replaces an email author name on library-owned recipes", () => {
        const current: Recipe = {...fix, createdBy: "LIB", createdByName: "someone@example.com"};
        expect(diffRecipe(current, fix)).toEqual({createdByName: "Lochu's Recipe"});
    });

    it("leaves fields the fix doesn't set", () => {
        const current: Recipe = {...fix, steps: ["Boil."], createdBy: "u1"};
        expect(diffRecipe(current, fix)).toEqual({});
    });
});

describe("planCleanup", () => {
    const stale = (createdBy: string, extra: Partial<Recipe> = {}): Recipe =>
        ({...fix, servings: 9, createdBy, ...extra});

    it("lets the library account fix library-owned recipes", () => {
        const [plan] = planCleanup([stale("LIB", {createdByName: "Lochu's Recipe"})], [], [fix], "LIB");
        expect(plan.blockedReason).toBeNull();
        expect(plan.targets).toEqual(["LIB"]);
    });

    it("lets an admin fix library-owned recipes, and their own old copy with them", () => {
        const [plan] = planCleanup([stale("LIB", {createdByName: "Lochu's Recipe"})], [stale("ADMIN")], [fix], "ADMIN");
        expect(plan.blockedReason).toBeNull();
        expect(plan.current.createdBy).toBe("LIB");
        expect([...plan.targets].sort()).toEqual(["ADMIN", "LIB"]);
    });

    it("lets an admin fix an author's original and its published copy", () => {
        const [plan] = planCleanup([stale("author")], [], [fix], "ADMIN", [stale("author")]);
        expect([...plan.targets].sort()).toEqual(["LIB", "author"]);
    });

    it("doesn't write someone else's library recipe because the user has a copy of it", () => {
        const [plan] = planCleanup([stale("LIB")], [stale("someone")], [fix], "someone");
        expect(plan.targets).toEqual(["someone"]);
    });

    it("blocks a recipe for someone who is neither its author nor an admin", () => {
        const [plan] = planCleanup([stale("author", {createdByName: "Ana"})], [], [fix], "someone");
        expect(plan.targets).toEqual([]);
        expect(plan.blockedReason).toContain("Ana");
    });

    it("updates the author's own copy and the published library copy", () => {
        const [plan] = planCleanup([stale("author")], [stale("author", {isPublic: true})], [fix], "author");
        expect(plan.targets).toEqual(["author", "LIB"]);
    });

    it("skips recipes that are already clean or missing", () => {
        expect(planCleanup([{...fix, createdBy: "u1"}], [], [fix], "u1")).toEqual([]);
        expect(planCleanup([], [], [fix], "u1")).toEqual([]);
    });
});

describe("LIBRARY_RECIPES data", () => {
    it("has unique IDs and well-formed ingredients", () => {
        const ids = LIBRARY_RECIPES.map(r => r.recipeId);
        expect(new Set(ids).size).toBe(ids.length);
        for (const r of LIBRARY_RECIPES) {
            expect(r.servings, r.name).toBeGreaterThan(0);
            expect(r.steps?.length, r.name).toBeGreaterThan(0);
            for (const ing of r.ingredients ?? []) {
                expect(typeof ing.quantity, `${r.name}: ${ing.name}`).toBe("number");
                // Amounts belong in quantity, not in the unit text.
                expect(ing.unit, `${r.name}: ${ing.name}`).not.toMatch(/\d|½|¼|¾|⅓/);
                if (ing.quantity === 0) expect(ing.name, r.name).toMatch(/to taste|to season/);
            }
            for (const m of r.mealType ?? []) expect(["breakfast", "lunch", "dinner"]).toContain(m);
            expect(r.nutrition?.calories, r.name).toBeGreaterThan(0);
        }
    });

    it("has nutrition whose macros roughly add up to the calories", () => {
        for (const r of LIBRARY_RECIPES) {
            const n = r.nutrition!;
            const fromMacros = 4 * (n.protein ?? 0) + 4 * (n.carbohydrates ?? 0) + 9 * (n.fats ?? 0);
            // Within 20%: rounding, fibre and alcohol-free estimates.
            expect(Math.abs(fromMacros - n.calories!) / n.calories!, r.name).toBeLessThan(0.2);
        }
    });
});
