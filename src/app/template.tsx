import React, {ViewTransition} from "react";

// Remounts on every navigation, so each page fades in as the last one fades out. Moving between
// the sign-in pages has a direction (deeper / back), set with `transitionTypes` on their links.
export default function PageTransition({children}: {children: React.ReactNode}) {
    return (
        <ViewTransition
            default="none"
            enter={{"nav-forward": "nav-forward", "nav-back": "nav-back", default: "page"}}
            exit={{"nav-forward": "nav-forward", "nav-back": "nav-back", default: "page"}}
        >
            <div>{children}</div>
        </ViewTransition>
    );
}
