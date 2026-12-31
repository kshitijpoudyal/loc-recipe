import {Picture, ReelScript, StepMedia} from "../types";

// Shared pieces for the three reel styles. Everything is drawn on a 1080×1920 canvas as a pure
// function of time, so the preview and the exported video are the same frames.

export type Ctx = CanvasRenderingContext2D;

export const W = 1080, H = 1920;
export const TAU = Math.PI * 2;

export const C = {
    ink: "#181d14", soft: "#42493e", cream: "#f6fcec", green: "#3c692f", deep: "#1c3a14", mint: "#bdf1a8",
    orange: "#fe893c", brown: "#321200", brownSoft: "#5a2500", white: "#ffffff", peach: "#ffdbc9",
};

export interface Fonts {
    serif: string;
    sans: string;
}

export interface Scene {
    kind: "intro" | "ingredients" | "step" | "end";
    /** Index into the reel's steps, for step scenes. */
    step: number;
    start: number;
    length: number;
}

export interface ReelModel {
    script: ReelScript;
    /** Included steps only. */
    steps: ReelScript["steps"];
    /** A creator's own photo or clip, by position in `steps`. */
    media: (StepMedia | undefined)[];
    photo: Picture | null;
    fonts: Fonts;
    scenes: Scene[];
    duration: number;
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 4);
export const easeInOut = (v: number) => {
    const x = clamp(v);
    return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
/** Eases out with a small overshoot. */
export const easeBack = (v: number) => {
    const x = clamp(v) - 1;
    return 1 + 2.2 * x * x * x + 1.2 * x * x;
};
/** Progress through a span starting at `at` lasting `length` seconds. */
export const span = (t: number, at: number, length: number) => clamp((t - at) / length);
/** Repeatable pseudo-random number in 0..1. */
export const rnd = (n: number) => {
    const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return x - Math.floor(x);
};

export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
}
export function dot(c: Ctx, x: number, y: number, r: number, fill: string) {
    c.beginPath();
    c.arc(x, y, Math.max(0, r), 0, TAU);
    c.fillStyle = fill;
    c.fill();
}

export type Family = keyof Fonts;
export function setFont(c: Ctx, m: ReelModel, size: number, weight: number, family: Family) {
    c.font = `${weight} ${size}px ${m.fonts[family]}`;
}

type Line = [word: string, x: number][];
function wrapAt(c: Ctx, words: string[], max: number): Line[] {
    const lines: Line[] = [[]];
    const space = c.measureText(" ").width;
    let x = 0;
    for (const word of words) {
        const w = c.measureText(word).width;
        if (x && x + w > max) {
            lines.push([]);
            x = 0;
        }
        lines[lines.length - 1].push([word, x]);
        x += w + space;
    }
    return lines;
}

export interface TextOptions {
    size: number;
    color: string;
    weight?: number;
    family?: Family;
    /** Seconds since the text began appearing; leave out for text that is simply there. */
    t?: number;
    max?: number;
    maxLines?: number;
    center?: boolean;
    lineHeight?: number;
}

/** Text that rises word by word from behind a clean edge. Returns the height it takes. */
export function drawText(c: Ctx, m: ReelModel, s: string, x: number, y: number, o: TextOptions): number {
    const words = s.split(/\s+/).filter(Boolean);
    if (!words.length) return 0;
    const {max = 860, maxLines = 3, weight = 700, family = "serif"} = o;
    // Shrink long text until it fits, then narrow the box so no line is left with one stray word
    let size = o.size;
    let lines: Line[];
    for (;;) {
        setFont(c, m, size, weight, family);
        lines = wrapAt(c, words, max);
        const widest = Math.max(...words.map(w => c.measureText(w).width));
        if ((lines.length <= maxLines && widest <= max) || size < 30) break;
        size *= .93;
    }
    if (lines.length > 1) {
        for (let w = max - 20; w > max * .45; w -= 20) {
            const next = wrapAt(c, words, w);
            if (next.length > lines.length) break;
            lines = next;
        }
    }
    c.fillStyle = o.color;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const lineHeight = size * (o.lineHeight ?? 1.14);
    let n = 0;
    lines.forEach((line, i) => {
        const [last, lastX] = line[line.length - 1];
        const left = x - (o.center ? (lastX + c.measureText(last).width) / 2 : 0);
        const base = y + size * .82 + i * lineHeight;
        for (const [word, wx] of line) {
            const p = o.t === undefined ? 1 : easeOut((o.t - n * .06) / .55);
            n++;
            if (p <= 0) continue;
            if (p === 1) {
                c.fillText(word, left + wx, base);
                continue;
            }
            c.save();
            c.beginPath();
            c.rect(left + wx - 12, base - size * 1.05, c.measureText(word).width + 24, size * 1.38);
            c.clip();
            c.fillText(word, left + wx, base + (1 - p) * size * 1.35);
            c.restore();
        }
    });
    return lines.length * lineHeight;
}

/** One line of text, shrunk to fit `max`. */
export function drawLine(c: Ctx, m: ReelModel, s: string, x: number, y: number, o: {size: number; weight: number; family: Family; color: string; max: number; align?: CanvasTextAlign}) {
    let size = o.size;
    setFont(c, m, size, o.weight, o.family);
    const w = c.measureText(s).width;
    if (w > o.max) {
        size *= o.max / w;
        setFont(c, m, size, o.weight, o.family);
    }
    c.textAlign = o.align ?? "left";
    c.textBaseline = "alphabetic";
    c.fillStyle = o.color;
    c.fillText(s, x, y);
}

/** Segmented progress along the top, one segment per step. */
export function drawProgress(c: Ctx, m: ReelModel, scene: Scene, u: number, on: string, off: string) {
    if (scene.kind !== "step") return;
    const n = m.steps.length, gap = n > 8 ? 8 : 12, w = (W - 144 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
        const x = 72 + i * (w + gap);
        box(c, x, 150, w, 10, 5);
        c.fillStyle = off;
        c.fill();
        const p = i < scene.step ? 1 : i === scene.step ? clamp(u / scene.length) : 0;
        if (p > 0) {
            box(c, x, 150, Math.max(10, w * p), 10, 5);
            c.fillStyle = on;
            c.fill();
        }
    }
}

export const MAX_INGREDIENTS = 8;
/** The ingredients that fit on screen, and how many were left off. */
export function shownIngredients(m: ReelModel) {
    const all = m.script.ingredients;
    const shown = all.length > MAX_INGREDIENTS ? all.slice(0, MAX_INGREDIENTS - 1) : all;
    return {shown, more: all.length - shown.length};
}

/** Ingredient rows with amounts in one column and names in the next. */
export function ingredientRows(c: Ctx, m: ReelModel, o: {x: number; y: number; bottom: number; right: number; amount: string; name: string; each: (i: number, y: number, draw: () => void) => void}) {
    const {shown, more} = shownIngredients(m);
    const rows = [...shown.map(g => [g.amount, g.name]), ...(more ? [["", `and ${more} more`]] : [])];
    const gap = Math.min(112, (o.bottom - o.y) / Math.max(1, rows.length - 1));
    setFont(c, m, 46, 600, "sans");
    const column = Math.min(300, Math.max(0, ...rows.map(r => c.measureText(r[0]).width)));
    const nameX = column ? o.x + column + 36 : o.x;
    rows.forEach(([amount, name], i) => {
        const y = o.y + i * gap;
        o.each(i, y, () => {
            if (amount) drawLine(c, m, amount, o.x, y + 16, {size: 46, weight: 600, family: "sans", color: o.amount, max: column});
            drawLine(c, m, name, nameX, y + 16, {size: 46, weight: 500, family: "sans", color: o.name, max: o.right - nameX});
        });
    });
}
