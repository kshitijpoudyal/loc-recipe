export type UserRole = "superadmin" | "admin" | "user";

/**
 * Everyone not listed here is a "user". Listed by account ID so no personal
 * email ends up in the code. Keep in step with isSuperadmin() and isAdmin() in
 * firestore.rules, which is what enforces it.
 */
const roles: Record<string, UserRole> = {
    "QNHVaWvVBSYQ6wRe0BeQZOIypE92": "superadmin", // admin@recipe.kshitijstudio.com
    "lE79xLcMwshBDsDWaNYm8qggMeY2": "admin", // Kshitij
    "bs9f5jWDdyNOc79nAYZReIAnSRg1": "admin", // Lochana
};

export const userRole = (uid?: string | null): UserRole => (uid && roles[uid]) || "user";

/** May edit and delete every recipe, whoever wrote it. A superadmin can do everything an admin can. */
export const isAdminUser = (uid?: string | null) => userRole(uid) !== "user";

export const canManageRecipe = (uid: string | undefined | null, recipe: {createdBy?: string}) =>
    !!uid && (recipe.createdBy === uid || (isAdminUser(uid) && !!recipe.createdBy));
