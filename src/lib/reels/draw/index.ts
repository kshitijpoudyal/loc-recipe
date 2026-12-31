import {Picture, ReelScript, ReelStyle, StepMedia} from "../types";
import {drawCards} from "./cards";
import {Ctx, Fonts, H, ReelModel, Scene, W} from "./core";
import {drawLineStyle} from "./line";
import {drawPan} from "./pan";

export {W as REEL_WIDTH, H as REEL_HEIGHT};
export type {ReelModel};

const STYLES: Record<ReelStyle, (c: Ctx, m: ReelModel, scene: number, u: number) => void> = {
    cards: drawCards, pan: drawPan, line: drawLineStyle,
};

/** Longer text stays up longer: about 2.7s for a short step, 4s for a wordy one. */
const stepLength = (words: string) => Math.min(4, 2.3 + words.length * .022);

export function layoutScenes(script: ReelScript): {scenes: Scene[]; duration: number} {
    const parts: Omit<Scene, "start">[] = [
        {kind: "intro", step: -1, length: 2.6},
        ...(script.ingredients.length ? [{kind: "ingredients" as const, step: -1, length: 2.5 + Math.min(8, script.ingredients.length) * .15}] : []),
        ...script.steps.filter(s => s.included).map((s, step) => ({kind: "step" as const, step, length: stepLength(`${s.title} ${s.note}`)})),
        {kind: "end", step: -1, length: 2.8},
    ];
    let start = 0;
    const scenes = parts.map(p => {
        const scene = {...p, start};
        start += p.length;
        return scene;
    });
    return {scenes, duration: start};
}

export function buildModel(script: ReelScript, photo: Picture | null, media: ReadonlyMap<number, StepMedia>, fonts: Fonts): ReelModel {
    const included = script.steps.flatMap((s, i) => s.included ? [i] : []);
    return {
        script, photo, fonts,
        steps: included.map(i => script.steps[i]),
        media: included.map(i => media.get(i)),
        ...layoutScenes(script),
    };
}

export function sceneAt(m: ReelModel, time: number): number {
    let k = m.scenes.length - 1;
    while (k > 0 && time < m.scenes[k].start) k--;
    return k;
}

/** Draw the frame at `t` seconds. The canvas can be any size with a 9:16 shape. */
export function drawReel(c: Ctx, style: ReelStyle, m: ReelModel, t: number) {
    const time = Math.min(Math.max(0, t), m.duration - .001);
    const k = sceneAt(m, time);
    c.save();
    c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0);
    c.globalAlpha = 1;
    STYLES[style](c, m, k, time - m.scenes[k].start);
    c.restore();
}
