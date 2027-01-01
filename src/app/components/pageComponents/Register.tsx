"use client";
import React, {useState} from "react";
import Link from "next/link";
import {registerWithEmail, signInWithGoogle} from "@/app/utils/firebaseUtils/User";
import {redirectAfterSignIn} from "@/app/utils/routerUtils/RouterUtils";
import {useRouter, useSearchParams} from "next/navigation";
import {safeNextPath} from "@/app/utils/auth/redirect";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import AuthShell, {AuthDivider, AuthError, AuthHeading, authInputCss, authLabelCss, authSubmitCss, GoogleButton} from "@/app/components/AuthShell";
import Spinner from "@/app/components/baseComponents/Spinner";
import {authErrorMessage, MIN_PASSWORD_LENGTH, validateNewPassword} from "@/app/utils/auth/authErrors";

export const RegisterComponent = () => {
    const router = useRouter();
    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    // Keep ?next= when switching between log in and sign up.
    const next = safeNextPath(useSearchParams().get("next"));
    const loginHref = next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;

    // A Google redirect sign-in that failed comes back here; show why until they try again.
    const {redirectError, clearRedirectError} = useAuth();
    const shownError = error || redirectError;

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        const name = displayName.trim().replace(/\s+/g, " ");
        if (!name) {
            setError("Please enter your name.");
            return;
        }
        const passwordProblem = validateNewPassword(password, confirmPassword);
        if (passwordProblem) {
            setError(passwordProblem);
            return;
        }
        setLoading(true);
        setError("");
        clearRedirectError();
        try {
            await registerWithEmail(name, email.trim(), password);
            redirectAfterSignIn(router);
        } catch (err: unknown) {
            console.error(err);
            setError(authErrorMessage(err, "register") ?? "");
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleRegister = async () => {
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

    return (
        <AuthShell quote="Every great chef began with a single recipe. Start writing yours today.">
            <AuthHeading title="Begin Your Journey">Create your account and start curating your collection.</AuthHeading>
            <AuthError message={shownError}/>
            <GoogleButton onClick={handleGoogleRegister} disabled={loading}/>
            <AuthDivider>or with email</AuthDivider>
            <form onSubmit={handleRegister} className="space-y-5">
                <div className="space-y-2">
                    <label htmlFor="displayName" className={authLabelCss}>
                        Full Name
                    </label>
                    <input
                        id="displayName"
                        type="text"
                        required
                        autoComplete="name"
                        maxLength={80}
                        value={displayName}
                        onChange={e => setDisplayName(e.target.value)}
                        placeholder="Your name"
                        className={authInputCss}
                    />
                </div>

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
                    <label htmlFor="password" className={authLabelCss}>
                        Password
                    </label>
                    <input
                        id="password"
                        type="password"
                        required
                        autoComplete="new-password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={`Min. ${MIN_PASSWORD_LENGTH} characters, letters and numbers`}
                        className={authInputCss}
                    />
                </div>

                <div className="space-y-2">
                    <label htmlFor="confirmPassword" className={authLabelCss}>
                        Confirm Password
                    </label>
                    <input
                        id="confirmPassword"
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${authInputCss} ${confirmPassword && confirmPassword !== password ? '!ring-2 !ring-error/40' : ''}`}
                    />
                </div>

                <button
                    type="submit"
                    data-count="Create account"
                    disabled={loading}
                    className={authSubmitCss}
                >
                    {loading && <Spinner/>}
                    {loading ? 'Creating account…' : 'Create Account'}
                </button>
            </form>
            <p className="mt-10 text-center text-on-surface-variant font-body text-sm">
                Already have an account?{' '}
                <Link href={loginHref} transitionTypes={["nav-back"]} className="text-primary font-semibold hover:underline underline-offset-2">Sign in</Link>
            </p>
        </AuthShell>
    );
};
