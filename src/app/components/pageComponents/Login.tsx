"use client";
import React, {useState} from "react";
import Link from "next/link";
import {authenticateUser, signInWithGoogle} from "@/app/utils/firebaseUtils/User";
import {redirectAfterSignIn} from "@/app/utils/routerUtils/RouterUtils";
import {useRouter, useSearchParams} from "next/navigation";
import {safeNextPath} from "@/app/utils/auth/redirect";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import AuthShell, {AuthDivider, AuthError, AuthHeading, authInputCss, authLabelCss, authSubmitCss, GoogleButton} from "@/app/components/AuthShell";
import Spinner from "@/app/components/baseComponents/Spinner";
import {authErrorMessage} from "@/app/utils/auth/authErrors";

export const LoginComponent = () => {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    // Keep ?next= when switching between log in and sign up.
    const next = safeNextPath(useSearchParams().get("next"));
    const registerHref = next === "/" ? "/register" : `/register?next=${encodeURIComponent(next)}`;

    // A Google redirect sign-in that failed comes back here; show why until they try again.
    const {redirectError, clearRedirectError} = useAuth();
    const shownError = error || redirectError;

    const handleGoogleLogin = async () => {
        setLoading(true);
        setError("");
        clearRedirectError();
        try {
            const credential = await signInWithGoogle();
            if (credential) redirectAfterSignIn(router);
            // null: the page is navigating to Google for a redirect sign-in
        } catch (err: unknown) {
            console.error(err);
            const message = authErrorMessage(err, "google");
            if (message) setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);
        setError("");
        clearRedirectError();
        try {
            const userCredential = await authenticateUser(email.trim(), password);
            if (userCredential.user) redirectAfterSignIn(router);
        } catch (err: unknown) {
            console.error(err);
            setError(authErrorMessage(err, "login") ?? "");
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell quote="Cooking is an art, but dining is an experience. Welcome back to your personal atelier.">
            <AuthHeading title="Welcome Back">Sign in to rediscover your curated collection.</AuthHeading>
            <AuthError message={shownError}/>
            <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-2">
                    <label htmlFor="email" className={authLabelCss}>
                        Email Address
                    </label>
                    <input
                        id="email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="chef@lochurecipe.com"
                        className={authInputCss}
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <label htmlFor="password" className={authLabelCss}>
                            Password
                        </label>
                        <Link href="/forgot-password" transitionTypes={["nav-forward"]} className="text-xs font-label font-semibold text-primary hover:underline underline-offset-2">
                            Forgot password?
                        </Link>
                    </div>
                    <input
                        id="password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={authInputCss}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className={authSubmitCss}
                >
                    {loading && <Spinner/>}
                    {loading ? 'Signing in…' : 'Log In'}
                </button>
            </form>
            <AuthDivider>or continue with</AuthDivider>
            <GoogleButton onClick={handleGoogleLogin} disabled={loading}/>
            <p className="mt-10 text-center text-on-surface-variant font-body text-sm">
                Don&apos;t have an account?{' '}
                <Link href={registerHref} transitionTypes={["nav-forward"]} className="text-primary font-semibold hover:underline underline-offset-2">Create one</Link>
            </p>
        </AuthShell>
    );
};
