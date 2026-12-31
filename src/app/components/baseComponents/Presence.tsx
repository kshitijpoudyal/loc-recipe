"use client";

import React, {useState} from "react";

interface PresenceProps {
    show: boolean;
    children: React.ReactNode;
    /** `collapse` opens and closes its height, so what's below glides; `toast` drops in from above. */
    variant?: "collapse" | "toast" | "pop";
    className?: string;
}

/** Keeps its children on screen long enough to animate out. Styles live in globals.css. */
export default function Presence({show, children, variant = "collapse", className = ""}: PresenceProps) {
    const [mounted, setMounted] = useState(show);
    // What was last shown: by the time `show` is false, the caller's message is usually gone
    const [last, setLast] = useState(children);

    if (show && !mounted) setMounted(true);
    if (show && last !== children) setLast(children);
    if (!show && !mounted) return null;

    return (
        <div
            data-state={show ? "open" : "closed"}
            inert={!show}
            className={`presence-${variant} ${className}`}
            onAnimationEnd={e => {
                if (e.target === e.currentTarget && !show) setMounted(false);
            }}
        >
            {variant === "collapse" ? <div className="min-h-0 overflow-hidden">{show ? children : last}</div> : show ? children : last}
        </div>
    );
}
