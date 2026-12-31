"use client";

import type {User} from "firebase/auth";
import type {AiChange, AiSettings} from "@/lib/ai/settings";
import type {Person} from "./people";

export interface AdminData {
    people: Person[];
    countingSince: string | null;
    ai: AiSettings;
    hasAiKey: boolean;
}

async function call<T>(user: User, path: string, method = "GET", body?: unknown): Promise<T> {
    let res: Response;
    try {
        res = await fetch(path, {
            method,
            headers: {"Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}`},
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new Error("Couldn’t connect. Check your internet and try again.");
    }
    const data = await res.json().catch(() => null) as (T & {error?: string}) | null;
    if (!res.ok || !data) throw new Error(data?.error ?? "That didn’t work. Please try again.");
    return data;
}

export const fetchAdmin = (user: User) => call<AdminData>(user, "/api/admin");
export const saveRole = (user: User, uid: string, role: "admin" | "user") => call(user, "/api/admin/roles", "PUT", {uid, role});
export const saveAi = (user: User, change: AiChange) => call<AiSettings>(user, "/api/admin/ai", "PATCH", change);
