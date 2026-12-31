export type UserRole = "superadmin" | "admin" | "user";

/** admin@recipe.kshitijstudio.com. Fixed here and in firestore.rules, so no page can add or remove one. */
export const SUPERADMIN_UID = "QNHVaWvVBSYQ6wRe0BeQZOIypE92";

/** The shared library's own account (globalUserId). Always a user. */
export const LIBRARY_UID = "fYuhY5ZiduetO4dt73VU1RElYiV2";

/**
 * Admins until the superadmin sets their role on /admin; from then on their
 * `roles/{uid}` document decides. Keep in step with isAdmin() in firestore.rules,
 * which is what enforces it.
 */
const FIRST_ADMINS = [
    "lE79xLcMwshBDsDWaNYm8qggMeY2", // Kshitij
    "bs9f5jWDdyNOc79nAYZReIAnSRg1", // Lochana
];

/** Someone's role, given what their `roles/{uid}` document says (undefined when there is none). */
export const roleOf = (uid?: string | null, stored?: unknown): UserRole => {
    if (!uid) return "user";
    if (uid === SUPERADMIN_UID) return "superadmin";
    if (stored === undefined) return FIRST_ADMINS.includes(uid) ? "admin" : "user";
    return stored === "admin" ? "admin" : "user";
};

/** May edit and delete every recipe, whoever wrote it. A superadmin can do everything an admin can. */
export const isAdminRole = (role: UserRole) => role !== "user";

export const canManageRecipe = (uid: string | undefined | null, role: UserRole, recipe: {createdBy?: string}) =>
    !!uid && !!recipe.createdBy && (recipe.createdBy === uid || isAdminRole(role));
