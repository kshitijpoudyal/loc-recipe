import {Art} from "../types";
import {C, Ctx, H, ReelModel, Scene, TAU, W, clamp, dot, drawProgress, drawText, easeBack, easeInOut, ingredientRows, span} from "./core";

// "One line": every scene's path enters at (0,760) and leaves at (1080,760), so the whole reel is
// one unbroken line.

function spiral(cx: number, cy: number, r: number, turns: number, squash: number): string {
    let d = "";
    const n = turns * 40;
    for (let i = 0; i <= n; i++) {
        const a = Math.PI + i / 40 * TAU, q = r * (1 - .86 * i / n);
        d += ` L${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q * squash).toFixed(1)}`;
    }
    return d;
}

const INTRO = "M150 700 A390 390 0 0 1 930 700 A390 390 0 0 1 150 700 A390 390 0 0 0 540 1090 C800 1090 960 760 1080 760";
const LIST = "M0 760 C90 760 100 640 100 520 V1190 C100 1290 150 1330 250 1330 H860 C960 1330 990 1270 990 1180 V860 C990 790 1020 760 1080 760";
const END = "M0 760 C60 760 100 700 150 700 A390 390 0 0 1 930 700 A390 390 0 0 1 150 700";

export const ART_PATHS: Record<Art, string> = {
    pot: "M0 760 C60 760 90 900 170 900 H810 C850 900 870 880 870 840 V600 H930 Q966 600 966 566 Q966 532 930 532 H870 V470 H210 V532 H150 Q114 532 114 566 Q114 600 150 600 H210 V840 C210 880 230 900 270 900 H900 C1000 900 1000 760 1080 760",
    pan: "M0 760 C70 760 100 860 220 860 H560 Q620 860 640 810 L700 620 H110 L170 810 Q190 860 240 860 H560 Q620 860 640 810 L680 690 L930 560 Q975 540 990 572 Q1002 604 962 626 L664 772 C720 900 960 760 1080 760",
    bowl: "M0 760 C90 760 180 980 430 980 H640 C830 980 940 830 950 620 H740 L850 410 Q866 372 832 356 Q798 344 780 380 L664 620 H130 C140 830 250 980 430 980 H640 C880 980 940 760 1080 760",
    board: "M0 760 C60 760 90 860 170 860 H640 V600 H400 C280 600 180 720 170 860 H640 V690 H900 Q944 690 944 648 Q944 604 900 604 H640 V860 H880 C1000 860 1000 760 1080 760",
    oven: "M0 760 C70 760 70 1000 190 1000 H240 Q190 1000 190 950 V450 Q190 400 240 400 H840 Q890 400 890 450 V540 H190 V950 Q190 1000 240 1000 H840 Q890 1000 890 950 V640 H290 V900 H790 V640 H890 V950 Q890 1000 840 1000 H900 C1010 1000 1000 760 1080 760",
    plate: "M0 760 C60 760 70 890 150 890 H930 Q905 960 840 960 H240 Q175 960 150 890 H215 C215 670 350 530 540 530 C488 500 496 430 540 430 C584 430 592 500 540 530 C730 530 865 670 865 890 H930 C1010 890 1000 760 1080 760",
    clock: "M0 760 C70 760 110 700 190 700 A350 350 0 0 1 890 700 A350 350 0 0 1 190 700 A350 350 0 0 1 540 350 V700 L720 810 C850 890 960 760 1080 760",
    cup: "M0 760 C80 760 100 900 200 900 H640 C700 900 726 870 732 810 L764 470 H300 L326 720 H420 H326 L348 830 C354 880 380 900 420 900 H650 C700 900 726 870 732 810 L738 750 H800 C900 750 930 700 930 640 C930 570 890 540 830 540 H758 C860 540 930 560 930 640 C930 720 980 760 1080 760",
    roll: "M0 760 C40 760 70 716 116 716 H220 V600 Q220 570 250 570 H830 Q860 570 860 600 V716 H950 Q984 716 984 683 Q984 650 950 650 H860 V800 Q860 830 830 830 H250 Q220 830 220 800 V650 H130 Q96 650 96 683 Q96 716 130 716 H220 V800 Q220 830 250 830 H850 C980 830 1000 760 1080 760",
    garlic: "M0 760 C100 760 130 860 250 910 C400 970 700 970 800 860 C900 740 800 610 690 560 C610 520 590 460 600 380 L540 370 C545 460 520 520 440 560 C320 620 220 740 300 850 C340 905 420 925 540 925 C450 850 440 660 560 540 C680 660 690 850 540 925 C760 925 900 760 1080 760",
    chili: "M0 760 C80 760 120 800 200 810 C420 840 660 740 740 540 C700 510 700 470 740 450 C770 380 830 350 880 350 C840 390 820 420 830 460 C880 480 890 530 850 560 C800 800 520 960 200 810 C480 980 800 900 890 780 C940 740 1000 760 1080 760",
    noodles: "M0 760 C40 760 70 720 130 700" + spiral(540, 690, 390, 6, .82) + " C640 760 640 1040 800 1040 C960 1040 960 760 1080 760",
    leaf: "M0 760 C120 760 200 1000 540 1000 V640 C480 760 330 790 250 700 C190 620 260 560 330 580 C280 500 360 430 440 480 C430 390 480 330 540 320 C600 330 650 390 640 480 C720 430 800 500 750 580 C820 560 890 620 830 700 C750 790 600 760 540 640 V1000 C800 1000 940 760 1080 760",
    egg: "M0 760 C100 760 180 990 540 990 C360 990 270 870 270 740 C270 560 410 380 540 380 C670 380 810 560 810 740 C810 870 720 990 540 990 C900 990 960 760 1080 760",
};

interface Path {
    path: Path2D;
    element: SVGPathElement;
    length: number;
}
const cache = new Map<string, Path>();
function pathFor(d: string): Path {
    let p = cache.get(d);
    if (!p) {
        const element = document.createElementNS("http://www.w3.org/2000/svg", "path");
        element.setAttribute("d", d);
        p = {path: new Path2D(d), element, length: element.getTotalLength()};
        cache.set(d, p);
    }
    return p;
}

/** Draw a path from its start up to `progress`, with a dot leading while it's still going. */
export function strokePath(c: Ctx, d: string, progress: number, color: string) {
    const {path, element, length} = pathFor(d);
    const drawn = length * clamp(progress);
    if (drawn < 1) return;
    c.strokeStyle = color;
    c.lineWidth = 13;
    c.lineCap = c.lineJoin = "round";
    if (progress < 1) c.setLineDash([drawn, length * 2]);
    c.stroke(path);
    c.setLineDash([]);
    if (progress < .99) {
        const tip = element.getPointAtLength(drawn);
        dot(c, tip.x, tip.y, 24, C.orange);
    }
}

function pathOf(m: ReelModel, s: Scene): string {
    if (s.kind === "step") return ART_PATHS[m.steps[s.step].art];
    return s.kind === "intro" ? INTRO : s.kind === "ingredients" ? LIST : END;
}

function words(c: Ctx, m: ReelModel, s: Scene, t: number) {
    const {script} = m;
    if (s.kind === "intro") {
        const lines = script.title.length > 22 ? 480 : 540;
        drawText(c, m, script.title, 540, lines, {size: 100, color: C.white, t: t - .5, max: 600, maxLines: 4, center: true});
        drawText(c, m, script.facts.join(", "), 540, 1190, {size: 52, weight: 500, family: "sans", color: C.mint, t: t - 1, center: true});
    } else if (s.kind === "ingredients") {
        drawText(c, m, "You need", 100, 330, {size: 104, color: C.white, t: t - .3});
        ingredientRows(c, m, {
            x: 170, y: 560, bottom: 1230, right: 950, amount: C.mint, name: C.white,
            each: (i, y, draw) => {
                const q = easeBack(span(t, .7 + i * .12, .3));
                if (span(t, .7 + i * .12, .3) <= 0) return;
                dot(c, 100, y, 20 * q, C.orange);
                c.globalAlpha = clamp(q);
                draw();
                c.globalAlpha = 1;
            },
        });
    } else if (s.kind === "step") {
        const step = m.steps[s.step];
        const h = drawText(c, m, step.title, 90, 1140, {size: 108, color: C.white, t: t - .35, max: 880});
        drawText(c, m, step.note, 90, 1140 + h + 26, {size: 50, weight: 500, family: "sans", color: C.mint, t: t - .75, max: 820, maxLines: 2, lineHeight: 1.25});
    } else {
        drawText(c, m, script.ending, 540, 540, {size: 100, color: C.white, t: t - .7, max: 620, center: true});
        drawText(c, m, script.signOff, 540, 1200, {size: 48, weight: 600, family: "sans", color: C.mint, t: t - 1.2, center: true, maxLines: 2});
    }
}

export function drawLineStyle(c: Ctx, m: ReelModel, k: number, u: number) {
    const scene = m.scenes[k];
    c.fillStyle = C.deep;
    c.fillRect(0, 0, W, H);
    const pan = k ? easeInOut(u / .75) : 1;
    c.save();
    c.translate(k ? (1 - pan) * W : 0, 0);
    if (k && pan < 1) {
        c.save();
        c.translate(-W, 0);
        strokePath(c, pathOf(m, m.scenes[k - 1]), 1, C.mint);
        words(c, m, m.scenes[k - 1], 99);
        c.restore();
    }
    strokePath(c, pathOf(m, scene), easeInOut(span(u, k ? .25 : .1, 1.55)), C.mint);
    words(c, m, scene, u);
    c.restore();
    drawProgress(c, m, scene, u, C.mint, "rgba(189,241,168,.25)");
}
