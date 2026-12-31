export const NUTRIENT_KEYS = ["calories", "protein", "carbohydrates", "fats", "fiber", "sugar"] as const;
export type NutrientKey = typeof NUTRIENT_KEYS[number];
export type Nutrients = Record<NutrientKey, number>;

export interface Food {
    fdcId: number;
    description: string;
    /** Per 100 g. */
    per100g: Nutrients;
    /** Household measures: label ("cup, chopped", "medium") and the grams in one of them. */
    portions: [string, number][];
}

/** foods.json row: fdcId, description, kcal, protein, carbs, fat, fibre, sugar, portions. */
export type FoodRow = [number, string, number, number, number, number, number, number, [string, number][]];
export interface FoodTable { source: string; foods: FoodRow[] }
