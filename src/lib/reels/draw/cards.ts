import {Picture} from "../types";
import {C, Ctx, H, ReelModel, W, box, clamp, dot, drawProgress, drawText, easeBack, easeInOut, easeOut, ingredientRows, setFont, span} from "./core";
import {ART_PATHS, strokePath} from "./line";

// "Step cards": the photo on top, a big number, and the words below.

type View = [x: number, y: number, size: number];
/** One dish photo has to carry every step, so each looks at a different part of it. */
const VIEWS: View[] = [[.5, .52, .62], [.62, .64, .5], [.4, .36, .54], [.5, .5, .8], [.36, .62, .5], [.6, .4, .56]];
const WHOLE: View = [.5, .5, 1];
const PHOTO_H = 1000;

function drawCover(c: Ctx, img: Picture, [vx, vy, size]: View, x: number, y: number, w: number, h: number) {
    const {image, width: iw, height: ih} = img;
    if (!iw || !ih) return;
    const fit = Math.min(iw, ih * w / h);
    const sw = fit * size, sh = sw * h / w;
    c.drawImage(image, clamp(vx * iw - sw / 2, 0, iw - sw), clamp(vy * ih - sh / 2, 0, ih - sh), sw, sh, x, y, w, h);
}

export function drawCards(c: Ctx, m: ReelModel, k: number, u: number) {
    const scene = m.scenes[k], {script} = m;
    c.fillStyle = C.cream;
    c.fillRect(0, 0, W, H);

    const picture = (view: View, x: number, w: number, h: number, r: number, own?: Picture) => {
        const img = own ?? m.photo;
        c.save();
        box(c, x, 0, w, h, [0, 0, r, r]);
        c.clip();
        if (img) {
            drawCover(c, img, view, x, 0, w, h);
        } else {
            c.fillStyle = C.deep;
            c.fillRect(x, 0, w, h);
        }
        c.restore();
    };
    /** Steps with no photo at all get the line drawing instead. */
    const stepPicture = (i: number, x: number, zoom: number, progress: number) => {
        const own = m.media[i];
        const [vx, vy, size] = own ? WHOLE : VIEWS[i % VIEWS.length];
        picture([vx, vy, size - zoom], x, W, PHOTO_H, 0, own);
        if (!own && !m.photo) {
            c.save();
            c.translate(x, -120);
            strokePath(c, ART_PATHS[m.steps[i].art], progress, C.mint);
            c.restore();
        }
    };

    if (scene.kind === "intro") {
        const leave = easeInOut(span(u, scene.length - .5, .5));
        picture([.5, .5, .92 - .03 * u], 0, W, 1160 - 260 * leave, 72);
        c.globalAlpha = 1 - leave;
        const y = 1240 + (1 - easeOut(u / .9)) * 60 - 260 * leave;
        const h = drawText(c, m, script.title, 72, y, {size: 112, color: C.ink, t: u - .1, max: 900});
        let x = 72;
        script.facts.forEach((fact, i) => {
            setFont(c, m, 40, 600, "sans");
            const w = c.measureText(fact).width + 64, at = span(u, .7 + i * .12, .4), q = easeBack(at);
            if (at > 0) {
                c.save();
                c.translate(x + w / 2, y + h + 76);
                c.scale(q, q);
                box(c, -w / 2, -40, w, 80, 40);
                c.fillStyle = C.peach;
                c.fill();
                c.fillStyle = C.brown;
                c.textAlign = "center";
                c.fillText(fact, 0, 14);
                c.restore();
            }
            x += w + 20;
        });
        c.globalAlpha = 1;
    } else if (scene.kind === "ingredients") {
        const leave = easeInOut(span(u, scene.length - .45, .45));
        picture([.5, .5, .8 - .02 * u], 0, W, 620 + (PHOTO_H - 620) * leave, 72);
        c.globalAlpha = 1 - leave;
        drawText(c, m, "You need", 72, 690, {size: 88, color: C.ink, t: u});
        ingredientRows(c, m, {
            x: 160, y: 870, bottom: 1520, right: 1000, amount: C.green, name: C.ink,
            each: (i, y, draw) => {
                const p = easeOut(span(u, .25 + i * .11, .5)), at = span(u, .6 + i * .11, .35);
                c.save();
                c.globalAlpha = p * (1 - leave);
                c.translate((1 - p) * 90, 0);
                dot(c, 100, y, 28, "#dfe9d2");
                if (at > 0) {
                    dot(c, 100, y, 28 * easeBack(at), C.green);
                    c.strokeStyle = C.white;
                    c.lineWidth = 6;
                    c.lineCap = c.lineJoin = "round";
                    c.beginPath();
                    c.moveTo(88, y + 1);
                    c.lineTo(97, y + 10);
                    c.lineTo(113, y - 9);
                    c.stroke();
                }
                draw();
                c.restore();
            },
        });
        c.globalAlpha = 1;
    } else if (scene.kind === "step") {
        const i = scene.step, p = i ? easeInOut(u / .6) : 1;
        c.save();
        box(c, 0, 0, W, PHOTO_H, [0, 0, 72, 72]);
        c.clip();
        if (p < 1) stepPicture(i - 1, -W * .3 * p, .02 * m.scenes[k - 1].length, 1);
        c.beginPath();
        c.rect(W * (1 - p), 0, W, PHOTO_H);
        c.clip();
        stepPicture(i, W * .3 * (1 - p), .02 * u, easeInOut(span(u, .2, 1.4)));
        c.restore();
        box(c, 52, 128, W - 104, 54, 27);
        c.fillStyle = "rgba(24,29,20,.4)";
        c.fill();

        const q = easeBack(span(u, .15, .5));
        if (u > .15) {
            c.save();
            c.translate(172, PHOTO_H);
            c.scale(q, q);
            dot(c, 0, 0, 100, C.orange);
            setFont(c, m, 116, 700, "serif");
            c.fillStyle = C.brown;
            c.textAlign = "center";
            c.fillText(String(i + 1), 0, 41);
            c.restore();
        }
        const leave = easeInOut(span(u, scene.length - .28, .28));
        c.save();
        c.globalAlpha = 1 - leave;
        c.translate(0, -40 * leave);
        const step = m.steps[i];
        const h = drawText(c, m, step.title, 72, 1150, {size: 108, color: C.ink, t: u - .2, max: 900});
        drawText(c, m, step.note, 72, 1150 + h + 28, {size: 50, weight: 500, family: "sans", color: C.soft, t: u - .55, max: 820, maxLines: 2, lineHeight: 1.25});
        c.restore();
        drawProgress(c, m, scene, u, C.white, "rgba(255,255,255,.45)");
    } else {
        const p = easeInOut(u / .7);
        picture([.5, .5, .85 + .02 * u], 0, W, PHOTO_H + (H - PHOTO_H) * p, 72 * (1 - p));
        const q = easeOut(span(u, .45, .6));
        c.save();
        c.translate(0, (1 - q) * 900);
        box(c, 48, 1090, W - 96, 470, 64);
        c.fillStyle = C.cream;
        c.fill();
        drawText(c, m, script.ending, 108, 1160, {size: 92, color: C.ink, t: u - .7, max: 800, maxLines: 2});
        drawText(c, m, script.signOff, 108, 1430, {size: 44, weight: 600, family: "sans", color: C.green, t: u - 1.1, max: 860, maxLines: 1});
        c.restore();
    }
}
