"use client";

import React, {useEffect, useRef, useState} from "react";
import {drawReel, ReelModel} from "@/lib/reels/draw";
import {ReelStyle} from "@/lib/reels/types";
import {prefersReducedMotion} from "@/app/utils/spring";

interface ReelPlayerProps {
    style: ReelStyle;
    model: ReelModel;
    /** Loop just this part, in seconds; the whole reel when left out. */
    range?: {start: number; end: number};
    /** Where to begin, in seconds. */
    from?: number;
    /** Canvas width in pixels; match about twice the size on screen. */
    resolution?: number;
    className?: string;
}

/** Plays a reel by drawing it live; the exported video is made from the same drawing code. */
export default function ReelPlayer({style, model, range, from = 0, resolution = 360, className = ""}: ReelPlayerProps) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const time = useRef(from);
    const lastRange = useRef("");
    const start = range?.start ?? 0, end = range?.end ?? model.duration;

    // Someone who prefers less motion sees a finished frame of what they're editing
    const [still] = useState(prefersReducedMotion);

    useEffect(() => {
        const el = canvas.current;
        const c = el?.getContext("2d");
        if (!el || !c) return;

        const settled = start + Math.min(1.9, (end - start) * .7);
        const key = `${start}-${end}`;
        // A different step starts from its beginning; edited words show straight away
        if (range) time.current = lastRange.current === key || still ? settled : start;
        else if (still) time.current = Math.min(from + 1.9, end - .1);
        lastRange.current = key;

        const clips = style === "cards" ? model.media.map(m => m?.clip?.video) : [];
        const playClips = (t: number) => clips.forEach((video, i) => {
            if (!video) return;
            const scene = model.scenes.find(s => s.kind === "step" && s.step === i);
            const on = !!scene && t >= scene.start && t < scene.start + scene.length;
            if (on && video.paused) {
                video.currentTime = 0;
                video.play().catch(() => {});
            } else if (!on && !video.paused) {
                video.pause();
            }
        });

        if (still) {
            drawReel(c, style, model, time.current);
            return;
        }

        let frame = 0, last = 0, visible = false;
        const tick = (now: number) => {
            // Coming back to the tab shouldn't skip ahead
            time.current += last ? Math.min(.1, (now - last) / 1000) : 0;
            last = now;
            if (time.current >= end - .02 || time.current < start) time.current = start;
            playClips(time.current);
            drawReel(c, style, model, time.current);
            frame = requestAnimationFrame(tick);
        };
        drawReel(c, style, model, time.current);
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting === visible) return;
            visible = entry.isIntersecting;
            cancelAnimationFrame(frame);
            last = 0;
            if (visible) frame = requestAnimationFrame(tick);
        });
        observer.observe(el);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
            clips.forEach(v => v?.pause());
        };
        // `range` is a new object each render; its start and end are what matter
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [style, model, start, end, still, from]);

    return (
        <canvas
            ref={canvas}
            width={resolution}
            height={resolution * 16 / 9}
            role="img"
            aria-label="Preview of the reel"
            className={`block aspect-[9/16] bg-surface-container-high ring-1 ring-on-surface/10 ${className}`}
        />
    );
}
