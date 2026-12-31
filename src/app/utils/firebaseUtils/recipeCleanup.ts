import {doc, DocumentData, writeBatch} from "firebase/firestore";
import {db, globalUserId, userRecipeCol} from "@/app/config/firebase";
import {isAdminUser} from "@/app/config/roles";
import {Recipe} from "@/app/data/DataInterface";
import {LIBRARY_RECIPE_NAME} from "@/app/data/libraryRecipes";

/** Recipe fields the cleanup may rewrite. Image, ownership and dates are left alone. */
export const CLEANUP_FIELDS = [
    "name", "prepTime", "cookTime", "servings", "mealType",
    "ageGroup", "ingredients", "steps", "nutrition",
] as const;

export interface CleanupPlan {
    recipeId: string;
    name: string;
    /** The stored document, for the backup and the before/after view. */
    current: Recipe;
    /** Field name -> new value, only for fields that actually change. */
    changes: DocumentData;
    /** Owner IDs of the recipe collections to write (`users/{id}/recipe/{recipeId}`). */
    targets: string[];
    /** Null when the signed-in user may apply it, otherwise why not. */
    blockedReason: string | null;
}

// Firestore returns map keys in any order, so compare with sorted keys.
function stable(value: unknown): string {
    return JSON.stringify(value, (_key, v) =>
        v && typeof v === "object" && !Array.isArray(v)
            ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
            : v
    );
}

/** Which fields of `current` differ from the reviewed `fix`, with their new values. */
export function diffRecipe(current: Recipe, fix: Recipe): DocumentData {
    const changes: DocumentData = {};
    for (const field of CLEANUP_FIELDS) {
        if (fix[field] !== undefined && stable(current[field]) !== stable(fix[field])) {
            changes[field] = fix[field];
        }
    }
    // Library-owned recipes should show the library's name, never an email.
    if (current.createdBy === globalUserId && current.createdByName !== LIBRARY_RECIPE_NAME) {
        changes.createdByName = LIBRARY_RECIPE_NAME;
    }
    return changes;
}

/**
 * Compare the stored recipes with the reviewed fixes.
 * `library` is the raw shared-library collection; `own` is the signed-in
 * user's raw recipe collection (empty for the library account itself).
 * For an admin, `authorCopies` are the originals of recipes others published.
 */
export function planCleanup(library: Recipe[], own: Recipe[], fixes: Recipe[], uid: string, authorCopies: Recipe[] = []): CleanupPlan[] {
    const byId = (recipes: Recipe[]) => new Map(recipes.map(r => [r.recipeId!, r]));
    const libraryById = byId(library), ownById = byId(own), authorById = byId(authorCopies);
    const admin = isAdminUser(uid);
    const plans: CleanupPlan[] = [];

    for (const fix of fixes) {
        const id = fix.recipeId!;
        const ownCopy = ownById.get(id);
        const libraryCopy = libraryById.get(id);
        const authorCopy = authorById.get(id);
        // The author's own copy is the source of truth when there is one. An admin looks
        // after the library, so for them that comes before a private copy of theirs.
        const current = admin ? libraryCopy ?? ownCopy : ownCopy ?? libraryCopy;
        if (!current) continue;

        // Every stored copy this person may change, by the collection it's in
        const copies = new Map<string, Recipe>();
        if (ownCopy && ownCopy.createdBy === uid) copies.set(uid, ownCopy);
        if (admin && authorCopy) copies.set(authorCopy.createdBy!, authorCopy);
        if (libraryCopy && (admin || libraryCopy.createdBy === uid)) copies.set(globalUserId, libraryCopy);

        const compared = copies.size > 0 ? [...copies.values()] : [current];
        const changes: DocumentData = Object.assign({}, ...compared.map(copy => diffRecipe(copy, fix)));
        if (Object.keys(changes).length === 0) continue;

        const blockedReason = copies.size > 0 ? null
            : current.createdBy === globalUserId
                ? "Sign in as an admin to apply this."
                : `Sign in as an admin or the recipe's author${current.createdByName ? ` (${current.createdByName})` : ""} to apply this.`;
        plans.push({recipeId: id, name: fix.name, current, changes, targets: [...copies.keys()], blockedReason});
    }
    return plans;
}

/**
 * Write the planned changes in one batch: the owner's document, plus the
 * shared-library copy of an author's published recipe. All or nothing.
 */
export async function applyCleanup(plans: CleanupPlan[]): Promise<number> {
    const batch = writeBatch(db);
    let count = 0;
    for (const plan of plans) {
        if (plan.blockedReason) continue;
        for (const owner of plan.targets) {
            batch.update(doc(db, userRecipeCol(owner), plan.recipeId), plan.changes);
        }
        count++;
    }
    if (count > 0) await batch.commit();
    return count;
}
