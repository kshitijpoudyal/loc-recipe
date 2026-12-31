"use client";

import React, {useMemo, useState} from "react";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {Recipe} from "@/app/data/DataInterface";
import {formatIngredient} from "@/app/utils/ingredientUtils";
import {prefersReducedMotion} from "@/app/utils/spring";
import {useFoodIndex} from "@/app/utils/useFoodIndex";
import {checkNutrition, NutrientCheck, NutritionReport, toStoredNutrition} from "@/lib/nutrition/validate";
import {NutrientKey} from "@/lib/nutrition/types";

const LABELS: Record<NutrientKey, [label: string, unit: string]> = {
    calories: ["Calories", "kcal"], protein: ["Protein", "g"], carbohydrates: ["Carbs", "g"],
    fats: ["Fat", "g"], fiber: ["Fiber", "g"], sugar: ["Sugar", "g"],
};

const STATUS_TEXT: Record<NutrientCheck["status"], string> = {
    ok: "Fits", high: "Looks high", low: "Looks low", missing: "Not given", unsure: "Can’t tell",
};

function headline(report: NutritionReport): {icon: string; tone: string; text: string} {
    const off = report.checks.filter(c => c.status === "high" || c.status === "low");
    switch (report.verdict) {
        case "ok": return {icon: "check_circle", tone: "text-primary", text: "The numbers fit the ingredients."};
        case "off": return {
            icon: "error", tone: "text-error",
            text: `${new Intl.ListFormat("en").format(off.map(c => LABELS[c.key][0]))} ${off.length === 1 ? "doesn’t" : "don’t"} fit the ingredients.`,
        };
        case "partial": return {icon: "help", tone: "text-on-surface-variant", text: "Nothing looks wrong, but some ingredients couldn’t be counted."};
        case "missing": return {icon: "info", tone: "text-on-surface-variant", text: "No nutrition entered yet. This is what the ingredients add up to."};
        default: return {icon: "help", tone: "text-on-surface-variant", text: report.reason ?? "This recipe can’t be checked."};
    }
}

interface NutritionCheckProps {
    recipe: Pick<Recipe, "ingredients" | "servings" | "nutrition">;
    /** Forms pass this to offer filling in the estimate. */
    onApply?: (nutrition: NonNullable<Recipe["nutrition"]>) => void;
    className?: string;
    /** The recipe's own numbers. Given these, the button shrinks to sit at the end of their row. */
    children?: React.ReactNode;
    /** Opens the check when it goes up, such as after an import. Back to 0 closes it. */
    openSignal?: number;
}

/** Compares a recipe's nutrition with what its ingredients add up to in USDA data. */
export default function NutritionCheck({recipe, onApply, className = "", children, openSignal = 0}: NutritionCheckProps) {
    const [open, setOpen] = useState(false);
    const [seenSignal, setSeenSignal] = useState(openSignal);
    if (openSignal !== seenSignal) {
        setSeenSignal(openSignal);
        setOpen(openSignal > 0);
    }
    const {index, failed} = useFoodIndex(open);
    const report = useMemo(() => index ? checkNutrition(recipe, index) : null, [index, recipe]);
    const loading = open && !index && !failed;
    const checked = report?.verdict === "ok";

    const top = report && headline(report);
    const unknown = report?.lines.filter(l => l.status === "unknown") ?? [];

    const buttonLabel = open ? "Hide nutrition check" : checked ? "Nutrition checked" : "Check nutrition";
    const icon = loading ? <Spinner/> : (
        <span className="material-symbols-outlined text-[18px] text-primary" style={checked ? {fontVariationSettings: "'FILL' 1"} : undefined} aria-hidden="true">{checked ? "verified" : "fact_check"}</span>
    );

    // In recipe details the result opens below the fold, behind the action bar
    const revealResult = (e: React.AnimationEvent<HTMLDivElement>) => {
        if (!children || !open || e.animationName !== "expand") return;
        // Not scrollIntoView: it also scrolls the sheet itself, which clips its overflow
        let scroller = e.currentTarget.parentElement;
        while (scroller && !(getComputedStyle(scroller).overflowY === "auto" && scroller.clientHeight > 0)) scroller = scroller.parentElement;
        scroller?.scrollBy({
            top: e.currentTarget.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 64, // clear of the close button
            behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
    };

    return (
        <div className={className} onAnimationEnd={revealResult}>
            {children ? (
                <div className="flex items-center gap-2">
                    {children}
                    <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={buttonLabel}
                        className="pressable min-w-12 min-h-11 rounded-xl text-primary font-label text-[13px] leading-tight font-semibold flex flex-col items-center justify-center gap-0.5">
                        {icon}
                        {open ? "Hide" : checked ? "Checked" : "Check"}
                    </button>
                </div>
            ) : (
                <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                    className="pressable h-10 px-4 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-body text-sm font-semibold inline-flex items-center gap-1.5">
                    {icon}
                    {buttonLabel}
                </button>
            )}
            {open && failed && <p role="alert" className="mt-2 font-body text-sm text-error">Couldn’t load the USDA data. Check your connection, then close and open this again.</p>}

            <Presence show={open && !!report}>
                {report && top && (
                    <div className="mt-3 rounded-2xl bg-surface-container-low p-4 font-body text-sm text-on-surface">
                        <p role="status" className="flex items-start gap-2 font-semibold">
                            <span className={`material-symbols-outlined text-[20px] ${top.tone}`} aria-hidden="true">{top.icon}</span>
                            {top.text}
                        </p>

                        {report.checks.length > 0 && (
                            <table className="mt-3 w-full tabular-nums">
                                <thead className="font-label text-[11px] uppercase tracking-[0.08em] text-on-surface-variant">
                                    <tr>
                                        <th scope="col" className="text-left font-semibold py-1">Per serving</th>
                                        <th scope="col" className="text-right font-semibold py-1">Recipe</th>
                                        <th scope="col" className="text-right font-semibold py-1">USDA</th>
                                        <th scope="col" className="text-right font-semibold py-1"><span className="sr-only">Result</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {report.checks.map(c => {
                                        const [label, unit] = LABELS[c.key];
                                        const bad = c.status === "high" || c.status === "low";
                                        return (
                                            <tr key={c.key}>
                                                <th scope="row" className="text-left font-normal py-1">{label}</th>
                                                <td className="text-right py-1">{c.stated === null ? "–" : `${c.stated} ${unit}`}</td>
                                                <td className="text-right py-1">{unknown.length > 0 ? "at least " : ""}{Math.round(c.estimate)} {unit}</td>
                                                <td className={`text-right py-1 pl-2 ${bad && report.verdict !== "missing" ? "text-error font-semibold" : "text-on-surface-variant"}`}>
                                                    {report.verdict === "missing" ? "" : c.stated === null ? STATUS_TEXT.missing : STATUS_TEXT[c.status]}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}

                        {unknown.length > 0 && (
                            <div className="mt-3">
                                <p className="font-semibold">Not counted</p>
                                <ul className="mt-1 space-y-0.5 text-on-surface-variant">
                                    {unknown.map((l, n) => <li key={n}>{formatIngredient(l.ingredient)}: {l.note}</li>)}
                                </ul>
                            </div>
                        )}

                        {report.lines.some(l => l.status === "counted") && (
                            <details className="mt-3">
                                <summary className="cursor-pointer font-semibold text-primary">How each ingredient was counted</summary>
                                <ul className="mt-2 space-y-2">
                                    {report.lines.filter(l => l.status === "counted").map((l, n) => (
                                        <li key={n} className="flex justify-between gap-4">
                                            <span className="min-w-0">
                                                {formatIngredient(l.ingredient)}
                                                <span className="block text-xs text-on-surface-variant">
                                                    {l.guess ? "Best guess: " : ""}{l.food}{l.note ? `. ${l.note}` : ""}
                                                </span>
                                            </span>
                                            <span className="flex-shrink-0 text-right tabular-nums">
                                                {Math.round(l.calories!)} kcal
                                                <span className="block text-xs text-on-surface-variant">{Math.round(l.grams!)} g</span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}

                        {onApply && unknown.length === 0 && report.verdict !== "unavailable" && report.verdict !== "ok" && (
                            <button type="button" onClick={() => onApply(toStoredNutrition(report.perServing))}
                                className="pressable mt-4 h-10 px-4 rounded-full bg-primary text-on-primary font-body text-sm font-semibold">
                                Use the USDA numbers
                            </button>
                        )}
                        <p className="mt-3 text-xs text-on-surface-variant">
                            Estimated from USDA FoodData Central. Brands, cuts and cooking change the real values.
                        </p>
                    </div>
                )}
            </Presence>
        </div>
    );
}
