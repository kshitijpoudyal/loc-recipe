import {Recipe} from "@/app/data/DataInterface";
import {addRecipeToFirebase} from "@/app/utils/firebaseUtils/Recipe";
import {globalUserId} from "@/app/config/firebase";
import {LIBRARY_RECIPES} from "@/app/data/libraryRecipes";

// The starter recipes, taken from the reviewed library data so seeding never
// brings back old mistakes. Imported recipes (with other sites' images) are left out.
const SEEDED_NAMES = new Set([
    "Banana Bread", "Mac & Cheese", "Chicken Curry", "Vegetable Stir Fry",
    "Spaghetti Aglio e Olio", "Chocolate Chip Cookies", "Grilled Cheese Sandwich",
    "Tomato Soup", "Scrambled Eggs", "Veggie Wrap", "Fruit Salad",
]);

const caesarSalad: Recipe = {
    name: "Caesar Salad",
    prepTime: 15,
    cookTime: 0,
    servings: 2,
    mealType: ["lunch", "dinner"],
    ageGroup: ["adult"],
    ingredients: [
        {name: "romaine lettuce", quantity: 1, unit: "head"},
        {name: "croutons", quantity: 50, unit: "g"},
        {name: "parmesan cheese, grated", quantity: 30, unit: "g"},
        {name: "Caesar dressing", quantity: 60, unit: "ml"},
    ],
    steps: [
        "Wash and chop the lettuce.",
        "Toss the lettuce with the Caesar dressing.",
        "Add the croutons and sprinkle the parmesan on top.",
        "Serve immediately.",
    ],
    nutrition: {calories: 365, protein: 12, carbohydrates: 25, fats: 25, fiber: 6},
    imageUrl: "https://firebasestorage.googleapis.com/v0/b/loc-recipe.firebasestorage.app/o/recipe%2Fcaesar_salad.webp?alt=media&token=26f96a84-c132-4caf-88ca-7ab27c3efff2",
};

export const mockRecipes: Recipe[] = [
    ...LIBRARY_RECIPES
        .filter(r => SEEDED_NAMES.has(r.name))
        // recipeId is ignored when adding, so Firestore assigns new IDs.
        .map(r => ({...r, createdByName: "Lochu's Recipe"})),
    caesarSalad,
];

// Function to save recipes to Firebase
export const addMockRecipesToFirebase = async () => {
    for (const recipe of mockRecipes) {
        await addRecipeToFirebase({...recipe, createdByName: "Lochu's Recipe"}, globalUserId);
    }
};
