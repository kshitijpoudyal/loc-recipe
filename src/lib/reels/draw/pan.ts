import {FoodLook, foodLook} from "../food";
import {Art, Vessel, VESSELS} from "../types";
import {C, Ctx, H, ReelModel, TAU, W, box, clamp, dot, drawLine, drawProgress, drawText, easeBack, easeInOut, easeOut, rnd, setFont, shownIngredients, span} from "./core";

// "In the pan": the dish seen from above, with each step's ingredients dropping in.

const CX = W / 2, CY = 700, R = 400;

/* ── What's in the pan at each step ─────────────────────────── */

export interface PanItem {
    /** Index into the script's ingredients. */
    ingredient: number;
    look: FoodLook;
    /** Step it was added in, or -1 if it came along from the previous pan. */
    since: number;
}

export interface PanStep {
    vessel: Vessel;
    /** First step this pan appears in. */
    from: number;
    items: PanItem[];
    /** Liquids and powders have been stirred into one mixture before this step. */
    mixed: boolean;
    pours: boolean;
}

const isVessel = (art: Art): art is Vessel => (VESSELS as readonly Art[]).includes(art);

function vesselFor(art: Art, source: string, previous?: Vessel): Vessel {
    if (isVessel(art)) return art;
    const named = source.match(/\b(?:in|into|to) (?:a|an|the)(?: [\w-]+){0,2} (pan|skillet|wok|pot|saucepan|bowl)\b/i)?.[1].toLowerCase();
    if (named) return named === "bowl" ? "bowl" : named === "pot" || named === "saucepan" ? "pot" : "pan";
    if (art === "roll") return "board";
    if (!previous || previous === "oven" || previous === "clock") return art === "noodles" ? "pot" : "bowl";
    return previous;
}

/** Follow the food through the recipe: it stays put, moves to the next pan, or waits to be plated. */
export function planPans(m: Pick<ReelModel, "steps" | "script">): PanStep[] {
    const plan: PanStep[] = [];
    const everything = new Set<number>();
    let mixed = false;
    /** The last pan that held food; waiting on the clock doesn't empty it. */
    let holding: PanStep | undefined;
    m.steps.forEach((step, i) => {
        const vessel = vesselFor(step.art, step.source, holding?.vessel);
        const look = (ingredient: number, since: number): PanItem => ({ingredient, since, look: foodLook(m.script.ingredients[ingredient]?.name ?? "")});
        const uses = step.uses.filter(u => m.script.ingredients[u]);
        const before = plan[i - 1];
        const same = before?.vessel === vessel;
        let items: PanItem[];
        if (vessel === "clock") {
            items = [];
        } else if (vessel === "plate") {
            uses.forEach(u => everything.add(u));
            const fresh = new Set(uses.filter(u => !holding?.items.some(x => x.ingredient === u)));
            items = [...everything].map(u => look(u, fresh.has(u) ? i : -1));
        } else if (same) {
            items = [...before.items, ...uses.filter(u => !before.items.some(x => x.ingredient === u)).map(u => look(u, i))];
        } else if (holding && (!uses.length || holding.vessel === vessel)) {
            items = [...holding.items.map(x => ({...x, since: -1})), ...uses.filter(u => !holding!.items.some(x => x.ingredient === u)).map(u => look(u, i))];
        } else {
            items = uses.map(u => look(u, i));
            mixed = false;
        }
        // Water gets drained or cooked away, so it never reaches the frying pan or the plate
        if (vessel === "plate" || vessel === "pan" || /\bdrain/i.test(step.source)) items = items.filter(x => x.look.color !== WATER);
        uses.forEach(u => everything.add(u));
        const next: PanStep = {vessel, from: same ? before.from : i, items, mixed: mixed || vessel === "plate" || vessel === "oven", pours: step.art === "cup"};
        plan.push(next);
        if (vessel !== "clock") {
            holding = next;
            if (step.stirs) mixed = true;
        }
    });
    return plan;
}

const plans = new WeakMap<ReelModel, PanStep[]>();
function planOf(m: ReelModel): PanStep[] {
    let p = plans.get(m);
    if (!p) plans.set(m, p = planPans(m));
    return p;
}

/* ── Food ───────────────────────────────────────────────────── */

const WATER = foodLook("water").color, BUTTER = foodLook("butter").color;
const isPool = (l: FoodLook) => l.shape === "liquid";
const isMixable = (l: FoodLook) => l.shape === "liquid" || l.shape === "powder" || l.shape === "egg" || l.color === BUTTER;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** The colour of a mixture. A spoon of spice colours it less than a cup of flour or milk. */
function blend(looks: FoodLook[]): string {
    let total = 0;
    const sum = [0, 0, 0];
    for (const l of looks) {
        const c = rgb(l.shape === "egg" ? "#f7cf62" : l.color), light = c[0] + c[1] + c[2] > 600;
        const weight = l.shape === "powder" && !light ? .4 : 1;
        total += weight;
        c.forEach((v, i) => sum[i] += v * weight);
    }
    return "#" + sum.map(v => Math.round(v / (total || 1)).toString(16).padStart(2, "0")).join("");
}

function outline(c: Ctx, l: FoodLook, width = 4) {
    c.fillStyle = l.color;
    c.fill();
    c.strokeStyle = l.edge;
    c.lineWidth = width;
    c.lineJoin = c.lineCap = "round";
    c.stroke();
}

/** One piece of an ingredient, about 60px across, centred on the origin. */
function drawPiece(c: Ctx, l: FoodLook) {
    switch (l.shape) {
        case "garlic":
            c.beginPath();
            c.moveTo(0, -34);
            c.bezierCurveTo(34, -26, 34, 24, 4, 34);
            c.bezierCurveTo(-26, 34, -30, -8, 0, -34);
            outline(c, l);
            break;
        case "flake":
            c.beginPath();
            c.moveTo(-14, -6);
            c.lineTo(4, -13);
            c.lineTo(15, 3);
            c.lineTo(-3, 12);
            c.closePath();
            c.fillStyle = l.color;
            c.fill();
            break;
        case "leaf":
            c.fillStyle = l.color;
            for (const [x, y, a] of [[0, -20, 0], [-19, -2, -.9], [19, -2, .9]]) {
                c.beginPath();
                c.ellipse(x, y, 13, 21, a, 0, TAU);
                c.fill();
            }
            c.strokeStyle = l.edge;
            c.lineWidth = 5;
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(0, -14);
            c.lineTo(0, 32);
            c.stroke();
            break;
        case "shred":
            box(c, -19, -6, 38, 12, 6);
            outline(c, l, 2);
            break;
        case "coin":
            c.beginPath();
            c.arc(0, 0, 34, 0, TAU);
            outline(c, l, 6);
            c.beginPath();
            c.arc(0, 0, 13, 0, TAU);
            c.lineWidth = 4;
            c.globalAlpha *= .45;
            c.stroke();
            c.globalAlpha /= .45;
            break;
        case "ring":
            c.lineCap = "round";
            for (const [r, color, w] of [[30, l.edge, 13], [30, l.color, 7], [14, l.edge, 10], [14, l.color, 5]] as const) {
                c.beginPath();
                c.arc(0, 8, r, Math.PI * 1.05, Math.PI * 1.95);
                c.strokeStyle = color;
                c.lineWidth = w;
                c.stroke();
            }
            break;
        case "strip":
            c.beginPath();
            c.moveTo(-34, 10);
            c.quadraticCurveTo(0, -26, 34, 10);
            c.lineTo(28, 22);
            c.quadraticCurveTo(0, -6, -28, 22);
            c.closePath();
            outline(c, l);
            break;
        case "bead":
            c.beginPath();
            c.arc(0, 0, 19, 0, TAU);
            outline(c, l);
            c.globalAlpha *= .5;
            dot(c, -6, -7, 5, "#ffffff");
            c.globalAlpha /= .5;
            break;
        case "grain":
            c.beginPath();
            c.ellipse(0, 0, 15, 7, 0, 0, TAU);
            outline(c, l, 2);
            break;
        case "tube":
            c.lineCap = "butt";
            c.beginPath();
            c.arc(0, 14, 24, Math.PI, 0);
            c.strokeStyle = l.edge;
            c.lineWidth = 24;
            c.stroke();
            c.strokeStyle = l.color;
            c.lineWidth = 17;
            c.stroke();
            break;
        case "floret":
            box(c, -8, 2, 16, 32, 6);
            c.fillStyle = "#a9cf86";
            c.fill();
            for (const [x, y, r] of [[-18, -4, 17], [18, -4, 17], [0, -18, 20]]) dot(c, x, y, r + 2, l.edge);
            for (const [x, y, r] of [[-18, -4, 15], [18, -4, 15], [0, -18, 18], [0, -3, 13]]) dot(c, x, y, r, l.color);
            break;
        case "chip":
            c.beginPath();
            c.moveTo(0, -22);
            c.quadraticCurveTo(8, -4, 21, 12);
            c.quadraticCurveTo(0, 26, -21, 12);
            c.quadraticCurveTo(-8, -4, 0, -22);
            outline(c, l, 3);
            break;
        case "egg":
            c.beginPath();
            c.ellipse(0, 0, 62, 54, .3, 0, TAU);
            c.fillStyle = l.color;
            c.fill();
            dot(c, 4, -2, 26, l.edge);
            break;
        case "slab":
            box(c, -92, -84, 184, 168, 44);
            outline(c, l, 12);
            break;
        case "powder":
            dot(c, 0, 0, 9, l.edge);
            dot(c, -1, -1, 7, l.color);
            break;
        default:
            box(c, -25, -25, 50, 50, 11);
            outline(c, l, 5);
    }
}

const COUNT: Partial<Record<FoodLook["shape"], number>> = {
    garlic: 13, flake: 30, leaf: 14, shred: 40, coin: 9, ring: 12, strip: 12, bead: 18, grain: 46, tube: 22, floret: 9, chip: 20, egg: 2, slab: 1, powder: 90, cube: 13,
};

/** Pieces falling in one after another and settling in a sunflower pattern. */
function scatter(c: Ctx, l: FoodLook, seed: number, radius: number, t: number, crowd: number, spin: number) {
    const n = Math.max(1, Math.round((COUNT[l.shape] ?? 12) * crowd));
    const turn = rnd(seed) * TAU;
    for (let i = 0; i < n; i++) {
        const p = span(t, rnd(seed + i) * .75, .5);
        if (p <= 0) continue;
        const fall = 1 - p * p;
        const a = i * 2.39996 + turn, d = n === 1 ? 0 : radius * Math.sqrt((i + .5) / n);
        c.save();
        // The food may be mid-stir, but things still fall straight down the screen
        c.translate(Math.cos(a) * d - Math.sin(spin) * fall * 1000, Math.sin(a) * d - Math.cos(spin) * fall * 1000);
        c.rotate((l.shape === "slab" ? .1 : rnd(seed + i + 30) * TAU) + fall * 4);
        const s = (.85 + rnd(i + seed + 60) * .35) * (1 + fall * .9);
        c.scale(s, s);
        drawPiece(c, l);
        c.restore();
    }
}

function pool(c: Ctx, color: string, radius: number, x: number, y: number, wobble: number) {
    if (radius <= 0) return;
    c.beginPath();
    for (let a = 0; a <= 60; a++) {
        const th = a / 60 * TAU;
        const r = radius * (.92 + .05 * Math.sin(th * 3 + 1 + x) + .03 * Math.sin(th * 5 + wobble));
        c.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
}

/** A coil of noodles built from offset loops. */
function noodles(c: Ctx, l: FoodLook, radius: number, progress: number) {
    c.lineCap = "round";
    const light = [l.color, "#f9d978", "#fbe08d"];
    for (let i = 0; i < 46; i++) {
        const q = easeOut(progress * 1.6 - i * .013);
        if (q <= 0) continue;
        const a = rnd(i) * TAU, d = rnd(i + 50) * radius * .36, r = radius * (.24 + rnd(i + 90) * .34);
        const from = rnd(i + 9) * TAU, to = from + (3.2 + rnd(i + 3) * 2.4) * q, squash = .72 + rnd(i + 7) * .28;
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        c.beginPath();
        c.ellipse(x, y, r, r * squash, a, from, to);
        c.strokeStyle = l.edge;
        c.lineWidth = 17;
        c.stroke();
        c.beginPath();
        c.ellipse(x, y - 2, r, r * squash, a, from, to);
        c.strokeStyle = light[i % 3];
        c.lineWidth = 12;
        c.stroke();
    }
}

interface FoodOptions {
    /** Seconds since an item was added; large for things already there. */
    age: (item: PanItem) => number;
    /** 0 = separate liquids and powders, 1 = one mixture. */
    mix: number;
    /** 0 = raw, 1 = baked golden. */
    baked?: number;
    /** Water is already drawn by the pot. */
    hideWater?: boolean;
    spin?: number;
}

function drawFood(c: Ctx, items: PanItem[], radius: number, o: FoodOptions) {
    const crowd = Math.min(1, 5 / Math.max(1, items.filter(i => !isMixable(i.look)).length));
    const separate = 1 - o.mix;
    const pools = items.filter(i => isPool(i.look) && !(o.hideWater && i.look.color === WATER));
    c.save();
    c.rotate(o.spin ?? 0);
    // Later liquids sit inside earlier ones, so every one stays visible
    pools.forEach((item, i) => {
        const size = pools.length === 1 ? 1 : i === 0 ? 1 : .62 - i * .06;
        const off = i === 0 ? 0 : radius * .34, a = i * 2.3;
        c.globalAlpha = .95;
        pool(c, item.look.color, radius * Math.max(.2, size) * easeOut(span(o.age(item), .1, 1.1)), Math.cos(a) * off, Math.sin(a) * off, o.age(item) % 60);
    });
    c.globalAlpha = 1;
    const mixable = items.filter(i => isMixable(i.look) && !(o.hideWater && isPool(i.look)));
    if (o.mix > 0 && (mixable.length > 1 || o.baked !== undefined)) {
        const base = blend(mixable.map(i => i.look));
        const colour = o.baked ? blendTo(base, "#c98a3c", o.baked * .75) : base;
        c.globalAlpha = o.mix;
        pool(c, blendTo(colour, "#7a4a1c", .25), radius * 1.02, 0, 6, 1);
        pool(c, colour, radius, 0, 0, 1);
        c.globalAlpha = 1;
    }
    const strands = items.filter(i => i.look.shape === "strands");
    strands.forEach(i => noodles(c, i.look, radius * 1.2, o.age(i) / 1.3));
    items.forEach(item => {
        const {look} = item;
        if (isPool(look) || look.shape === "strands") return;
        const fades = isMixable(look) && mixable.length > 1;
        if (fades && separate <= 0) return;
        c.globalAlpha = fades ? separate : 1;
        const spread = look.shape === "powder" ? .5 : .78;
        scatter(c, look, item.ingredient * 97 + 3, radius * spread, o.age(item), look.shape === "powder" ? Math.max(.5, crowd) : crowd, o.spin ?? 0);
    });
    c.globalAlpha = 1;
    c.restore();
}

function blendTo(a: string, b: string, k: number): string {
    const x = rgb(a), y = rgb(b);
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * clamp(k)).toString(16).padStart(2, "0")).join("");
}

/* ── Pans, bowls and boards ─────────────────────────────────── */

function shadow(c: Ctx, on: boolean) {
    // Canvas shadows ignore the transform, so scale them with the canvas
    const s = c.canvas.width / W;
    c.shadowColor = on ? "rgba(50,18,0,.3)" : "transparent";
    c.shadowBlur = on ? 26 * s : 0;
    c.shadowOffsetY = on ? 16 * s : 0;
}

function drawVessel(c: Ctx, vessel: Vessel, t: number, water: boolean) {
    const disc = (r: number, fill: string, raised = false) => {
        shadow(c, raised);
        dot(c, 0, 0, r, fill);
        shadow(c, false);
    };
    switch (vessel) {
        case "pot":
            shadow(c, true);
            c.fillStyle = "#c9d2c4";
            box(c, -R - 78, -62, 2 * R + 156, 124, 52);
            c.fill();
            shadow(c, false);
            c.fillStyle = C.orange;
            box(c, -R - 50, -34, 60, 68, 24);
            c.fill();
            box(c, R - 10, -34, 60, 68, 24);
            c.fill();
            disc(R, "#dfe5d6", true);
            disc(R - 26, "#b4bfae");
            disc(R - 46, water ? WATER : "#cdd5c8");
            break;
        case "pan":
            c.save();
            c.rotate(.72);
            shadow(c, true);
            c.fillStyle = "#2c3228";
            box(c, R - 20, -46, 470, 92, 46);
            c.fill();
            shadow(c, false);
            c.fillStyle = "#4a5344";
            box(c, R + 330, -13, 84, 26, 13);
            c.fill();
            c.restore();
            disc(R, "#2c3228", true);
            disc(R - 26, "#3b4236");
            disc(R - 46, "#343b30");
            break;
        case "bowl":
            disc(R, C.white, true);
            disc(R - 24, "#dbe5cf");
            disc(R - 52, "#e8efdf");
            break;
        case "plate":
            disc(R + 20, C.white, true);
            disc(R - 80, "#eef3e6");
            break;
        case "board":
            shadow(c, true);
            box(c, -R - 40, -R + 40, 2 * R + 80, 2 * R - 80, 70);
            c.fillStyle = "#7a4a26";
            c.fill();
            shadow(c, false);
            box(c, -R - 16, -R + 64, 2 * R + 32, 2 * R - 128, 50);
            c.fillStyle = "#8d5a31";
            c.fill();
            c.strokeStyle = "rgba(50,18,0,.16)";
            c.lineWidth = 5;
            for (const y of [-190, -60, 90, 210]) {
                c.beginPath();
                c.moveTo(-R + 30, y);
                c.bezierCurveTo(-120, y - 26, 120, y + 30, R - 30, y);
                c.stroke();
            }
            break;
        case "oven": {
            shadow(c, true);
            box(c, -R - 40, -R + 60, 2 * R + 80, 2 * R - 120, 60);
            c.fillStyle = "#2c3228";
            c.fill();
            shadow(c, false);
            box(c, -R - 4, -R + 96, 2 * R + 8, 2 * R - 192, 34);
            c.fillStyle = blendTo("#4a5344", "#8a4a22", .5 + .5 * Math.sin(t * 2.4));
            c.fill();
            c.strokeStyle = C.brown;
            c.lineWidth = 14;
            c.lineCap = "round";
            for (let i = -1; i <= 1; i++) {
                c.beginPath();
                for (let y = 0; y <= 100; y += 5) c.lineTo(i * 130 + Math.sin(y / 16 + t * 5) * 13, -R + 30 - y);
                c.stroke();
            }
            break;
        }
        case "clock":
            disc(R - 20, C.white, true);
            for (let i = 0; i < 12; i++) {
                c.save();
                c.rotate(i / 12 * TAU);
                c.fillStyle = C.brown;
                box(c, -7, -R + 58, 14, i % 3 ? 30 : 58, 7);
                c.fill();
                c.restore();
            }
            c.lineCap = "round";
            for (const [length, width, speed, color] of [[170, 26, .22, C.brown], [260, 16, 2.6, C.orange]] as const) {
                c.save();
                c.rotate(easeInOut(t / 2.4) * speed * TAU);
                c.strokeStyle = color;
                c.lineWidth = width;
                c.beginPath();
                c.moveTo(0, 0);
                c.lineTo(0, -length);
                c.stroke();
                c.restore();
            }
            dot(c, 0, 0, 26, C.brown);
            break;
    }
}

function bubbles(c: Ctx, t: number) {
    c.strokeStyle = C.white;
    c.lineWidth = 5;
    for (let i = 0; i < 26; i++) {
        const life = (t * .9 + rnd(i)) % 1, a = rnd(i + 20) * TAU, d = Math.sqrt(rnd(i + 40)) * 320;
        c.globalAlpha = Math.sin(life * Math.PI) * .85;
        c.beginPath();
        c.arc(Math.cos(a) * d, Math.sin(a) * d, 8 + life * 24, 0, TAU);
        c.stroke();
    }
    c.globalAlpha = 1;
}

function knife(c: Ctx, u: number) {
    const p = easeOut(span(u, .5, .4)), away = easeInOut(span(u, 2, .4));
    if (p <= 0) return;
    const chop = u > .8 && u < 2 ? Math.abs(Math.sin((u - .8) * 13)) : 0;
    c.save();
    c.translate(210 - 280 * span(u, .8, 1.2) + (1 - p + away) * 900, 40 - chop * 46);
    c.rotate(-.12);
    shadow(c, true);
    c.beginPath();
    c.moveTo(-26, -300);
    c.quadraticCurveTo(60, -210, 62, 130);
    c.lineTo(-26, 130);
    c.closePath();
    c.fillStyle = "#e4eadb";
    c.fill();
    c.fillStyle = C.brown;
    box(c, -30, 120, 78, 250, 30);
    c.fill();
    shadow(c, false);
    c.restore();
}

function spoon(c: Ctx, u: number) {
    const p = easeOut(span(u, .8, .4)), away = easeInOut(span(u, 2.15, .4));
    if (p <= 0 || away >= 1) return;
    const a = (u - .8) * 5.2;
    c.save();
    c.translate(Math.cos(a) * 150, Math.sin(a) * 150 - (1 - p + away) * 1100);
    c.rotate(.5 + Math.cos(a) * .12);
    shadow(c, true);
    c.fillStyle = "#b9803a";
    box(c, -17, -560, 34, 540, 17);
    c.fill();
    c.beginPath();
    c.ellipse(0, 24, 58, 82, 0, 0, TAU);
    c.fill();
    shadow(c, false);
    c.beginPath();
    c.ellipse(0, 28, 38, 58, 0, 0, TAU);
    c.fillStyle = "#a06b2b";
    c.fill();
    c.restore();
}

/** A measuring cup that either pours something in, or dips in and lifts some out. */
function cup(c: Ctx, m: ReelModel, u: number, pours: FoodLook | undefined, label: string) {
    const down = easeInOut(span(u, .1, .55)), up = easeInOut(span(u, 1.2, .6));
    c.save();
    if (pours) c.translate(CX + 250 + (1 - down + up) * 700, CY - 330);
    else c.translate(CX + 450 - 330 * down + 130 * up, -200 + 930 * down - 60 * up);
    if (pours) c.rotate(-.35 * down);
    const s = pours ? .9 : 1 + .16 * up;
    c.scale(s, s);
    shadow(c, true);
    c.fillStyle = C.white;
    box(c, 110, -30, 170, 60, 30);
    c.fill();
    dot(c, 0, 0, 142, C.white);
    shadow(c, false);
    dot(c, 0, 0, 116, "#dfe5d6");
    const full = pours ? 1 - easeInOut(span(u, .6, .7)) : easeOut(span(u, .7, .4));
    if (full > 0) dot(c, 0, 0, 116 * full, pours?.color ?? "#efdca0");
    if (!pours && label && up > .5) {
        c.globalAlpha = (up - .5) * 2;
        drawLine(c, m, label, 0, 25, {size: 74, weight: 700, family: "serif", color: C.brown, max: 210, align: "center"});
    }
    c.restore();
}

/* ── Scenes ─────────────────────────────────────────────────── */

function plated(c: Ctx, m: ReelModel, radius: number) {
    shadow(c, true);
    dot(c, 0, 0, radius, C.white);
    shadow(c, false);
    dot(c, 0, 0, radius * .8, "#eef3e6");
    if (m.photo) {
        const {image, width: w, height: h} = m.photo, side = Math.min(w, h) * .9, r = radius * .86;
        c.save();
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.clip();
        c.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, -r, -r, r * 2, r * 2);
        c.restore();
        return;
    }
    const items = m.script.ingredients.map((g, i): PanItem => ({ingredient: i, look: foodLook(g.name), since: -1})).filter(i => i.look.color !== WATER);
    drawFood(c, items, radius * .66, {age: () => 60, mix: 1});
}

function icon(c: Ctx, name: string) {
    const l = foodLook(name);
    if (l.shape === "strands") {
        for (let i = -4; i < 5; i++) {
            c.save();
            c.rotate(i * .05);
            c.fillStyle = i % 2 ? l.color : "#fbe08d";
            box(c, i * 6 - 4, -92, 9, 184, 4);
            c.fill();
            c.restore();
        }
        c.fillStyle = C.green;
        box(c, -36, -14, 72, 28, 10);
        c.fill();
    } else if (l.shape === "liquid") {
        c.beginPath();
        c.moveTo(0, -88);
        c.bezierCurveTo(26, -44, 66, -8, 66, 32);
        c.arc(0, 32, 66, 0, Math.PI);
        c.bezierCurveTo(-66, -8, -26, -44, 0, -88);
        outline(c, l, 8);
    } else if (l.shape === "powder") {
        c.beginPath();
        c.moveTo(-88, 46);
        c.quadraticCurveTo(-34, 30, 0, -58);
        c.quadraticCurveTo(34, 30, 88, 46);
        c.quadraticCurveTo(0, 74, -88, 46);
        outline(c, l, 7);
        for (let i = 0; i < 9; i++) dot(c, (rnd(i) - .5) * 80, 18 + rnd(i + 9) * 34, 5, l.edge);
    } else if (l.shape === "slab" || l.shape === "egg") {
        c.scale(l.shape === "egg" ? 1.45 : .8, l.shape === "egg" ? 1.45 : .8);
        drawPiece(c, l);
    } else {
        const small = ["flake", "grain", "shred", "bead", "chip"].includes(l.shape);
        const spots = small ? [[-34, -34], [28, -38], [0, 2], [-40, 32], [38, 26], [4, 48]] : [[-34, 24], [34, 28], [0, -34]];
        spots.forEach(([x, y], i) => {
            c.save();
            c.translate(x, y);
            c.rotate(l.shape === "leaf" || l.shape === "floret" ? (i - 1) * .3 : i * 1.1);
            const s = small ? 1.6 : 1.25;
            c.scale(s, s);
            drawPiece(c, l);
            c.restore();
        });
    }
}

const AMOUNT = /(?:\d+(?:\s?[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])\s?(?:cups?|ml|tbsp|tsp|g|l)\b/i;

export function drawPan(c: Ctx, m: ReelModel, k: number, u: number) {
    const scene = m.scenes[k], {script} = m;
    c.fillStyle = C.orange;
    c.fillRect(0, 0, W, H);

    if (scene.kind === "intro") {
        const h = drawText(c, m, script.title, CX, 230, {size: 124, color: C.brown, t: u - .15, max: 940, center: true});
        const leave = easeInOut(span(u, scene.length - .5, .5)), p = easeBack(u / .8);
        c.save();
        c.translate(CX, Math.max(1080, 230 + h + 480) + 1400 * leave);
        c.rotate(-.5 + .5 * easeOut(u) + .04 * u);
        c.scale(p, p);
        plated(c, m, 430);
        c.restore();
    } else if (scene.kind === "ingredients") {
        const leave = easeInOut(span(u, scene.length - .4, .4));
        drawText(c, m, "You need", CX, 210, {size: 100, color: C.brown, t: u, center: true});
        const {shown, more} = shownIngredients(m);
        const cells = [...shown, ...(more ? [{amount: `${more} more`, name: "in the recipe"}] : [])];
        const rows = Math.ceil(cells.length / 2), gap = Math.min(370, 1240 / Math.max(1, rows)), size = Math.min(1, (gap - 136) / 234);
        const top = 450 + (rows < 3 ? 190 : 0);
        cells.forEach((g, i) => {
            const at = span(u, .2 + i * .12, .5);
            if (at <= 0) return;
            const p = easeBack(at), alone = i === cells.length - 1 && cells.length % 2 === 1;
            c.save();
            c.translate(alone ? CX : 290 + (i % 2) * 500, top + Math.floor(i / 2) * gap);
            c.save();
            const s = p * (1 - leave) * size;
            c.scale(s, s);
            dot(c, 0, 0, 122, C.peach);
            if (more && i === shown.length) {
                for (const x of [-46, 0, 46]) dot(c, x, 0, 14, C.brown);
            } else {
                c.rotate(Math.sin(u * 2 + i) * .06);
                c.scale(.92, .92);
                icon(c, g.name);
            }
            c.restore();
            c.globalAlpha = clamp(p) * (1 - leave);
            const y = 122 * size + 46;
            if (g.amount) drawLine(c, m, g.amount, 0, y, {size: 40, weight: 600, family: "sans", color: C.brown, max: alone ? 900 : 440, align: "center"});
            drawLine(c, m, g.name, 0, y + (g.amount ? 46 : 0), {size: 40, weight: 500, family: "sans", color: C.brown, max: alone ? 900 : 460, align: "center"});
            c.restore();
        });
    } else if (scene.kind === "step") {
        drawStep(c, m, k, u);
        const step = m.steps[scene.step], leave = easeInOut(span(u, scene.length - .25, .25));
        c.save();
        c.globalAlpha = 1 - leave;
        const h = drawText(c, m, step.title, CX, 1210, {size: 104, color: C.brown, t: u - .1, max: 900, center: true});
        drawText(c, m, step.note, CX, 1210 + h + 24, {size: 48, weight: 600, family: "sans", color: C.brownSoft, t: u - .5, max: 860, center: true, maxLines: 2, lineHeight: 1.25});
        c.restore();
    } else {
        drawText(c, m, script.ending, CX, 230, {size: 116, color: C.brown, t: u - .2, max: 900, center: true, maxLines: 2});
        const p = easeBack(u / .7), q = easeBack(span(u, .7, .5));
        c.save();
        c.translate(CX, 940);
        c.rotate(.04 * u);
        c.scale(p, p);
        plated(c, m, 410);
        c.restore();
        if (u > .7 && script.signOff) {
            c.save();
            c.translate(CX, 1470);
            c.scale(q, q);
            setFont(c, m, 46, 600, "sans");
            const w = Math.min(920, c.measureText(script.signOff).width + 96);
            box(c, -w / 2, -56, w, 112, 56);
            c.fillStyle = C.brown;
            c.fill();
            drawLine(c, m, script.signOff, 0, 16, {size: 46, weight: 600, family: "sans", color: C.white, max: w - 80, align: "center"});
            c.restore();
        }
    }
    drawProgress(c, m, scene, u, C.brown, "rgba(50,18,0,.22)");
}

function drawStep(c: Ctx, m: ReelModel, k: number, u: number) {
    const {step: i, length} = m.scenes[k];
    const plan = planOf(m), now = plan[i], step = m.steps[i];
    const first = k - i;
    /** Seconds since a step began. */
    const since = (s: number) => m.scenes[k].start + u - m.scenes[first + s].start;

    const arrive = now.from === i ? easeOut(u / .65) : 1;
    const changes = plan[i + 1] && plan[i + 1].vessel !== now.vessel;
    const leave = changes ? easeInOut(span(u, length - .45, .45)) : 0;
    const x = CX + (1 - arrive) * (W + 300) - leave * (W + 300);
    const t = since(now.from);

    const stirring = step.stirs && !["board", "clock", "oven"].includes(now.vessel);
    const toss = stirring && now.vessel === "pan" && /\btoss/i.test(step.source) && u > .9 && u < 2.3 ? Math.sin((u - .9) / 1.4 * TAU * 2) : 0;

    c.save();
    c.translate(x + toss * 26, CY - Math.abs(toss) * 16);
    const milky = now.items.some(v => isPool(v.look) && v.look.color !== WATER);
    const water = now.vessel === "pot" && !milky;
    drawVessel(c, now.vessel, now.vessel === "clock" ? u : t, water);

    // Food keeps turning by the amounts it was stirred in earlier steps
    let spin = 0;
    for (let s = now.from; s <= i; s++) if (m.steps[s].stirs && now.vessel !== "board") spin += 2.2 * easeInOut(span(since(s), .8, 1.5));
    const mix = now.mixed ? 1 : stirring ? easeInOut(span(u, 1, 1)) : 0;
    const radius = {pan: R - 70, pot: R - 80, bowl: R - 90, plate: R - 110, board: R - 130, oven: R - 130, clock: 0}[now.vessel];
    if (now.vessel !== "clock" && now.items.length) {
        drawFood(c, now.items, radius, {
            age: item => item.since < 0 ? 60 : since(item.since) - (now.pours && item.since === i ? .55 : .15) - .12 * now.items.filter(v => v.since === item.since).indexOf(item),
            mix, spin, hideWater: water,
            baked: now.vessel === "oven" ? easeInOut(span(u, .6, 1.8)) : undefined,
        });
    }
    if (water) bubbles(c, t);
    if (now.vessel === "board" && step.art === "board") knife(c, u);
    if (stirring && !toss && step.art !== "cup") spoon(c, u);
    c.restore();

    if (step.art === "cup") {
        const liquid = now.items.find(v => v.since === i && isPool(v.look))?.look ?? (now.items.some(v => v.since === i) ? now.items.find(v => v.since === i)!.look : undefined);
        c.save();
        c.translate(-leave * (W + 300), 0);
        cup(c, m, u, liquid, step.source.match(AMOUNT)?.[0].trim() ?? "");
        c.restore();
    }
}
