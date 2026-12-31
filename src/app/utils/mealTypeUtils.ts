import {MealType} from "@/app/data/DataInterface";
import {MEAL_TYPES} from "@/app/data/ConstData";

// Words that recipe sites and older data use for one of our planner slots.
const SLOT_SYNONYMS: Record<string, MealType> = {
    breakfast: "breakfast",
    brunch: "breakfast",
    lunch: "lunch",
    dinner: "dinner",
    supper: "dinner",
};

// Generic "main meal" categories: used only when no specific slot is named,
// so ["Dinner", "Main"] stays dinner-only.
const MAIN_MEAL = new Set(["main", "mains", "main course", "main dish", "entree", "entrée"]);

/**
 * Turn whatever is stored or imported as a meal type ("Dinner", "brunch",
 * "Main course", "snacks", undefined) into the planner's slots. Values that
 * don't map to a slot are dropped, so the result may be empty.
 */
export function normalizeMealTypes(values: unknown): MealType[] {
    const list = Array.isArray(values) ? values : values == null ? [] : [values];
    const found = new Set<MealType>();
    let isMainMeal = false;
    for (const value of list) {
        const key = String(value ?? "").trim().toLowerCase();
        if (SLOT_SYNONYMS[key]) found.add(SLOT_SYNONYMS[key]);
        else if (MAIN_MEAL.has(key)) isMainMeal = true;
    }
    if (found.size === 0 && isMainMeal) {
        found.add("lunch");
        found.add("dinner");
    }
    // Keep the planner's slot order.
    return MEAL_TYPES.filter(m => found.has(m));
}

/** True when a recipe has no meal type that maps to a planner slot. */
export function hasNoMealType(mealType: unknown): boolean {
    return normalizeMealTypes(mealType).length === 0;
}

/** "breakfast" -> "Breakfast", matching the chip labels in the recipe forms. */
export function mealTypeLabel(mealType: string): string {
    return mealType.charAt(0).toUpperCase() + mealType.slice(1);
}

export const MEAL_TYPE_REQUIRED_MESSAGE =
    "Please choose at least one meal type (breakfast, lunch or dinner) so the recipe can be added to your plan.";

const AGE_GROUP_NAMES: Record<string, string> = {adult: "adults", adults: "adults", kid: "kids", kids: "kids"};

/** "Lunch and dinner, for adults and kids". Empty when the recipe has neither. */
export function describeOccasion(mealType?: string[], ageGroup?: string[]): string {
    const list = (values: string[] = []) => new Intl.ListFormat("en").format(values.map(v => v.trim().toLowerCase()).filter(Boolean));
    const meals = list(mealType);
    const people = list(ageGroup?.map(a => AGE_GROUP_NAMES[a.trim().toLowerCase()] ?? a));
    return mealTypeLabel([meals, people && `for ${people}`].filter(Boolean).join(", "));
}
