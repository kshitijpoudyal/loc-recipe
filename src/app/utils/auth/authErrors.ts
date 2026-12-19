// Turns Firebase Auth error codes into messages a visitor can act on.
// Never show raw codes or Firebase console hints to the public.

export type AuthAction = "login" | "register" | "reset" | "google";

export const authErrorCode = (err: unknown): string | undefined =>
    (err as { code?: string } | null)?.code;

export function authErrorMessage(err: unknown, action: AuthAction): string | null {
    const code = authErrorCode(err);
    switch (code) {
        // The person closed the Google window or opened a second one: not an error.
        case "auth/popup-closed-by-user":
        case "auth/cancelled-popup-request":
        case "auth/user-cancelled":
            return null;

        case "auth/invalid-credential":
        case "auth/invalid-login-credentials":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return action === "login"
                ? "Incorrect email or password. If you signed up with Google, use “Continue with Google” instead."
                : "Something went wrong. Please try again.";

        case "auth/invalid-email":
        case "auth/missing-email":
            return "Please enter a valid email address.";
        case "auth/missing-password":
            return "Please enter your password.";
        case "auth/email-already-in-use":
            return "An account with this email already exists. Try logging in, or reset your password.";
        case "auth/weak-password":
        case "auth/password-does-not-meet-requirements":
            return "That password is too weak. Use at least 8 characters with a mix of letters and numbers.";
        case "auth/user-disabled":
            return "This account has been disabled. Please contact support.";
        case "auth/too-many-requests":
            return action === "reset"
                ? "Too many requests. Please wait a few minutes before trying again."
                : "Too many attempts. Please wait a few minutes, or reset your password.";
        case "auth/network-request-failed":
            return "Can't reach the server. Check your internet connection and try again.";
        case "auth/account-exists-with-different-credential":
            return "An account already exists with this email. Log in with your email and password instead.";
        case "auth/popup-blocked":
            return "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.";
        case "auth/unauthorized-domain":
        case "auth/operation-not-allowed":
        case "auth/unauthorized-continue-uri":
        case "auth/invalid-continue-uri":
            return "This sign-in method isn't available right now. Please try again later.";
        case "auth/web-storage-unsupported":
            return "Your browser is blocking storage that sign-in needs. Turn off private browsing or allow cookies for this site.";
        default:
            switch (action) {
                case "register": return "We couldn't create your account. Please try again.";
                case "reset": return "We couldn't send the reset email. Please try again.";
                case "google": return "Google sign-in failed. Please try again.";
                default: return "We couldn't sign you in. Please try again.";
            }
    }
}

export const MIN_PASSWORD_LENGTH = 8;

/** Returns a message when the new password is not acceptable, otherwise null. */
export function validateNewPassword(password: string, confirm: string): string | null {
    if (password.length < MIN_PASSWORD_LENGTH) {
        return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return "Password must include at least one letter and one number.";
    }
    if (password !== confirm) return "Passwords do not match.";
    return null;
}
