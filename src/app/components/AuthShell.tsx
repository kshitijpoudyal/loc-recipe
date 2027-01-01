"use client";

import React from "react";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import Presence from "@/app/components/baseComponents/Presence";

const FOOD_IMAGE = "https://lh3.googleusercontent.com/aida-public/AB6AXuCS7sWIF0nfANvtJt-8lT3AM9mywADn4Hi9vY9pCdm42b_iLQr6WY_p1nehrLuTnmFsZPgEXzVp_ib4QBtZ33QlHRX-VEkLujb8P4LEaOqQhzdbNs8vqdjqbYWp_CfpvmUMub1uEYjWm9qU24Sn-Npw9KF_d4izA6Snvim3PVBTXcHmH-re8p5ntO-L1TlgQUNd_T94jrNZhRwRxObgkeVJDHN-bsfrjL0sehqJwVIA928C-rMlFwNb_ps74jMLNmlhEjardoBw9htb";

export const authInputCss = "w-full bg-surface-container-low border-none rounded-xl py-4 px-4 text-on-surface placeholder:text-on-surface-variant/60 focus:ring-2 focus:ring-primary/40 focus:bg-surface-container transition-[background-color,box-shadow] duration-200 outline-none";
export const authLabelCss = "font-label text-sm font-semibold uppercase tracking-wider text-on-surface/70 block";
export const authSubmitCss = "pressable lift w-full flex items-center justify-center gap-2.5 hero-gradient text-on-primary font-label font-semibold py-4 rounded-full shadow-lg shadow-primary/20 text-lg disabled:opacity-60 disabled:cursor-not-allowed";

/** The two-panel frame shared by log in, sign up and password reset. */
export default function AuthShell({quote, children}: {quote: string; children: React.ReactNode}) {
    return (
        <div className="min-h-[100dvh] bg-surface flex items-center justify-center md:px-8 md:pt-24 md:pb-8">
            <div className="w-full max-w-[1440px] min-h-[100dvh] md:min-h-[min(50rem,calc(100dvh-8rem))] bg-surface-container-low md:rounded-3xl overflow-hidden flex flex-col md:flex-row md:shadow-2xl md:shadow-on-surface/5">
                {/* Left: visual panel */}
                <section className="relative hidden md:flex md:w-1/2 lg:w-3/5 items-center justify-center overflow-hidden bg-surface-container-highest">
                    <RecipeImage src={FOOD_IMAGE} fill loading="eager" sizes="60vw" iconClass="!hidden" className="object-cover"/>
                    <div className="absolute inset-0 bg-gradient-to-t from-on-surface/40 to-transparent"/>
                    <div className="relative z-10 p-10 rounded-3xl max-w-md mx-8 bg-surface/80 backdrop-blur-xl rise-in">
                        <span className="font-label text-xs uppercase tracking-widest text-primary font-semibold mb-4 block">
                            The Culinary Curator
                        </span>
                        <p className="font-headline text-4xl lg:text-5xl text-on-surface mb-6 leading-tight tracking-[-0.02em]">
                            Lochu&apos;s Recipe
                        </p>
                        <p className="font-headline text-xl italic text-on-surface/80 leading-relaxed">&quot;{quote}&quot;</p>
                        <div className="mt-8 flex items-center gap-3">
                            <div className="h-px w-12 bg-primary"/>
                            <span className="font-label text-sm text-primary uppercase font-medium">Est. 2024</span>
                        </div>
                    </div>
                </section>

                {/* Right: form */}
                <section className="w-full flex-1 md:flex-none md:w-1/2 lg:w-2/5 bg-surface-container-lowest flex flex-col justify-center px-6 sm:px-8 md:px-10 lg:px-16 xl:px-24 pt-[calc(3rem+env(safe-area-inset-top))] pb-12 md:py-12">
                    <div className="md:hidden mb-12 text-center">
                        <p className="font-headline text-3xl text-primary font-bold tracking-[-0.02em]">Lochu&apos;s Recipe</p>
                        <p className="font-label text-xs uppercase tracking-widest text-on-surface-variant mt-2">The Culinary Curator</p>
                    </div>
                    {children}
                </section>
            </div>
        </div>
    );
}

export function AuthHeading({title, children}: {title: string; children: React.ReactNode}) {
    return (
        <div className="mb-8">
            <h1 className="font-headline text-3xl text-on-surface mb-2">{title}</h1>
            <p className="text-on-surface-variant font-body">{children}</p>
        </div>
    );
}

export function AuthError({message}: {message?: string | null}) {
    return (
        <Presence show={!!message}>
            <div role="alert" key={message} className="shake mb-6 px-4 py-3 rounded-xl bg-error-container text-on-error-container text-sm font-label">
                {message}
            </div>
        </Presence>
    );
}

export function AuthDivider({children}: {children: React.ReactNode}) {
    return (
        <div className="my-8 flex items-center gap-4">
            <div className="h-px flex-1 bg-outline-variant/30"/>
            <span className="font-label text-xs uppercase tracking-widest text-on-surface-variant">{children}</span>
            <div className="h-px flex-1 bg-outline-variant/30"/>
        </div>
    );
}

export function GoogleButton({onClick, disabled}: {onClick: () => void; disabled: boolean}) {
    return (
        <button
            type="button"
            data-count="Continue with Google"
            onClick={onClick}
            disabled={disabled}
            className="pressable w-full flex items-center justify-center gap-3 h-12 px-4 ring-1 ring-inset ring-outline-variant/60 rounded-full hover:bg-surface-container-low font-body text-sm font-medium disabled:opacity-60"
        >
            <svg viewBox="0 0 24 24" className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
        </button>
    );
}
