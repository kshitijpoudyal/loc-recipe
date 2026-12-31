"use client";

import React from "react";
import Link from "next/link";
import {AiGate, AiScreen} from "@/app/components/ai/AiPage";

const AI_WAYS = [
    {href: "/create/fridge", icon: "kitchen", title: "Use what’s in my fridge", text: "Take a photo or type what you’ve got", css: "bg-primary text-on-primary"},
    {href: "/create/chat", icon: "chat_bubble", title: "Describe a craving", text: "Say what you feel like and get a recipe", css: "bg-primary-fixed text-on-primary-fixed"},
];

const OTHER_WAYS = [
    {href: "/add-recipe", icon: "edit_note", title: "Write or import a recipe"},
    {href: "/daily-schedule/taste", icon: "tune", title: "Your taste and foods to avoid"},
];

export default function CreatePage() {
    return (
        <AiGate offTo="/add-recipe">
            {() => (
                <AiScreen>
                    <div className="pt-6 space-y-8">
                        <header className="space-y-2">
                            <h1 className="font-headline text-[2rem] md:text-4xl font-bold leading-tight">What are we cooking?</h1>
                            <p className="font-body text-on-surface-variant">Get a recipe written for you, or add your own.</p>
                        </header>
                        <div className="space-y-3">
                            {AI_WAYS.map(way => (
                                <Link key={way.href} href={way.href} className={`pressable rounded-3xl p-5 flex items-center gap-4 ${way.css}`}>
                                    <span className="material-symbols-outlined !text-[34px]" aria-hidden="true">{way.icon}</span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-headline text-xl font-bold leading-tight">{way.title}</span>
                                        <span className="block mt-1 font-body text-sm">{way.text}</span>
                                    </span>
                                    <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                                </Link>
                            ))}
                        </div>
                        <div className="rounded-2xl bg-surface-container-lowest overflow-hidden divide-y divide-on-surface/5">
                            {OTHER_WAYS.map(way => (
                                <Link key={way.href} href={way.href} className="flex items-center gap-4 px-4 h-14 hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors">
                                    <span className="material-symbols-outlined text-primary" aria-hidden="true">{way.icon}</span>
                                    <span className="flex-1 font-body font-medium">{way.title}</span>
                                    <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                                </Link>
                            ))}
                        </div>
                    </div>
                </AiScreen>
            )}
        </AiGate>
    );
}
