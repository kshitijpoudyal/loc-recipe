import {AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {loginUrlFor, nextPathFromLocation} from "@/app/utils/auth/redirect";

export const redirectToHome = (router: AppRouterInstance) => {
    router.push("/");
};

/** Sends a signed-out visitor to log in, remembering the page they wanted. */
export const redirectToLogin = (router: AppRouterInstance) => {
    const current = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    router.replace(loginUrlFor(current));
};

/** After signing in, go back to the page that sent them to log in (or home). */
export const redirectAfterSignIn = (router: AppRouterInstance) => {
    router.replace(nextPathFromLocation());
};
