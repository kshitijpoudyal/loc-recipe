#!/usr/bin/env node
/**
 * Builds public/usda/foods.json, the food table the nutrition check uses, from
 * USDA FoodData Central's SR Legacy dataset (public domain, final release April 2018).
 *
 *   npm run import-usda                    download from USDA and rebuild
 *   npm run import-usda -- path/to/sr.zip  rebuild from a zip you already have
 *
 * Needs the `unzip` command.
 */
import {execFileSync} from "node:child_process";
import {mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const URL_ = "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../public/usda/foods.json");

// USDA nutrient numbers, in the order the app reads them:
// energy (kcal), protein, carbohydrate, total fat, fibre, total sugars
const NUTRIENTS = ["208", "203", "205", "204", "291", "269"];

// Finished dishes and packaged baby food are never recipe ingredients, and only add wrong matches.
const SKIP_CATEGORIES = new Set(["Baby Foods", "Fast Foods", "Restaurant Foods", "Meals, Entrees, and Side Dishes"]);

const round = (n, digits) => Number(n.toFixed(digits));

function portionLabel(p) {
    const unit = p.measureUnit?.name && p.measureUnit.name !== "undetermined" ? p.measureUnit.name : "";
    return [unit, p.modifier, p.portionDescription].filter(Boolean).join(" ").toLowerCase().trim();
}

const work = mkdtempSync(join(tmpdir(), "usda-"));
try {
    let zip = process.argv[2];
    if (!zip) {
        zip = join(work, "sr.zip");
        console.log(`Downloading ${URL_}`);
        execFileSync("curl", ["-fsSL", "--retry", "3", "-o", zip, URL_], {stdio: "inherit"});
    }
    const raw = JSON.parse(execFileSync("unzip", ["-p", zip, "*.json"], {maxBuffer: 1024 ** 3}).toString("utf8"));
    const source = raw.SRLegacyFoods;
    if (!Array.isArray(source)) throw new Error(`Unexpected file: top-level keys are ${Object.keys(raw).join(", ")}`);

    const foods = [];
    for (const food of source) {
        if (SKIP_CATEGORIES.has(food.foodCategory?.description)) continue;
        const amounts = new Map(food.foodNutrients.map(n => [String(n.nutrient?.number), n.amount]));
        if (amounts.get("208") === undefined) continue;
        const portions = (food.foodPortions ?? [])
            .filter(p => p.gramWeight > 0 && p.amount > 0)
            .map(p => [portionLabel(p), round(p.gramWeight / p.amount, 2)])
            .filter(([label]) => label);
        foods.push([food.fdcId, food.description, ...NUTRIENTS.map(n => round(amounts.get(n) ?? 0, 2)), portions]);
    }
    foods.sort((a, b) => a[0] - b[0]);
    if (foods.length < 5000) throw new Error(`Only ${foods.length} foods: refusing to write a partial table`);

    mkdirSync(dirname(OUT), {recursive: true});
    writeFileSync(OUT, JSON.stringify({source: "USDA FoodData Central, SR Legacy (April 2018)", foods}));
    console.log(`Wrote ${foods.length} of ${source.length} foods, ${Math.round(statSync(OUT).size / 1024)} KB`);
} finally {
    rmSync(work, {recursive: true, force: true});
}
