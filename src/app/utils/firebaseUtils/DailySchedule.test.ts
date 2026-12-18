import {describe, expect, it, vi} from "vitest";

vi.mock("@/app/config/firebase", () => ({db: {}, userScheduleCol: (uid: string) => `users/${uid}/dailySchedule`}));

const firestore = vi.hoisted(() => ({
    setDoc: vi.fn(async () => {}),
    doc: vi.fn((_db: unknown, col: string, id: string) => `${col}/${id}`),
    arrayUnion: vi.fn((...ids: string[]) => ({arrayUnion: ids})),
}));
vi.mock("firebase/firestore", () => ({...firestore, collection: vi.fn(), getDocs: vi.fn()}));

import {addRecipeToSlot, mapAllRecipesToSchedule} from "./DailySchedule";

describe("addRecipeToSlot", () => {
    it("appends the recipe to the slot with arrayUnion and merges", async () => {
        await addRecipeToSlot("friday", "dinner", "r1", "u1");
        expect(firestore.setDoc).toHaveBeenCalledWith(
            "users/u1/dailySchedule/friday",
            {weekday: "friday", dinner: {arrayUnion: ["r1"]}},
            {merge: true},
        );
    });
});

describe("mapAllRecipesToSchedule", () => {
    const recipes = [
        {recipeId: "a", name: "Oats"},
        {recipeId: "b", name: "Curry"},
    ];

    it("joins recipe ids to recipes and skips unknown ids", () => {
        const map = mapAllRecipesToSchedule(recipes, [
            {weekday: "monday", breakfast: ["a", "missing"], lunch: [], dinner: ["b"]},
        ]);
        expect(map.monday.breakfast.map(r => r.name)).toEqual(["Oats"]);
        expect(map.monday.dinner.map(r => r.name)).toEqual(["Curry"]);
        expect(map.sunday).toEqual({breakfast: [], lunch: [], dinner: []});
    });

    it("drops duplicate ids within a slot", () => {
        const map = mapAllRecipesToSchedule(recipes, [
            {weekday: "tuesday", breakfast: ["a", "a"], lunch: [], dinner: []},
        ]);
        expect(map.tuesday.breakfast).toHaveLength(1);
    });
});
