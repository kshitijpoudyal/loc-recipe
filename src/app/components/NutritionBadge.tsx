"use client";

import React, {useMemo} from "react";
import {Recipe} from "@/app/data/DataInterface";
import {useFoodIndex} from "@/app/utils/useFoodIndex";
import {checkNutrition} from "@/lib/nutrition/validate";

/**
 * A small tick on recipes whose nutrition fits their ingredients. Worked out
 * from the recipe itself each time, so it disappears if an edit breaks it.
 */
export default function NutritionBadge({recipe, className = ""}: {recipe: Recipe; className?: string}) {
    const {index} = useFoodIndex();
    const ok = useMemo(() => index !== null && checkNutrition(recipe, index).verdict === "ok", [index, recipe]);
    if (!ok) return null;
    return (
        <span title="Nutrition checked against USDA data" className={`pop-in inline-flex ${className}`}>
            <span className="material-symbols-outlined text-[18px] text-primary" style={{fontVariationSettings: "'FILL' 1"}} aria-hidden="true">verified</span>
            <span className="sr-only">Nutrition checked</span>
        </span>
    );
}
