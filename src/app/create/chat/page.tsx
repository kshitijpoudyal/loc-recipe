"use client";

import React, {useEffect, useRef, useState} from "react";
import {User} from "firebase/auth";
import {AiGate, AiScreen, Thinking} from "@/app/components/ai/AiPage";
import RecipeDraft from "@/app/components/ai/RecipeDraft";
import {fetchNeverList} from "@/app/utils/firebaseUtils/User";
import {askAi, errorText} from "@/lib/ai/client";
import {ChatTurn, MAX_MESSAGE_CHARS} from "@/lib/ai/types";

type Turn = ChatTurn & {savedId?: string};

const STARTERS = ["A packed lunch that’s good cold", "Something the kids can help make", "Nepali comfort food without deep frying"];
const CHANGES = ["Spicier", "Just for two", "Quicker", "Something else"];

const storageKey = (uid: string) => `ai-chat-${uid}`;

function loadTurns(uid: string): Turn[] {
    try {
        const turns = JSON.parse(sessionStorage.getItem(storageKey(uid)) ?? "[]") as Turn[];
        return Array.isArray(turns) ? turns : [];
    } catch {
        return [];
    }
}

function Chat({user}: {user: User}) {
    // Kept for the browser session, so a refresh or a trip to the edit form doesn't lose a paid-for recipe
    const [turns, setTurns] = useState<Turn[]>(() => loadTurns(user.uid));
    const [text, setText] = useState("");
    const [asking, setAsking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [openAt, setOpenAt] = useState<number | null>(null);
    const endRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        try {
            sessionStorage.setItem(storageKey(user.uid), JSON.stringify(turns.slice(-20)));
        } catch { /* storage is off: the chat lasts as long as the page */ }
    }, [turns, user.uid]);

    useEffect(() => {
        if (openAt === null && (turns.length || asking)) endRef.current?.scrollIntoView({block: "end", behavior: "smooth"});
    }, [turns.length, asking, openAt]);

    const send = async (message: string) => {
        const said = message.trim();
        if (!said || asking) return;
        const before = turns;
        const next: Turn[] = [...before, {role: "user", text: said}];
        setTurns(next);
        setText("");
        setError(null);
        setAsking(true);
        try {
            const avoid = await fetchNeverList(user.uid);
            const {reply, recipe} = await askAi(user, "chat", {messages: next, avoid});
            setTurns([...next, {role: "assistant", text: reply, recipe}]);
        } catch (e) {
            // Put the words back in the box, ready to send again
            setTurns(before);
            setText(said);
            setError(errorText(e));
        } finally {
            setAsking(false);
        }
    };

    const open = openAt === null ? null : turns[openAt];
    if (open?.role === "assistant" && open.recipe) {
        return (
            <RecipeDraft
                recipe={open.recipe}
                user={user}
                savedId={open.savedId}
                onSaved={id => setTurns(list => list.map((t, i) => i === openAt ? {...t, savedId: id} : t))}
                onBack={() => setOpenAt(null)}
            />
        );
    }

    const hasRecipe = turns.some(t => t.role === "assistant" && t.recipe);
    const composer = (
        <form className="flex-1 flex items-end gap-2" onSubmit={e => { e.preventDefault(); send(text); }}>
            <label htmlFor="craving" className="sr-only">Message</label>
            <textarea
                id="craving"
                rows={text.length > 38 ? 2 : 1}
                value={text}
                maxLength={MAX_MESSAGE_CHARS}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        send(text);
                    }
                }}
                placeholder={hasRecipe ? "Ask for a change" : "Cosy lentils in 30 minutes"}
                className="flex-1 min-w-0 resize-none rounded-3xl bg-surface-container-high px-5 py-3 font-body text-base leading-6 outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant"
            />
            <button type="submit" disabled={asking || !text.trim()} aria-label="Send" className="pressable w-12 h-12 flex-shrink-0 rounded-full bg-primary text-on-primary flex items-center justify-center disabled:opacity-40">
                <span className="material-symbols-outlined" aria-hidden="true">arrow_upward</span>
            </button>
        </form>
    );

    return (
        <AiScreen title="Describe a craving" back="/create" bar={composer}>
            {turns.length === 0 ? (
                <div className="pt-10 space-y-7">
                    <header className="space-y-2">
                        <h1 className="font-headline text-[2.125rem] font-bold leading-[1.1] text-balance">What do you feel like eating?</h1>
                        <p className="font-body text-on-surface-variant">Mention time, people or anything to avoid.</p>
                    </header>
                    <div className="space-y-2.5">
                        {STARTERS.map(s => (
                            <button key={s} type="button" onClick={() => send(s)} className="pressable w-full min-h-14 px-5 py-3 rounded-2xl bg-surface-container-lowest text-left font-body">{s}</button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="pt-3 space-y-5" role="log" aria-label="Conversation">
                    {turns.map((turn, i) => turn.role === "user" ? (
                        <p key={i} className="ml-auto w-fit max-w-[80%] px-4 py-3 rounded-[22px] rounded-br-md bg-primary text-on-primary font-body leading-relaxed break-words">{turn.text}</p>
                    ) : (
                        <div key={i} className="rise-in space-y-4">
                            {turn.text && <p className="font-body leading-relaxed">{turn.text}</p>}
                            {turn.recipe && (
                                <button type="button" onClick={() => { setOpenAt(i); window.scrollTo(0, 0); }} className="pressable w-full text-left rounded-3xl overflow-hidden bg-surface-container-lowest flex flex-col">
                                    <span className="h-24 bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center">
                                        <span className="material-symbols-outlined !text-[52px]" aria-hidden="true">skillet</span>
                                    </span>
                                    <span className="p-5 flex flex-col gap-2">
                                        <span className="font-headline text-xl font-bold leading-tight">{turn.recipe.name}</span>
                                        <span className="font-body text-sm text-on-surface-variant">
                                            {turn.recipe.prepTime + turn.recipe.cookTime} min · serves {turn.recipe.servings} · {turn.recipe.ingredients.length} ingredients
                                        </span>
                                        <span className="pt-1 font-body font-semibold text-primary flex items-center gap-1.5">
                                            {turn.savedId ? "Saved. Open it again" : "Open the recipe"}
                                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                                        </span>
                                    </span>
                                </button>
                            )}
                        </div>
                    ))}
                    {asking && <Thinking label={hasRecipe ? "Making the change…" : "Writing your recipe…"}/>}
                    {!asking && hasRecipe && (
                        <div className="space-y-3">
                            <p className="font-body text-[15px] font-semibold">Want to change it?</p>
                            <div className="flex flex-wrap gap-2">
                                {CHANGES.map(c => (
                                    <button key={c} type="button" onClick={() => send(c)} className="pressable h-11 px-4 rounded-full bg-surface-container-high font-body text-sm font-semibold">{c}</button>
                                ))}
                                <button type="button" onClick={() => { setTurns([]); setError(null); }} className="pressable h-11 px-4 rounded-full font-body text-sm font-semibold text-primary">Start over</button>
                            </div>
                        </div>
                    )}
                </div>
            )}
            {error && <p role="alert" className="mt-5 font-body text-sm text-error">{error}</p>}
            <div ref={endRef} className="h-px scroll-mb-40"/>
        </AiScreen>
    );
}

export default function ChatPage() {
    return <AiGate>{user => <Chat key={user.uid} user={user}/>}</AiGate>;
}
