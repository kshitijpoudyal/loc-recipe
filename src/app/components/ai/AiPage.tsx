"use client";

import React, {useEffect, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {sendEmailVerification, User} from "firebase/auth";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import Spinner from "@/app/components/baseComponents/Spinner";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";
import {useAiAccess} from "@/lib/ai/client";

function ConfirmEmail({user, recheck}: {user: User; recheck: () => Promise<string>}) {
    const [state, setState] = useState<"idle" | "busy" | "sent" | "failed" | "waiting">("idle");
    const send = async () => {
        setState("busy");
        try {
            await sendEmailVerification(user);
            setState("sent");
        } catch (e) {
            console.error("Couldn't send the confirmation email:", e);
            setState("failed");
        }
    };
    const check = async () => {
        setState("busy");
        if (await recheck() !== "ready") setState("waiting");
    };
    return (
        <div className="pt-8 space-y-5">
            <h1 className="font-headline text-3xl font-bold">Confirm your email first</h1>
            <p className="font-body text-on-surface-variant">AI recipes cost money to write, so they’re only for people on the kitchen’s list. Confirm that {user.email} is yours and you’re in.</p>
            <div className="flex flex-wrap gap-3">
                <button type="button" onClick={send} disabled={state === "busy"} className={primaryButton}>
                    {state === "busy" && <Spinner/>}Send me the email
                </button>
                <button type="button" onClick={check} disabled={state === "busy"} className={quietButton}>I’ve confirmed it</button>
            </div>
            <p role="status" className="font-body text-sm text-on-surface-variant min-h-5">
                {state === "sent" && "Sent. Open the link in it, then come back here."}
                {state === "failed" && "That didn’t send. Wait a minute and try again."}
                {state === "waiting" && "It isn’t confirmed yet. Open the link in the email, then try again."}
            </p>
        </div>
    );
}

export const primaryButton = "pressable lift h-12 px-6 rounded-full bg-primary text-on-primary font-body font-semibold flex items-center justify-center gap-2 disabled:opacity-60";
export const quietButton = "pressable h-12 px-6 rounded-full bg-surface-container-high text-on-surface font-body font-semibold flex items-center justify-center gap-2 disabled:opacity-60";

interface AiPageProps {
    /** Named in the bar at the top, next to the back button. */
    title?: string;
    /** Where back goes: a page, or a step within this one. */
    back?: string | (() => void);
    /** Fixed to the bottom of the screen, above the tab bar. */
    bar?: React.ReactNode;
    children: React.ReactNode;
}

/** Layout for the AI screens: a narrow column with a back row and an optional action bar. */
export function AiScreen({title, back, bar, children}: AiPageProps) {
    const backCss = "pressable w-11 h-11 -ml-2.5 rounded-full flex items-center justify-center text-on-surface hover:bg-on-surface/5";
    const arrow = <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>;
    return (
        <section className="pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-24 min-h-[100dvh] bg-background">
            <div className={`max-w-xl mx-auto px-5 ${bar ? "pb-28" : "pb-8"}`}>
                {title && (
                    <div className="h-14 flex items-center gap-1">
                        {typeof back === "function"
                            ? <button type="button" onClick={back} aria-label="Back" className={backCss}>{arrow}</button>
                            : back && <Link href={back} aria-label="Back" className={backCss}>{arrow}</Link>}
                        <span className="font-body font-semibold text-on-surface">{title}</span>
                    </div>
                )}
                {children}
            </div>
            {bar && (
                <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] md:bottom-0 z-30 material-chrome shadow-[0_-1px_0_rgba(24,29,20,0.08)]">
                    <div className="max-w-xl mx-auto px-5 py-3 flex items-center gap-2.5">{bar}</div>
                </div>
            )}
        </section>
    );
}

/**
 * Shows its children to signed-in people who may use AI, and says what to do to everyone else.
 * With `offTo`, people without AI are sent to that page instead.
 */
export function AiGate({children, offTo}: {children: (user: User) => React.ReactNode; offTo?: string}) {
    const router = useRouter();
    const {user, authLoading} = useAuth();
    const {access, recheck} = useAiAccess(user);

    useEffect(() => {
        if (!authLoading && !user) redirectToLogin(router);
        else if (user && access === "off" && offTo) router.replace(offTo);
    }, [router, user, authLoading, access, offTo]);

    if (authLoading || !user || access === "loading" || (access === "off" && offTo)) return <LoaderComponent loading={true}/>;
    if (access === "verify") return <AiScreen><ConfirmEmail user={user} recheck={recheck}/></AiScreen>;
    if (access === "off") return (
        <AiScreen>
            <div className="pt-8 space-y-5">
                <h1 className="font-headline text-3xl font-bold">AI recipes aren’t on for you yet</h1>
                <p className="font-body text-on-surface-variant">You can still write a recipe yourself or import one from a website.</p>
                <Link href="/add-recipe" className={`${primaryButton} w-fit`}>Add a recipe</Link>
            </div>
        </AiScreen>
    );
    return <>{children(user)}</>;
}

/** What people see while a recipe or an idea is being written. */
export function Thinking({label}: {label: string}) {
    return (
        <div role="status" className="fade-in flex items-center gap-3 py-2 text-on-surface-variant">
            <span className="text-primary flex"><Spinner/></span>
            <span className="font-body">{label}</span>
        </div>
    );
}
