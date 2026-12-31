import {addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch} from "firebase/firestore";
import {db, globalUserId, storage, userRecipeCol} from "@/app/config/firebase";
import {isAdminUser} from "@/app/config/roles";
import {getDownloadURL, ref, uploadBytes} from "firebase/storage";
import {Recipe} from "@/app/data/DataInterface";

/** One user's recipe documents exactly as stored (no display-name rewriting). */
export const fetchFromUser = async (userId: string): Promise<Recipe[]> => {
    const snapshot = await getDocs(collection(db, userRecipeCol(userId)));
    return snapshot.docs.map(d => ({recipeId: d.id, ...d.data()})) as Recipe[];
};

/** The author's own copy of each recipe someone else published. Only admins may read these. */
export const fetchAuthorCopies = async (library: Recipe[]): Promise<Recipe[]> => {
    const snapshots = await Promise.all(library
        .filter(r => r.createdBy && r.createdBy !== globalUserId)
        .map(r => getDoc(doc(db, userRecipeCol(r.createdBy!), r.recipeId!))));
    return snapshots.filter(s => s.exists()).map(s => ({recipeId: s.id, ...s.data()})) as Recipe[];
};

// Recipes authored by the global account are shown without an author
const hideGlobalAuthor = (r: Recipe): Recipe =>
    r.createdBy === globalUserId ? {...r, createdByName: undefined} : r;

export const fetchAllRecipes = async (userId?: string): Promise<Recipe[]> => {
    const globalRecipes = await fetchFromUser(globalUserId);
    if (!userId || userId === globalUserId) return globalRecipes.map(hideGlobalAuthor);
    const userRecipes = await fetchFromUser(userId);
    // Merge: user's own copy takes precedence over global (same recipeId)
    const map = new Map(globalRecipes.map(r => [r.recipeId!, r]));
    for (const r of userRecipes) {
        // An admin manages the library itself, so an old private copy mustn't hide the real one
        if (isAdminUser(userId) && map.has(r.recipeId!)) continue;
        map.set(r.recipeId!, r);
    }
    return Array.from(map.values()).map(hideGlobalAuthor);
};

export const findRecipeById = (_recipes: Recipe[], recipeId: string): Recipe | undefined => {
    return _recipes.find((recipe) => recipe.recipeId === recipeId);
};

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export const uploadImage = async (imageFile: File, userId: string) => {
    if (!ALLOWED_IMAGE_TYPES.includes(imageFile.type)) {
        throw new Error("Please choose a PNG, JPG, GIF or WebP image.");
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
        throw new Error("Images must be 10MB or smaller.");
    }
    // Unique per-user path so two uploads with the same file name never overwrite each other.
    const safeName = imageFile.name.replace(/[^\w.-]+/g, "_").slice(-80);
    const storageRef = ref(storage, `recipe/${userId}/${crypto.randomUUID()}-${safeName}`);
    const snapshot = await uploadBytes(storageRef, imageFile, {contentType: imageFile.type});
    return await getDownloadURL(snapshot.ref);
};

/** Save a new private recipe and return its id. */
export const addRecipeToFirebase = async (recipe: Recipe, userId: string): Promise<string> => {
    const data: Record<string, unknown> = {
        name: recipe.name,
        mealType: recipe.mealType,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        ageGroup: recipe.ageGroup,
        nutrition: recipe.nutrition,
        createdAt: new Date(),
        createdBy: userId,
        isPublic: false,
    };
    if (recipe.prepTime !== undefined) data.prepTime = recipe.prepTime;
    if (recipe.cookTime !== undefined) data.cookTime = recipe.cookTime;
    if (recipe.servings !== undefined) data.servings = recipe.servings;
    if (recipe.imageUrl !== undefined) data.imageUrl = recipe.imageUrl;
    if (recipe.createdByName !== undefined) data.createdByName = recipe.createdByName;
    if (recipe.aiGenerated) data.aiGenerated = true;
    return (await addDoc(collection(db, userRecipeCol(userId)), data)).id;
};

const buildRecipeData = (recipe: Recipe): Record<string, unknown> => {
    const data: Record<string, unknown> = {
        name: recipe.name,
        mealType: recipe.mealType,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        ageGroup: recipe.ageGroup,
        nutrition: recipe.nutrition,
        isPublic: recipe.isPublic ?? false,
        createdBy: recipe.createdBy,
    };
    if (recipe.createdByName !== undefined) data.createdByName = recipe.createdByName;
    if (recipe.prepTime !== undefined) data.prepTime = recipe.prepTime;
    if (recipe.cookTime !== undefined) data.cookTime = recipe.cookTime;
    if (recipe.servings !== undefined) data.servings = recipe.servings;
    if (recipe.imageUrl !== undefined) data.imageUrl = recipe.imageUrl;
    if (recipe.aiGenerated) data.aiGenerated = true;
    return data;
};

export const updateRecipeInFirebase = async (recipeId: string, recipe: Recipe) => {
    const ownerId = recipe.createdBy;
    if (!ownerId) throw new Error("Recipe has no createdBy — cannot update");
    const data = buildRecipeData(recipe);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await updateDoc(doc(db, userRecipeCol(ownerId), recipeId), data as any);
    // The library account's recipes are already in the library: rewriting them would drop their dates
    if (recipe.isPublic && ownerId !== globalUserId) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await setDoc(doc(db, userRecipeCol(globalUserId), recipeId), data as any);
    }
};

/** Change only the nutrition, on the owner's recipe and its shared-library copy together. */
export const updateRecipeNutrition = async (recipe: Recipe, nutrition: NonNullable<Recipe["nutrition"]>) => {
    const {recipeId, createdBy} = recipe;
    if (!recipeId || !createdBy) throw new Error("Recipe has no ID or owner: cannot update");
    const batch = writeBatch(db);
    batch.update(doc(db, userRecipeCol(createdBy), recipeId), {nutrition});
    if (recipe.isPublic && createdBy !== globalUserId) {
        batch.update(doc(db, userRecipeCol(globalUserId), recipeId), {nutrition});
    }
    await batch.commit();
};

export const toggleRecipePublic = async (recipe: Recipe): Promise<void> => {
    const {recipeId, createdBy} = recipe;
    if (!recipeId || !createdBy) return;
    // The library account's recipes *are* the library: unpublishing would delete them.
    if (createdBy === globalUserId) throw new Error("Library recipes are always public.");
    const newIsPublic = !recipe.isPublic;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await updateDoc(doc(db, userRecipeCol(createdBy), recipeId), {isPublic: newIsPublic} as any);
    if (newIsPublic) {
        const data = buildRecipeData({...recipe, isPublic: true});
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await setDoc(doc(db, userRecipeCol(globalUserId), recipeId), data as any);
    } else {
        await deleteDoc(doc(db, userRecipeCol(globalUserId), recipeId));
    }
};

export const deleteRecipeFromFirebase = async (recipeId: string, createdBy: string, isPublic?: boolean) => {
    await deleteDoc(doc(db, userRecipeCol(createdBy), recipeId));
    if (isPublic) {
        await deleteDoc(doc(db, userRecipeCol(globalUserId), recipeId));
    }
};
