"use client";

import React, {useState} from "react";
import {useRouter} from "next/navigation";
import {User} from "firebase/auth";
import {AiGate, AiScreen} from "@/app/components/ai/AiPage";
import {useTaste} from "@/app/components/ai/useTaste";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import {errorText} from "@/lib/ai/client";
import {TastePrefs} from "@/lib/ai/taste";

function Taste({user}: {user: User}) {
    const router = useRouter();
    const {prefs, facts, update, loading, failed} = useTaste(user.uid, true);
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);

    if (loading) return <LoaderComponent loading={true}/>;
    if (failed || !prefs) return (
        <AiScreen title="Your taste" back={() => router.back()}>
            <p role="alert" className="pt-4 font-body text-error">Couldn’t load your taste. Check your connection and open this page again.</p>
        </AiScreen>
    );

    const change = (next: Partial<TastePrefs>) => {
        setError(null);
        update({...prefs, ...next}).catch(e => setError(errorText(e)));
    };

    const add = () => {
        const have = new Set(prefs.never.map(n => n.toLowerCase()));
        const items = text.split(/[,\n]/).map(t => t.trim().slice(0, 40)).filter(t => t && !have.has(t.toLowerCase()) && have.add(t.toLowerCase()));
        setText("");
        if (items.length) change({never: [...prefs.never, ...items].slice(0, 30)});
    };

    return (
        <AiScreen title="Your taste" back={() => router.back()}>
            <div className="pt-2 space-y-8">
                {error && <p role="alert" className="font-body text-sm text-error">{error}</p>}
                <section className="space-y-4">
                    <header className="space-y-1.5">
                        <h1 className="font-headline text-[1.75rem] font-bold leading-tight">Never suggest</h1>
                        <p className="font-body text-on-surface-variant">AI leaves these out of every recipe and idea. It can still make mistakes, so check the ingredients if it’s an allergy.</p>
                    </header>
                    {prefs.never.length > 0 && (
                        <ul className="flex flex-wrap gap-2">
                            {prefs.never.map(n => (
                                <li key={n}>
                                    <button type="button" onClick={() => change({never: prefs.never.filter(x => x !== n)})} aria-label={`Allow ${n} again`}
                                        className="pop-in pressable min-h-11 pl-4 pr-3 rounded-full bg-secondary-fixed text-on-secondary-fixed font-body text-[15px] font-semibold flex items-center gap-1.5">
                                        {n}<span className="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); add(); }}>
                        <label htmlFor="never" className="sr-only">Add a food to never suggest</label>
                        <input id="never" value={text} maxLength={200} onChange={e => setText(e.target.value)} placeholder="Mushrooms, blue cheese"
                            className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-surface-container font-body text-base outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant"/>
                        <button type="submit" disabled={!text.trim()} aria-label="Add" className="pressable w-12 h-12 rounded-2xl bg-surface-container-high text-primary flex items-center justify-center disabled:opacity-50">
                            <span className="material-symbols-outlined" aria-hidden="true">add</span>
                        </button>
                    </form>
                </section>
                <section className="space-y-4">
                    <header className="space-y-1.5">
                        <h2 className="font-headline text-2xl font-bold">What it’s picked up so far</h2>
                        <p className="font-body text-on-surface-variant">
                            {!prefs.learning ? "Turned off. Dinner ideas don’t look at how you cook."
                                : facts.length ? "Used for dinner ideas. Remove anything that isn’t you."
                                    : "Nothing yet. Save a few recipes and plan some meals, and it will show up here."}
                        </p>
                    </header>
                    {facts.length > 0 && (
                        <ul className="rounded-3xl bg-surface-container-lowest py-2">
                            {facts.map(f => (
                                <li key={f.id} className="pl-4 pr-2 py-2 flex items-center gap-2">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-body font-semibold leading-snug">{f.text}</p>
                                        <p className="font-body text-sm text-on-surface-variant">{f.source}</p>
                                    </div>
                                    <button type="button" onClick={() => change({dismissed: [...prefs.dismissed, f.id]})} aria-label={`Remove: ${f.text}`}
                                        className="pressable w-11 h-11 rounded-full text-on-surface-variant flex items-center justify-center">
                                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <label className="flex items-center gap-4 rounded-2xl bg-surface-container-lowest px-4 py-4 cursor-pointer">
                        <span className="flex-1">
                            <span className="block font-body font-semibold">Learn from how I cook</span>
                            <span className="block font-body text-sm text-on-surface-variant">Uses your saved recipes and planner</span>
                        </span>
                        <input type="checkbox" checked={prefs.learning} onChange={e => change({learning: e.target.checked})} className="w-6 h-6 accent-primary"/>
                    </label>
                    {prefs.dismissed.length > 0 && prefs.learning && (
                        <button type="button" onClick={() => change({dismissed: []})} className="pressable h-11 px-5 rounded-full bg-surface-container-high font-body text-sm font-semibold">
                            Bring back what I removed
                        </button>
                    )}
                </section>
            </div>
        </AiScreen>
    );
}

export default function TastePage() {
    return <AiGate>{user => <Taste key={user.uid} user={user}/>}</AiGate>;
}
