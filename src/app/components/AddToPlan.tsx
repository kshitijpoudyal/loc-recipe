"use client";

import React, {useId, useState} from "react";
import Link from "next/link";
import {Popover, PopoverButton, PopoverPanel} from "@headlessui/react";
import {MealType, Recipe} from "@/app/data/DataInterface";
import {MEAL_TYPES, WEEK_DAYS} from "@/app/data/ConstData";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {addRecipeToSlot} from "@/app/utils/firebaseUtils/DailySchedule";
import {mealTypeLabel, normalizeMealTypes} from "@/app/utils/mealTypeUtils";

export interface AddToPlanProps {
    recipe: Recipe;
    /** Called after the recipe was saved to the plan, e.g. to refresh the planner. */
    onAdded?: () => void;
    /** Space around the form; it differs between a page section and a popover. */
    className?: string;
}

const todayValue = () => new Date().toLocaleDateString("en-US", {weekday: "long"}).toLowerCase();

/** Pick a day and meal and append this recipe to the user's weekly plan. */
export default function AddToPlan({recipe, onAdded, className = "px-6 md:px-10 pt-6"}: AddToPlanProps) {
    const {user} = useAuth();
    const id = useId();
    const [weekday, setWeekday] = useState<string>(() =>
        WEEK_DAYS.some(d => d.value === todayValue()) ? todayValue() : WEEK_DAYS[0].value
    );
    const [mealType, setMealType] = useState<MealType>(() => normalizeMealTypes(recipe.mealType)[0] ?? "dinner");
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState<{type: "success" | "error"; message: string} | null>(null);

    if (!recipe.recipeId) return null;

    if (!user) {
        return (
            <div className={className}>
                <Link href="/login" data-count="Sign in to plan" className="font-label text-sm font-semibold text-primary hover:underline">
                    Sign in to add this recipe to your weekly plan
                </Link>
            </div>
        );
    }

    const dayName = WEEK_DAYS.find(d => d.value === weekday)?.name ?? weekday;

    const handleAdd = async () => {
        setSaving(true);
        setStatus(null);
        try {
            await addRecipeToSlot(weekday, mealType, recipe.recipeId!, user.uid);
            setStatus({type: "success", message: `Added to ${dayName} ${mealType}.`});
            onAdded?.();
        } catch (e) {
            console.error("Error adding recipe to plan:", e);
            setStatus({type: "error", message: "Couldn't add it to your plan. Please try again."});
        } finally {
            setSaving(false);
        }
    };

    const selectCss = "bg-surface-container-lowest rounded-full px-3 py-2 font-label text-sm text-on-surface transition-shadow focus:ring-2 focus:ring-primary outline-none";

    return (
        <section aria-label="Add to plan" className={className}>
            <div className="flex flex-wrap items-center gap-2 bg-surface-container-low rounded-2xl p-3">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">calendar_add_on</span>
                <span className="font-label text-sm font-semibold text-on-surface mr-1">Add to plan</span>

                <label htmlFor={`${id}-day`} className="sr-only">Day</label>
                <select id={`${id}-day`} value={weekday} className={selectCss}
                        onChange={e => { setWeekday(e.target.value); setStatus(null); }}>
                    {WEEK_DAYS.map(d => <option key={d.value} value={d.value}>{d.name}</option>)}
                </select>

                <label htmlFor={`${id}-meal`} className="sr-only">Meal</label>
                <select id={`${id}-meal`} value={mealType} className={selectCss}
                        onChange={e => { setMealType(e.target.value as MealType); setStatus(null); }}>
                    {MEAL_TYPES.map(m => <option key={m} value={m}>{mealTypeLabel(m)}</option>)}
                </select>

                <button type="button" data-count="Add to plan" onClick={handleAdd} disabled={saving}
                        className="pressable lift inline-flex items-center gap-2 px-5 py-2 rounded-full bg-primary text-on-primary font-label text-sm font-bold disabled:opacity-60">
                    {saving && <Spinner/>}
                    {saving ? "Adding…" : "Add"}
                </button>

                <Presence show={!!status} variant="pop" className="basis-full sm:basis-auto">
                    <p role="status" className={`flex items-center gap-1.5 font-label text-sm font-medium ${status?.type === "success" ? "text-primary" : "text-error"}`}>
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{status?.type === "success" ? "check_circle" : "error"}</span>
                        {status?.message}
                    </p>
                </Presence>
            </div>
        </section>
    );
}

/** A button that opens the day and meal picker above it. */
export function AddToPlanButton({recipe, onAdded}: Pick<AddToPlanProps, "recipe" | "onAdded">) {
    const {user} = useAuth();
    const buttonCss = "pressable lift h-12 px-5 flex-1 rounded-full bg-primary text-on-primary font-body font-semibold flex items-center justify-center gap-2 whitespace-nowrap";
    const icon = <span className="material-symbols-outlined text-[20px]" aria-hidden="true">calendar_add_on</span>;

    if (!recipe.recipeId) return null;
    if (!user) return <Link href="/login" data-count="Sign in to plan" className={buttonCss}>{icon}Sign in to plan this</Link>;

    return (
        <Popover className="flex-1 flex">
            <PopoverButton className={buttonCss}>{icon}Add to plan</PopoverButton>
            <PopoverPanel
                transition
                focus
                anchor={{to: "top start", gap: 8, padding: 16}}
                className="z-[70] w-[21rem] origin-bottom-left rounded-2xl bg-surface-container-low shadow-[0_12px_40px_rgba(24,29,20,0.2)] focus:outline-none transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
            >
                <AddToPlan recipe={recipe} onAdded={onAdded} className="p-1"/>
            </PopoverPanel>
        </Popover>
    );
}
