import {useEffect, useState} from "react";
import {FoodIndex, loadFoodIndex} from "@/lib/nutrition/match";

let loaded: FoodIndex | null = null;

/**
 * The USDA food table, or null until it arrives. It waits for the browser to be
 * idle so it never slows a page down; pass `now` when someone is waiting for it.
 */
export function useFoodIndex(now = false): {index: FoodIndex | null; failed: boolean} {
    const [index, setIndex] = useState<FoodIndex | null>(loaded);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (index) return;
        let cancelled = false;
        const load = () => loadFoodIndex().then(
            next => { loaded = next; if (!cancelled) { setIndex(next); setFailed(false); } },
            e => { console.error("Error loading USDA data:", e); if (!cancelled) setFailed(true); },
        );
        // Safari has no requestIdleCallback
        const idle = !now && "requestIdleCallback" in window ? window.requestIdleCallback(load, {timeout: 4000}) : 0;
        const timer = idle ? 0 : window.setTimeout(load, now ? 0 : 1500);
        return () => {
            cancelled = true;
            if (idle) window.cancelIdleCallback(idle);
            window.clearTimeout(timer);
        };
    }, [index, now]);

    return {index, failed};
}
