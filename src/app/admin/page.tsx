"use client";

import React, {useCallback, useEffect, useState} from "react";
import {User} from "firebase/auth";
import {FloatingAlert} from "@/app/components/Alerts";
import AiPanel from "@/app/components/admin/AiPanel";
import PeoplePanel from "@/app/components/admin/PeoplePanel";
import {AuthenticationGate} from "@/app/components/AuthenticationGate";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import SlidingIndicator from "@/app/components/baseComponents/SlidingIndicator";
import {AdminData, fetchAdmin, saveAi, saveRole} from "@/lib/admin/client";
import {Person} from "@/lib/admin/people";
import {AiChange} from "@/lib/ai/settings";

const TABS = [{id: "people", label: "People"}, {id: "ai", label: "AI"}] as const;

const message = (e: unknown) => e instanceof Error ? e.message : "That didn’t work. Please try again.";

function Admin({user}: {user: User}) {
    const [tab, setTab] = useState<typeof TABS[number]["id"]>("people");
    const [data, setData] = useState<AdminData | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => fetchAdmin(user).then(
        next => { setData(next); setLoadError(null); },
        e => setLoadError(message(e)),
    ), [user]);
    useEffect(() => { load(); }, [load]);

    /** Save, and show the change only once the server has it. */
    const save = async (run: () => Promise<(d: AdminData) => AdminData>) => {
        setBusy(true);
        setSaveError(null);
        try {
            const apply = await run();
            setData(d => d && apply(d));
            return true;
        } catch (e) {
            setSaveError(message(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    const changeRole = (person: Person, role: "admin" | "user") => save(async () => {
        await saveRole(user, person.uid, role);
        return d => ({...d, people: d.people.map(p => p.uid === person.uid ? {...p, role} : p)});
    });

    const changeAi = (change: AiChange) => save(async () => {
        const ai = await saveAi(user, change);
        return d => ({...d, ai});
    });

    if (loadError) return (
        <div className="mt-8 space-y-4">
            <p role="alert" className="font-body text-error">{loadError}</p>
            <button type="button" onClick={() => { setLoadError(null); load(); }} className="pressable h-11 px-5 rounded-full bg-primary text-on-primary font-body font-semibold">Try again</button>
        </div>
    );
    if (!data) return <LoaderComponent loading={true}/>;

    return (
        <>
            <FloatingAlert message={saveError} type="error" onDismiss={() => setSaveError(null)}/>
            <div role="group" aria-label="Section" className="relative mt-6 mb-6 inline-flex rounded-full bg-surface-container p-1">
                <SlidingIndicator activeKey={tab} className="rounded-full bg-surface-container-lowest"/>
                {TABS.map(t => (
                    <button key={t.id} type="button" aria-pressed={tab === t.id} data-active={tab === t.id} onClick={() => setTab(t.id)}
                        className={`relative h-10 px-6 rounded-full font-body text-[15px] font-semibold ${tab === t.id ? "text-primary" : "text-on-surface-variant"}`}>
                        {t.label}
                    </button>
                ))}
            </div>
            {tab === "people" ? (
                <PeoplePanel people={data.people} countingSince={data.countingSince} allowed={data.ai.allowed} busy={busy}
                    onRole={changeRole} onAi={(email, allowed) => changeAi({email, allowed})}/>
            ) : (
                <AiPanel ai={data.ai} hasKey={data.hasAiKey} people={data.people} busy={busy} onChange={changeAi}/>
            )}
        </>
    );
}

export default function AdminPage() {
    const {user, role} = useAuth();
    return (
        <AuthenticationGate>
            <div className="max-w-3xl mx-auto rise-in">
                <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">Admin</h1>
                {user && role === "superadmin"
                    ? <Admin key={user.uid} user={user}/>
                    : <p className="mt-4 font-body text-on-surface-variant">Only the superadmin account can open this page.</p>}
            </div>
        </AuthenticationGate>
    );
}
