"use client";
import React, { useState } from "react";
import Link from "next/link";
import { sendPasswordReset } from "@/app/utils/firebaseUtils/User";
import AuthShell, {AuthError, AuthHeading, authInputCss, authLabelCss, authSubmitCss} from "@/app/components/AuthShell";
import Spinner from "@/app/components/baseComponents/Spinner";
import { authErrorCode, authErrorMessage } from "@/app/utils/auth/authErrors";

export const ForgotPasswordComponent = () => {
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [sent, setSent] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        const address = email.trim();
        setLoading(true);
        setError("");
        try {
            await sendPasswordReset(address);
            setEmail(address);
            setSent(true);
        } catch (err: unknown) {
            console.error(err);
            // Don't reveal whether an account exists for this address: show the
            // same confirmation either way.
            if (authErrorCode(err) === "auth/user-not-found") {
                setEmail(address);
                setSent(true);
            } else {
                setError(authErrorMessage(err, "reset") ?? "");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell quote="A great chef never forgets their passion — only sometimes their password.">
            {!sent ? (
                <>
                    <AuthHeading title="Reset Password">Enter your email and we&apos;ll send you a reset link.</AuthHeading>
                    <AuthError message={error}/>
                    <form onSubmit={handleSubmit} className="space-y-6">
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

                        <button
                            type="submit"
                            disabled={loading}
                            className={authSubmitCss}
                        >
                            {loading && <Spinner/>}
                            {loading ? 'Sending…' : 'Send Reset Link'}
                        </button>
                    </form>
                </>
            ) : (
                <div className="text-center rise-in">
                    <div className="pop-in w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                        <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                        </svg>
                    </div>
                    <h1 className="font-headline text-3xl text-on-surface mb-3">Check your inbox</h1>
                    <p className="text-on-surface-variant font-body mb-2" role="status">
                        If an account exists for
                    </p>
                    <p className="font-label font-semibold text-primary mb-2 break-all">{email}</p>
                    <p className="text-on-surface-variant font-body mb-8">
                        you&apos;ll get an email with a link to choose a new password. The link expires in one hour.
                    </p>
                    <p className="text-on-surface-variant font-body text-sm">
                        Didn&apos;t receive it? Check your spam folder or{' '}
                        <button
                            type="button"
                            onClick={() => { setSent(false); setError(""); }}
                            className="text-primary font-semibold hover:underline"
                        >
                            try again
                        </button>.
                    </p>
                </div>
            )}
            <p className="mt-10 text-center">
                <Link href="/login" transitionTypes={["nav-back"]} className="text-on-surface-variant font-body text-sm hover:text-primary transition-colors">
                    ← Back to login
                </Link>
            </p>
        </AuthShell>
    );
};
