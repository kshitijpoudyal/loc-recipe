"use client";

import React, {useState} from "react";
import ConfirmDialog from "@/app/components/baseComponents/ConfirmDialog";
import Switch from "@/app/components/admin/Switch";
import {Person, PersonStatus, WINDOW_DAYS} from "@/lib/admin/people";

const STATUS: Record<PersonStatus, {label: string; className: string}> = {
    active: {label: "Active", className: "bg-primary-fixed text-on-primary-fixed"},
    quiet: {label: "Quiet", className: "bg-surface-container-high text-on-surface-variant"},
    disabled: {label: "Disabled", className: "bg-error-container text-on-error-container"},
};

const ROLE_NAMES = {superadmin: "Superadmin", admin: "Admin", user: "User"};

export const showDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {day: "numeric", month: "short", year: "numeric"});

function Fact({label, children}: {label: string; children: React.ReactNode}) {
    return (
        <div>
            <dt className="font-label text-xs text-on-surface-variant">{label}</dt>
            <dd className="font-body text-sm text-on-surface">{children}</dd>
        </div>
    );
}

function PersonCard({person, aiAllowed, busy, onRole, onAi}: {
    person: Person;
    aiAllowed: boolean;
    busy: boolean;
    onRole: () => void;
    onAi: (allowed: boolean) => void;
}) {
    const status = STATUS[person.status];
    const fixed = person.role === "superadmin" || person.isLibrary;
    return (
        <li className="rounded-3xl bg-surface-container-lowest p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="font-headline text-lg font-bold leading-snug break-words">{person.name}</h3>
                    {person.email && person.email !== person.name && (
                        <p className="font-body text-sm text-on-surface-variant break-all">{person.email}</p>
                    )}
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 font-label text-xs font-semibold ${status.className}`}>{status.label}</span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3">
                <Fact label="Last active">{person.lastActive ? showDate(person.lastActive) : "Never"}</Fact>
                <Fact label="Days used">{person.daysActive} of {WINDOW_DAYS}</Fact>
                <Fact label="Joined">{person.joined ? showDate(person.joined) : "Unknown"}</Fact>
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="flex items-center gap-3">
                    <p className="font-body text-[15px]">
                        <span className="font-semibold">{person.isLibrary ? "Shared library account" : ROLE_NAMES[person.role]}</span>
                    </p>
                    {!fixed && (
                        <button type="button" onClick={onRole} disabled={busy}
                            className="pressable h-11 px-4 rounded-full bg-surface-container-high font-body text-sm font-semibold disabled:opacity-50">
                            {person.role === "admin" ? "Make a user" : "Make an admin"}
                        </button>
                    )}
                </div>
                {person.email && !person.isLibrary && (
                    <div className="ml-auto flex items-center gap-3">
                        <span className="font-body text-[15px]">
                            Can use AI
                            {aiAllowed && !person.emailVerified && (
                                <span className="block text-xs text-on-surface-variant">Must confirm their email first</span>
                            )}
                        </span>
                        <Switch checked={aiAllowed} onChange={onAi} disabled={busy} label={`${person.name} can use AI`}/>
                    </div>
                )}
            </div>
        </li>
    );
}

export default function PeoplePanel({people, countingSince, allowed, busy, onRole, onAi}: {
    people: Person[];
    countingSince: string | null;
    allowed: string[];
    busy: boolean;
    onRole: (person: Person, role: "admin" | "user") => void;
    onAi: (email: string, allowed: boolean) => void;
}) {
    const [changing, setChanging] = useState<Person | null>(null);
    const [asking, setAsking] = useState(false);
    const promoting = changing?.role === "user";

    return (
        <>
            <ConfirmDialog
                isOpen={asking}
                title={promoting ? "Make an admin?" : "Make a user?"}
                message={promoting
                    ? `${changing?.name} will be able to edit and delete every recipe, including private ones.`
                    : `${changing?.name} will only be able to manage their own recipes.`}
                confirmLabel={promoting ? "Make admin" : "Make user"}
                onCancel={() => setAsking(false)}
                onConfirm={() => {
                    setAsking(false);
                    if (changing) onRole(changing, promoting ? "admin" : "user");
                }}
            />
            <p className="font-body text-on-surface-variant">
                {people.length} {people.length === 1 ? "account" : "accounts"}. Active means used in the last {WINDOW_DAYS} days.{" "}
                {countingSince ? `Days used are counted from ${showDate(`${countingSince}T12:00:00Z`)}.` : "Days used start counting now."}
            </p>
            <ul className="mt-5 space-y-3">
                {people.map(p => (
                    <PersonCard
                        key={p.uid}
                        person={p}
                        busy={busy}
                        aiAllowed={!!p.email && allowed.includes(p.email)}
                        onRole={() => { setChanging(p); setAsking(true); }}
                        onAi={on => p.email && onAi(p.email, on)}
                    />
                ))}
            </ul>
        </>
    );
}
