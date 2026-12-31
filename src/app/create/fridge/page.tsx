"use client";

import React, {useEffect, useState} from "react";
import {User} from "firebase/auth";
import {AiGate, AiScreen, primaryButton, quietButton, Thinking} from "@/app/components/ai/AiPage";
import RecipeDraft from "@/app/components/ai/RecipeDraft";
import RecipeDetailsTemplate from "@/app/components/RecipeDetailsTemplate";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import RecipeImage from "@/app/components/baseComponents/RecipeImage";
import {Recipe} from "@/app/data/DataInterface";
import {fetchNeverList} from "@/app/utils/firebaseUtils/User";
import {askAi, errorText, photoToBase64} from "@/lib/ai/client";
import {pickLibrary} from "@/lib/ai/taste";
import {DishIdea, DraftRecipe} from "@/lib/ai/types";

type Busy = "photo" | "dishes" | "recipe" | null;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Fridge({user}: {user: User}) {
    const {recipes, loading: recipesLoading} = useRecipes();
    const [view, setView] = useState<"check" | "dishes" | "recipe">("check");
    const [photo, setPhoto] = useState<string | null>(null);
    const [items, setItems] = useState<string[]>([]);
    const [text, setText] = useState("");
    const [basics, setBasics] = useState(true);
    const [dishes, setDishes] = useState<DishIdea[]>([]);
    const [shown, setShown] = useState<string[]>([]);
    // Written recipes by dish name, so going back and forth never pays for one twice
    const [written, setWritten] = useState<Record<string, {recipe: DraftRecipe; savedId?: string}>>({});
    const [picked, setPicked] = useState<string | null>(null);
    const [own, setOwn] = useState<Recipe | null>(null);
    const [ownOpen, setOwnOpen] = useState(false);
    const [busy, setBusy] = useState<Busy>(null);
    const [message, setMessage] = useState<string | null>(null);

    useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

    const addItems = (list: string[]) => {
        setItems(current => {
            const have = new Set(current.map(i => i.toLowerCase()));
            return [...current, ...list.map(i => capital(i.trim())).filter(i => i && !have.has(i.toLowerCase()) && have.add(i.toLowerCase()))].slice(0, 50);
        });
        // A different fridge deserves fresh ideas
        setShown([]);
    };

    const run = async (kind: Exclude<Busy, null>, work: () => Promise<void>) => {
        if (busy) return;
        setBusy(kind);
        setMessage(null);
        try {
            await work();
        } catch (e) {
            setMessage(errorText(e));
        } finally {
            setBusy(null);
        }
    };

    const readPhoto = (file: File) => run("photo", async () => {
        const image = await photoToBase64(file);
        setPhoto(URL.createObjectURL(file));
        const {ingredients} = await askAi(user, "fridge-scan", {image});
        if (ingredients.length) addItems(ingredients);
        else setMessage("No food was found in that photo. Try a closer one, or type what you have.");
    });

    const addTyped = () => {
        addItems(text.split(/[,\n]/));
        setText("");
    };

    const suggest = () => run("dishes", async () => {
        // Typed but not added yet still counts
        const typed = text.split(/[,\n]/).map(t => capital(t.trim())).filter(Boolean);
        const all = [...items, ...typed];
        if (typed.length) addTyped();
        const avoid = await fetchNeverList(user.uid);
        const exclude = typed.length ? [] : shown;
        const result = await askAi(user, "fridge-dishes", {
            ingredients: all, basics, avoid, exclude,
            library: pickLibrary(recipes, {uid: user.uid, never: avoid, have: all}),
        });
        setDishes(result.dishes);
        setShown([...exclude, ...result.dishes.map(d => d.name)]);
        setView("dishes");
        window.scrollTo(0, 0);
    });

    const pick = (dish: DishIdea) => {
        const saved = dish.recipeId && recipes.find(r => r.recipeId === dish.recipeId);
        if (saved) {
            setOwn(saved);
            setOwnOpen(true);
            return;
        }
        setPicked(dish.name);
        const show = () => { setView("recipe"); window.scrollTo(0, 0); };
        if (written[dish.name]) return show();
        run("recipe", async () => {
            const avoid = await fetchNeverList(user.uid);
            const ask = `Write the full recipe for "${dish.name}", about ${dish.minutes} minutes in total. I have: ${items.join(", ")}.${
                basics ? " I also have oil, salt, garlic, common spices, rice and soy sauce." : ""}${
                dish.missing.length ? ` I'll buy: ${dish.missing.join(", ")}.` : " Don't use anything else."}`;
            const {recipe} = await askAi(user, "chat", {messages: [{role: "user", text: ask.slice(0, 1000)}], avoid});
            if (!recipe) throw new Error("That recipe didn’t come out right. Try again or pick another dish.");
            setWritten(w => ({...w, [dish.name]: {recipe}}));
            show();
        });
    };

    const alert = message && <p role="alert" className="font-body text-sm text-error">{message}</p>;

    const draft = picked ? written[picked] : undefined;
    if (view === "recipe" && draft && picked) {
        return (
            <RecipeDraft
                recipe={draft.recipe}
                user={user}
                savedId={draft.savedId}
                onSaved={savedId => setWritten(w => ({...w, [picked]: {...w[picked], savedId}}))}
                onBack={() => setView("dishes")}
            />
        );
    }

    if (view === "dishes") {
        return (
            <AiScreen
                title="Use what’s in my fridge"
                back={() => { setView("check"); setMessage(null); }}
                bar={(
                    <button type="button" onClick={suggest} disabled={!!busy} className={`${quietButton} flex-1`}>
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">refresh</span>
                        {busy === "dishes" ? "Thinking of more…" : "Show me three more"}
                    </button>
                )}
            >
                <div className="pt-2 space-y-5">
                    <header className="space-y-1.5">
                        <h1 className="font-headline text-[1.75rem] font-bold leading-tight">{dishes.length === 3 ? "Three you could make" : "What you could make"}</h1>
                        <p className="font-body text-on-surface-variant">The full recipe is written once you pick one.</p>
                    </header>
                    {alert}
                    <ul className="space-y-3">
                        {dishes.map((dish, i) => {
                            const saved = dish.recipeId ? recipes.find(r => r.recipeId === dish.recipeId) : undefined;
                            const writing = busy === "recipe" && picked === dish.name;
                            return (
                                <li key={dish.name} className="rise-in" style={{"--i": i} as React.CSSProperties}>
                                    <button type="button" onClick={() => pick(dish)} disabled={!!busy} className="pressable w-full text-left rounded-3xl bg-surface-container-lowest p-4 flex gap-4 disabled:opacity-60">
                                        <span className="w-[76px] h-[76px] flex-shrink-0 rounded-2xl overflow-hidden bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center">
                                            {saved ? <RecipeImage src={saved.imageUrl} width={76} height={76} className="w-full h-full object-cover"/>
                                                : <span className="material-symbols-outlined !text-[34px]" aria-hidden="true">skillet</span>}
                                        </span>
                                        <span className="flex-1 min-w-0 space-y-1.5">
                                            <span className="block font-headline text-lg font-bold leading-tight">{dish.name}</span>
                                            <span className="block font-body text-sm text-on-surface-variant">
                                                {saved ? "Already in your recipes" : "New"}{dish.minutes > 0 && ` · ${dish.minutes} min`}
                                            </span>
                                            {writing ? <Thinking label="Writing the recipe…"/> : dish.missing.length === 0 ? (
                                                <span className="flex gap-1.5 font-body text-sm font-semibold text-primary">
                                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>You have everything
                                                </span>
                                            ) : (
                                                <>
                                                    {dish.have.length > 0 && (
                                                        <span className="flex gap-1.5 font-body text-sm font-semibold text-primary">
                                                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                                                            <span className="min-w-0">You have {dish.have.join(", ").toLowerCase()}</span>
                                                        </span>
                                                    )}
                                                    <span className="flex gap-1.5 font-body text-sm font-semibold text-on-secondary-fixed-variant">
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
                                                        <span className="min-w-0">Buy {dish.missing.join(", ").toLowerCase()}</span>
                                                    </span>
                                                </>
                                            )}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
                {own && <RecipeDetailsTemplate isOpen={ownOpen} recipe={own} setIsOpenAction={setOwnOpen}/>}
            </AiScreen>
        );
    }

    const picker = (label: string, icon: string, css: string) => (
        <label className={`${css} cursor-pointer focus-within:ring-2 focus-within:ring-primary/40 ${busy ? "opacity-60 pointer-events-none" : ""}`}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            {label}
            <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = ""; // so the same photo can be chosen again
                if (file) readPhoto(file);
            }}/>
        </label>
    );
    const started = items.length > 0 || !!photo;

    return (
        <AiScreen
            title="Use what’s in my fridge"
            back="/create"
            bar={(
                <button type="button" onClick={suggest} disabled={!!busy || recipesLoading || (!items.length && !text.trim())} className={`${primaryButton} flex-1`}>
                    {busy === "dishes" ? "Thinking of dishes…" : "Suggest dishes"}
                </button>
            )}
        >
            <div className="pt-2 space-y-5">
                {photo && (
                    <div className="relative h-52 rounded-3xl overflow-hidden bg-surface-container-high">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo} alt="Your photo" className="w-full h-full object-cover"/>
                    </div>
                )}
                <div className="flex items-start justify-between gap-3">
                    <header className="space-y-1.5">
                        <h1 className="font-headline text-[1.75rem] font-bold leading-tight">{started ? "Is this right?" : "What have you got?"}</h1>
                        <p className="font-body text-on-surface-variant">{started ? "Tap anything that’s wrong to remove it." : "Take a photo of your fridge, or type it in."}</p>
                    </header>
                    {started && picker(photo ? "Retake" : "Photo", "photo_camera", "pressable h-11 px-4 rounded-full bg-surface-container-high font-body text-sm font-semibold flex items-center gap-1.5 flex-shrink-0")}
                </div>
                {!started && picker("Take or choose a photo", "photo_camera", `${primaryButton} w-full`)}
                {busy === "photo" && <Thinking label="Looking at your photo…"/>}
                {alert}
                {items.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                        {items.map(item => (
                            <li key={item}>
                                <button type="button" onClick={() => { setItems(list => list.filter(i => i !== item)); setShown([]); }} aria-label={`Remove ${item}`} className="pop-in pressable min-h-11 pl-4 pr-3 rounded-full bg-primary-fixed text-on-primary-fixed font-body text-[15px] font-semibold flex items-center gap-1.5">
                                    {item}<span className="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <form className="flex gap-2" onSubmit={e => { e.preventDefault(); addTyped(); }}>
                    <label htmlFor="ingredient" className="sr-only">Add ingredients</label>
                    <input
                        id="ingredient"
                        value={text}
                        maxLength={300}
                        onChange={e => setText(e.target.value)}
                        placeholder={started ? "Add something it missed" : "Eggs, tomatoes, spinach"}
                        className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-surface-container font-body text-base outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant"
                    />
                    <button type="submit" disabled={!text.trim()} aria-label="Add" className="pressable w-12 h-12 rounded-2xl bg-surface-container-high text-primary flex items-center justify-center disabled:opacity-50">
                        <span className="material-symbols-outlined" aria-hidden="true">add</span>
                    </button>
                </form>
                <label className="flex items-center gap-4 rounded-2xl bg-surface-container-lowest px-4 py-3.5 cursor-pointer">
                    <span className="flex-1">
                        <span className="block font-body text-[15px] font-semibold">I’ve got the basics</span>
                        <span className="block font-body text-sm text-on-surface-variant">Oil, salt, garlic, spices, rice, soy sauce</span>
                    </span>
                    <input type="checkbox" checked={basics} onChange={e => { setBasics(e.target.checked); setShown([]); }} className="w-6 h-6 accent-primary"/>
                </label>
            </div>
        </AiScreen>
    );
}

export default function FridgePage() {
    return <AiGate>{user => <Fridge key={user.uid} user={user}/>}</AiGate>;
}
