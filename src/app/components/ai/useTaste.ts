"use client";

import {useCallback, useEffect, useMemo, useState} from "react";
import {DailySchedule} from "@/app/data/DataInterface";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import {fetchAllDailySchedules} from "@/app/utils/firebaseUtils/DailySchedule";
import {fetchTaste, saveTaste} from "@/app/utils/firebaseUtils/User";
import {activeFacts, tasteFacts, TastePrefs} from "@/lib/ai/taste";

/** The person's taste settings and, with `withPlan`, their week and what it says about them. */
export function useTaste(uid: string, withPlan = false) {
    const {recipes, loading: recipesLoading} = useRecipes();
    const [prefs, setPrefs] = useState<TastePrefs | null>(null);
    const [schedules, setSchedules] = useState<DailySchedule[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let live = true;
        Promise.all([fetchTaste(uid), withPlan ? fetchAllDailySchedules(uid) : []]).then(([taste, plan]) => {
            if (!live) return;
            setPrefs(taste);
            setSchedules(plan);
        }).catch(e => {
            console.error("Error loading taste:", e);
            if (live) setFailed(true);
        });
        return () => { live = false; };
    }, [uid, withPlan]);

    /** Shows the change at once and puts it back if it can't be saved. */
    const update = useCallback(async (next: TastePrefs) => {
        const before = prefs;
        setPrefs(next);
        try {
            await saveTaste(uid, next);
        } catch (e) {
            console.error("Error saving taste:", e);
            setPrefs(before);
            throw new Error("Couldn’t save that. Check your connection and try again.");
        }
    }, [prefs, uid]);

    const facts = useMemo(
        () => prefs && schedules ? activeFacts(tasteFacts(uid, recipes, schedules), prefs) : [],
        [uid, recipes, schedules, prefs],
    );

    return {prefs, facts, schedules, recipes, update, failed, loading: !failed && (!prefs || !schedules || recipesLoading)};
}
