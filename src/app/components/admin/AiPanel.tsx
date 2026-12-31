"use client";

import React, {useState} from "react";
import Switch from "@/app/components/admin/Switch";
import {AI_MODELS} from "@/lib/ai/models";
import {AiChange, AiSettings, normalizeEmail} from "@/lib/ai/settings";
import {Person} from "@/lib/admin/people";

export default function AiPanel({ai, hasKey, people, busy, onChange}: {
    ai: AiSettings;
    hasKey: boolean;
    people: Person[];
    busy: boolean;
    /** Resolves true once saved. */
    onChange: (change: AiChange) => Promise<boolean>;
}) {
    const [text, setText] = useState("");
    const [invalid, setInvalid] = useState(false);
    const byEmail = new Map(people.map(p => [p.email, p]));

    const add = async () => {
        const email = normalizeEmail(text);
        setInvalid(!email);
        if (email && await onChange({email, allowed: true})) setText("");
    };

    return (
        <div className="space-y-9">
            <section className="rounded-3xl bg-surface-container-lowest p-5">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h2 className="font-headline text-xl font-bold">AI recipes</h2>
                        <p className="font-body text-sm text-on-surface-variant">
                            {ai.enabled ? "On for the people listed below." : "Off for everyone. The list below is kept."}
                        </p>
                    </div>
                    <Switch checked={ai.enabled} onChange={enabled => onChange({enabled})} disabled={busy} label="AI recipes"/>
                </div>
                {!hasKey && (
                    <p className="mt-4 rounded-2xl bg-error-container text-on-error-container px-4 py-3 font-body text-sm">
                        AI can’t run yet: the Anthropic key is missing. Add ANTHROPIC_API_KEY in Vercel, then redeploy.
                    </p>
                )}
            </section>

            <fieldset disabled={busy}>
                <legend className="font-headline text-2xl font-bold">Model</legend>
                <p className="mt-1 font-body text-on-surface-variant">All from Anthropic. Costs are estimates per recipe.</p>
                <div className="mt-4 space-y-2">
                    {AI_MODELS.map(m => (
                        <label key={m.id} className={`flex items-center gap-4 rounded-2xl px-5 py-4 cursor-pointer ${ai.model === m.id ? "bg-primary-fixed text-on-primary-fixed" : "bg-surface-container-lowest"}`}>
                            <input type="radio" name="model" checked={ai.model === m.id} onChange={() => onChange({model: m.id})} className="w-5 h-5 accent-primary"/>
                            <span className="flex-1">
                                <span className="block font-body font-semibold">{m.name}</span>
                                <span className="block font-body text-sm">{m.note}</span>
                            </span>
                            <span className="font-body text-sm">{m.cost}</span>
                        </label>
                    ))}
                </div>
            </fieldset>

            <section>
                <h2 className="font-headline text-2xl font-bold">Who can use AI</h2>
                <p className="mt-1 font-body text-on-surface-variant">You can add someone before they sign up. They need to confirm their email before AI works.</p>
                <form className="mt-4 flex gap-2" noValidate onSubmit={e => { e.preventDefault(); add(); }}>
                    <label htmlFor="ai-email" className="sr-only">Email to allow</label>
                    <input id="ai-email" type="email" inputMode="email" autoComplete="off" value={text} placeholder="name@example.com"
                        aria-invalid={invalid} aria-describedby={invalid ? "ai-email-error" : undefined}
                        onChange={e => { setText(e.target.value); setInvalid(false); }}
                        className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-surface-container font-body text-base outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant"/>
                    <button type="submit" disabled={busy || !text.trim()} className="pressable h-12 px-5 rounded-2xl bg-primary text-on-primary font-body font-semibold disabled:opacity-50">Add</button>
                </form>
                {invalid && <p id="ai-email-error" role="alert" className="mt-2 font-body text-sm text-error">Enter one full email address.</p>}
                {ai.allowed.length > 0 ? (
                    <ul className="mt-4 rounded-3xl bg-surface-container-lowest py-2">
                        {ai.allowed.map(email => {
                            const person = byEmail.get(email);
                            return (
                                <li key={email} className="pl-5 pr-2 py-1.5 flex items-center gap-2">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-body font-semibold leading-snug break-all">{email}</p>
                                        <p className="font-body text-sm text-on-surface-variant">
                                            {!person ? "Hasn’t signed up yet" : person.emailVerified ? person.name : `${person.name}, email not confirmed`}
                                        </p>
                                    </div>
                                    <button type="button" disabled={busy} onClick={() => onChange({email, allowed: false})} aria-label={`Remove ${email}`}
                                        className="pressable shrink-0 w-11 h-11 rounded-full text-on-surface-variant flex items-center justify-center disabled:opacity-50">
                                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p className="mt-4 font-body text-on-surface-variant">Nobody yet, so AI is hidden for everyone.</p>
                )}
            </section>
        </div>
    );
}
