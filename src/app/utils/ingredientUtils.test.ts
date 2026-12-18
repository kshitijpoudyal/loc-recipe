import {describe, expect, it} from "vitest";
import {formatIngredient, formatQuantity, joinAmount, rowsToIngredients, splitAmount} from "./ingredientUtils";

describe("splitAmount", () => {
    it("pulls a leading number into quantity", () => {
        expect(splitAmount("1.5 cups")).toEqual({quantity: 1.5, unit: "cups"});
        expect(splitAmount("2")).toEqual({quantity: 2, unit: ""});
        expect(splitAmount(" 500 g ")).toEqual({quantity: 500, unit: "g"});
        expect(splitAmount("200g")).toEqual({quantity: 200, unit: "g"});
    });

    it("parses fractions", () => {
        expect(splitAmount("½ tsp")).toEqual({quantity: 0.5, unit: "tsp"});
        expect(splitAmount("1/2 cup")).toEqual({quantity: 0.5, unit: "cup"});
        expect(splitAmount("1 1/2 cups")).toEqual({quantity: 1.5, unit: "cups"});
        expect(splitAmount("1½ cups")).toEqual({quantity: 1.5, unit: "cups"});
        expect(splitAmount("8 ½ ounces")).toEqual({quantity: 8.5, unit: "ounces"});
        expect(splitAmount("⅓ cup")).toEqual({quantity: 0.3333, unit: "cup"});
    });

    it("keeps text with no leading amount whole", () => {
        expect(splitAmount("a pinch")).toEqual({quantity: 0, unit: "a pinch"});
        expect(splitAmount("2-3 cloves")).toEqual({quantity: 0, unit: "2-3 cloves"});
        expect(splitAmount("1/0 cup")).toEqual({quantity: 0, unit: "1/0 cup"});
        expect(splitAmount("")).toEqual({quantity: 0, unit: ""});
    });

    it("round-trips through joinAmount", () => {
        for (const text of ["1.5 cups", "1 1/2 cups", "2", "½ tsp", "⅓ cup", "a pinch", "3 large", "0.4 kg"]) {
            expect(splitAmount(joinAmount(splitAmount(text)))).toEqual(splitAmount(text));
        }
    });
});

describe("formatQuantity", () => {
    it("shows common fractions as fraction characters", () => {
        expect(formatQuantity(0.25)).toBe("¼");
        expect(formatQuantity(1.5)).toBe("1½");
        expect(formatQuantity(0.3333)).toBe("⅓");
        expect(formatQuantity(2)).toBe("2");
        expect(formatQuantity(0.4)).toBe("0.4");
        expect(formatQuantity(0)).toBe("");
    });
});

describe("formatIngredient", () => {
    it("reads naturally with and without an amount", () => {
        expect(formatIngredient({name: "flour", quantity: 1.5, unit: "cups"})).toBe("1½ cups flour");
        expect(formatIngredient({name: "eggs", quantity: 2, unit: ""})).toBe("2 eggs");
        expect(formatIngredient({name: "salt, to taste", quantity: 0, unit: ""})).toBe("salt, to taste");
    });
});

describe("rowsToIngredients", () => {
    it("drops rows with no name and trims", () => {
        expect(rowsToIngredients([
            {qty: "2 cups", name: " flour "},
            {qty: "1", name: ""},
        ])).toEqual([{name: "flour", quantity: 2, unit: "cups"}]);
    });
});
