"use client";

import {useEffect} from "react";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";

const localDay = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
};

/** Tells the server, once a day, that the signed-in person used the app. Shown to the superadmin as a count of days. */
export default function ActivityPing() {
    const {user} = useAuth();

    useEffect(() => {
        if (!user) return;
        let sent: string | null = null;
        const ping = async () => {
            const day = localDay();
            const mark = `${user.uid} ${day}`;
            if (document.visibilityState !== "visible" || sent === mark) return;
            sent = mark;
            try {
                if (localStorage.getItem("activity-sent") === mark) return;
            } catch { /* storage is off: the server ignores repeats */ }
            try {
                const res = await fetch("/api/activity", {
                    method: "POST",
                    headers: {"Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}`},
                    body: JSON.stringify({day}),
                });
                if (res.ok) localStorage.setItem("activity-sent", mark);
            } catch { /* never worth interrupting anyone for */ }
        };
        ping();
        // An installed app can stay open for days
        document.addEventListener("visibilitychange", ping);
        return () => document.removeEventListener("visibilitychange", ping);
    }, [user]);

    return null;
}
