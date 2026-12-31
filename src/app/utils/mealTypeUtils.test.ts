import {describe, expect, it} from "vitest";
import {describeOccasion, hasNoMealType, mealTypeLabel, normalizeMealTypes} from "./mealTypeUtils";

describe("normalizeMealTypes", () => {
    it("keeps valid slots, ignoring case and whitespace, in slot order", () => {
        expect(normalizeMealTypes([" Dinner", "BREAKFAST"])).toEqual(["breakfast", "dinner"]);
    });

    it("maps common synonyms", () => {
        expect(normalizeMealTypes(["Brunch"])).toEqual(["breakfast"]);
        expect(normalizeMealTypes(["supper"])).toEqual(["dinner"]);
        expect(normalizeMealTypes(["Main course"])).toEqual(["lunch", "dinner"]);
    });

    it("drops values that aren't a planner slot", () => {
        expect(normalizeMealTypes(["snacks", "Dessert"])).toEqual([]);
    });

    it("de-duplicates", () => {
        expect(normalizeMealTypes(["lunch", "Lunch", "brunch", "breakfast"])).toEqual(["breakfast", "lunch"]);
    });

    it("prefers a named slot over a generic main-meal category", () => {
        expect(normalizeMealTypes(["Dinner", "Main"])).toEqual(["dinner"]);
    });

    it("accepts a single string, undefined or junk", () => {
        expect(normalizeMealTypes("Lunch")).toEqual(["lunch"]);
        expect(normalizeMealTypes(undefined)).toEqual([]);
        expect(normalizeMealTypes([null, 3])).toEqual([]);
    });
});

describe("hasNoMealType", () => {
    it("is true for empty or unknown meal types", () => {
        expect(hasNoMealType([])).toBe(true);
        expect(hasNoMealType(undefined)).toBe(true);
        expect(hasNoMealType(["snacks"])).toBe(true);
        expect(hasNoMealType(["lunch"])).toBe(false);
    });
});

describe("mealTypeLabel", () => {
    it("capitalises", () => {
        expect(mealTypeLabel("dinner")).toBe("Dinner");
    });
});

describe("describeOccasion", () => {
    it("joins meals and people into one line", () => {
        expect(describeOccasion(["lunch", "dinner"], ["adult", "kids"])).toBe("Lunch and dinner, for adults and kids");
    });

    it("works with only one of them, or neither", () => {
        expect(describeOccasion(["Breakfast"])).toBe("Breakfast");
        expect(describeOccasion([], ["kids"])).toBe("For kids");
        expect(describeOccasion()).toBe("");
    });
});
