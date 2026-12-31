import {Recipe} from '@/app/data/DataInterface';

/** A recipe written by AI: everything the form needs, never an id, owner or photo. */
export type DraftRecipe = Required<Pick<Recipe, 'name' | 'prepTime' | 'cookTime' | 'servings' | 'mealType' | 'ingredients' | 'steps' | 'nutrition'>>
    & {aiGenerated: true};

export type ChatTurn =
    | {role: 'user'; text: string}
    | {role: 'assistant'; text: string; recipe?: DraftRecipe | null};

/** One of the user's or library's recipes, trimmed to what a suggestion needs. */
export interface LibraryItem {
    id: string;
    name: string;
    minutes?: number;
    ingredients?: string[];
}

export interface DishIdea {
    /** Set when this is a recipe the user already has. */
    recipeId: string | null;
    name: string;
    minutes: number;
    have: string[];
    missing: string[];
}

export interface RecipeChange {
    before: string;
    after: string;
    why: string;
}

export interface DinnerIdea {
    day: string;
    recipeId: string | null;
    name: string;
    minutes: number;
    why: string;
}

/** What each task takes and gives back. `avoid` is the user's "never suggest" list. */
export interface AiTasks {
    chat: {
        input: {messages: ChatTurn[]; avoid?: string[]};
        output: {reply: string; recipe: DraftRecipe | null};
    };
    'fridge-scan': {
        input: {image: string};
        output: {ingredients: string[]};
    };
    'fridge-dishes': {
        input: {ingredients: string[]; basics: boolean; library?: LibraryItem[]; exclude?: string[]; avoid?: string[]};
        output: {dishes: DishIdea[]};
    };
    remix: {
        input: {recipe: Recipe; changes: string[]; note?: string; avoid?: string[]};
        output: {recipe: DraftRecipe; changes: RecipeChange[]};
    };
    week: {
        input: {days: string[]; library?: LibraryItem[]; planned?: string[]; exclude?: string[]; taste?: string[]; avoid?: string[]};
        output: {dinners: DinnerIdea[]};
    };
}

export type AiTask = keyof AiTasks;

/** `verify`: the person is on the list but hasn't confirmed their email address yet. */
export type AiAccess = 'ready' | 'verify' | 'off';

export const BASICS = ['oil', 'salt', 'garlic', 'spices', 'rice', 'soy sauce'];

/** Longest text the person can send in one message, and the photo size limit (base64 characters). */
export const MAX_MESSAGE_CHARS = 1000;
export const MAX_IMAGE_CHARS = 3_000_000;
