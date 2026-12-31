export type Ingredients = {
    name: string;
    quantity: number;
    unit: string
}

export type WeekDay = {
    id: number;
    name: string;
    value: string;
};

export type MealType = "breakfast" | "lunch" | "dinner";

export type ErrorType = "success" | "error";

export interface Recipe {
    recipeId?: string; //autogenerate server side id
    name: string;
    prepTime?: number;
    cookTime?: number;
    servings?: number;
    mealType?: string[];
    ingredients?: Ingredients[];
    steps?: string[];
    ageGroup?: string[];
    nutrition?: {
        calories?: number;
        protein?: number; // in grams
        carbohydrates?: number; // in grams
        fats?: number; // in grams
        fiber?: number; // in grams
        sugar?: number; // in grams
    };
    imageUrl?: string,
    isPublic?: boolean,
    createdAt?: Date,
    createdBy?: string,
    createdByName?: string,
    aiGenerated?: boolean // written by AI, so readers are told to check it
}

export interface DailySchedule {
    scheduleId?: string, //autogenerate server side id
    weekday: string,
    breakfast: string[],
    lunch: string[],
    dinner: string[],
    createdBy?: string
}
