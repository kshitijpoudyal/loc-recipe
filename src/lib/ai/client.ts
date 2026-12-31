"use client";

import {useCallback, useEffect, useState} from "react";
import type {User} from "firebase/auth";
import {AiAccess, AiTask, AiTasks, DraftRecipe} from "./types";

/* ── Asking ── */

async function call(user: User, init: RequestInit): Promise<Response> {
    return fetch("/api/ai", {
        ...init,
        headers: {"Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}`},
    });
}

/** Run one AI task. Throws an Error whose message can be shown to the person. */
export async function askAi<T extends AiTask>(user: User, task: T, input: AiTasks[T]["input"]): Promise<AiTasks[T]["output"]> {
    let res: Response;
    try {
        res = await call(user, {method: "POST", body: JSON.stringify({task, input})});
    } catch {
        throw new Error("Couldn’t connect. Check your internet and try again.");
    }
    const data = await res.json().catch(() => null) as (AiTasks[T]["output"] & {error?: string}) | null;
    if (!res.ok || !data) throw new Error(data?.error ?? "That didn’t work this time. Please try again.");
    return data;
}

export const errorText = (e: unknown): string =>
    e instanceof Error && e.message ? e.message : "That didn’t work this time. Please try again.";

/* ── Whether AI is on for this person ── */

const known = new Map<string, AiAccess>();
const pending = new Map<string, Promise<AiAccess>>();

function checkAccess(user: User): Promise<AiAccess> {
    let check = pending.get(user.uid);
    if (!check) {
        check = call(user, {method: "GET"})
            .then(async res => {
                if (!res.ok) throw new Error(String(res.status));
                const {access} = await res.json() as {access: AiAccess};
                known.set(user.uid, access);
                return access;
            })
            // Not remembered, so the next page asks again
            .catch((): AiAccess => "off")
            .finally(() => pending.delete(user.uid));
        pending.set(user.uid, check);
    }
    return check;
}

/** Whether to show AI features. `loading` until the server has answered once. */
export function useAiAccess(user: User | null): {access: AiAccess | "loading"; recheck: () => Promise<AiAccess>} {
    const [result, setResult] = useState<{uid: string; access: AiAccess} | null>(null);

    const recheck = useCallback(async () => {
        if (!user) return "off" as const;
        const access = await checkAccess(user);
        setResult({uid: user.uid, access});
        return access;
    }, [user]);

    useEffect(() => {
        if (!user || known.has(user.uid)) return;
        let live = true;
        checkAccess(user).then(access => {
            if (live) setResult({uid: user.uid, access});
        });
        return () => { live = false; };
    }, [user]);

    if (!user) return {access: "off", recheck};
    return {access: known.get(user.uid) ?? (result?.uid === user.uid ? result.access : "loading"), recheck};
}

/* ── Handing a draft to the recipe form ── */

const DRAFT_KEY = "recipe-draft";

export function stashDraft(recipe: DraftRecipe) {
    try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(recipe));
    } catch { /* storage is off: the form simply opens empty */ }
}

/** The draft waiting for the form, once. */
export function takeDraft(): DraftRecipe | null {
    try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        sessionStorage.removeItem(DRAFT_KEY);
        return raw ? JSON.parse(raw) as DraftRecipe : null;
    } catch {
        return null;
    }
}

/* ── Photos ── */

const PHOTO_EDGE = 1280;

/** Shrink a photo on the device and return it as base64 JPEG, so uploads are small and cheap to read. */
export async function photoToBase64(file: File): Promise<string> {
    let bitmap: ImageBitmap;
    try {
        bitmap = await createImageBitmap(file, {imageOrientation: "from-image"});
    } catch {
        throw new Error("That photo couldn’t be opened. Try a JPG or PNG.");
    }
    const scale = Math.min(1, PHOTO_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const base64 = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
    if (!base64) throw new Error("That photo couldn’t be opened. Try another one.");
    return base64;
}
