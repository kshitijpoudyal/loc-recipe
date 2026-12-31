"use client";

import React, {useId} from "react";
import {ART_LABELS, ARTS, ReelStep, ReelStyle, VESSELS} from "@/lib/reels/types";

export function TextField({label, value, onChange, hint}: {label: string; value: string; onChange: (v: string) => void; hint?: string}) {
    return (
        <label className="block">
            <span className="block mb-1 px-1 font-label text-[13px] font-medium text-on-surface-variant">{label}</span>
            <input
                type="text"
                value={value}
                maxLength={90}
                onChange={e => onChange(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-lowest text-on-surface font-body text-base focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {hint && <span className="block mt-1 px-1 font-label text-[13px] text-on-surface-variant">{hint}</span>}
        </label>
    );
}

export function FileButton({label, accept, busy, onFile}: {label: string; accept: string; busy?: boolean; onFile: (file: File) => void}) {
    return (
        <label className={`pressable relative h-11 px-4 rounded-xl bg-primary-fixed text-on-primary-fixed font-body text-[15px] font-semibold flex items-center justify-center gap-2 overflow-hidden focus-within:ring-2 focus-within:ring-primary ${busy ? "opacity-60" : "cursor-pointer"}`}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">photo_camera</span>
            {busy ? "Opening…" : label}
            <input
                type="file"
                accept={accept}
                disabled={busy}
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={e => {
                    const file = e.target.files?.[0];
                    // So picking the same file again still counts as a change
                    e.target.value = "";
                    if (file) onFile(file);
                }}
            />
        </label>
    );
}

interface StepEditorProps {
    step: ReelStep;
    /** Its number in the reel, or null when it's left out. */
    number: number | null;
    style: ReelStyle;
    open: boolean;
    hasMedia: boolean;
    mediaBusy: boolean;
    onOpen: () => void;
    onChange: (change: Partial<ReelStep>) => void;
    onMedia: (file: File) => void;
    onRemoveMedia: () => void;
}

export default function StepEditor({step, number, style, open, hasMedia, mediaBusy, onOpen, onChange, onMedia, onRemoveMedia}: StepEditorProps) {
    const id = useId();
    const arts = style === "pan" ? VESSELS : ARTS;
    return (
        <li className={`rounded-[1.25rem] transition-colors ${open ? "bg-surface-container-highest" : "bg-surface-container"}`}>
            <button
                type="button"
                onClick={onOpen}
                aria-expanded={open}
                aria-controls={id}
                className="w-full min-h-12 px-3 py-2 flex items-center gap-3 text-left"
            >
                <span
                    className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center font-headline font-bold text-[15px] text-on-secondary-fixed ${
                        number === null ? "bg-surface-dim" : open ? "bg-secondary-container" : "bg-secondary-fixed"
                    }`}
                    aria-hidden="true"
                >
                    {number ?? "–"}
                </span>
                <span className={`flex-1 font-body font-medium ${number === null ? "text-on-surface-variant line-through" : "text-on-surface"}`}>
                    {step.title || step.note || "No words"}
                </span>
                {number === null && <span className="font-label text-[13px] text-on-surface-variant">Left out</span>}
            </button>
            {open && (
                <div id={id} className="px-3 pb-3 space-y-3 fade-in">
                    <TextField label="Big line" value={step.title} onChange={title => onChange({title})}/>
                    <TextField label="Small line" value={step.note} onChange={note => onChange({note})}/>
                    {style !== "cards" && (
                        <label className="block">
                            <span className="block mb-1 px-1 font-label text-[13px] font-medium text-on-surface-variant">Drawing</span>
                            <select
                                value={step.art}
                                onChange={e => onChange({art: e.target.value as ReelStep["art"]})}
                                className="w-full h-11 px-3 rounded-xl bg-surface-container-lowest text-on-surface font-body text-base focus:outline-none focus:ring-2 focus:ring-primary/40"
                            >
                                {/* In the pan, things like garlic and cups are shown going into the current pan */}
                                {!(arts as readonly string[]).includes(step.art) && <option value={step.art}>Same as before</option>}
                                {arts.map(a => <option key={a} value={a}>{ART_LABELS[a]}</option>)}
                            </select>
                        </label>
                    )}
                    {style === "cards" && (
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <FileButton label={hasMedia ? "Change photo or clip" : "Use my photo or clip"} accept="image/*,video/*" busy={mediaBusy} onFile={onMedia}/>
                            </div>
                            {hasMedia && (
                                <button type="button" onClick={onRemoveMedia} className="pressable h-11 px-4 rounded-xl bg-on-surface/5 font-body text-[15px] font-semibold text-on-surface">
                                    Remove
                                </button>
                            )}
                        </div>
                    )}
                    <label className="flex items-center gap-3 min-h-11 px-1 font-body text-[15px] text-on-surface cursor-pointer">
                        <input type="checkbox" checked={step.included} onChange={e => onChange({included: e.target.checked})} className="w-5 h-5"/>
                        Show this step
                    </label>
                    <p className="px-1 font-body text-sm leading-relaxed text-on-surface-variant">
                        <span className="font-semibold">In the recipe:</span> {step.source}
                    </p>
                </div>
            )}
        </li>
    );
}
