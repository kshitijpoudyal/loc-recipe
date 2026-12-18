// Spring physics expressed the way Apple's design tools think about it:
// `response` (seconds, how quickly it gets there) and `dampingRatio` (1 = no overshoot).
// Springs have no fixed duration, start from the current value, and carry velocity,
// which is what makes them interruptible.

export interface SpringConfig {
    response: number;
    dampingRatio: number;
}

/** Default for anything that wasn't thrown: critically damped, no bounce. */
export const SPRING_DEFAULT: SpringConfig = {response: 0.4, dampingRatio: 1};

/** Only after a flick/drag release — the gesture carried momentum, so a little overshoot reads as physical. */
export const SPRING_MOMENTUM: SpringConfig = {response: 0.3, dampingRatio: 0.8};

/** Where a released gesture would come to rest, using the same deceleration curve as scrolling. */
export function project(velocity: number, decelerationRate = 0.998): number {
    return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Progressive resistance past a boundary — the further you pull, the less it follows. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
    return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

interface AnimateOptions {
    from: number;
    to: number;
    velocity?: number;
    config?: SpringConfig;
    onUpdate: (value: number, velocity: number) => void;
    onComplete?: () => void;
}

/** Runs a spring on the display clock. Returns a cancel function. */
export function animateSpring({from, to, velocity = 0, config = SPRING_DEFAULT, onUpdate, onComplete}: AnimateOptions): () => void {
    const stiffness = Math.pow((2 * Math.PI) / config.response, 2);
    const damping = (4 * Math.PI * config.dampingRatio) / config.response;
    const step = 1 / 240;

    let x = from;
    let v = velocity;
    let last = performance.now();
    let frame = requestAnimationFrame(tick);

    function tick(now: number) {
        // Clamp so a backgrounded tab doesn't explode the integrator on return
        let dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        while (dt > 0) {
            const h = Math.min(step, dt);
            const a = -stiffness * (x - to) - damping * v;
            v += a * h;
            x += v * h;
            dt -= h;
        }
        if (Math.abs(x - to) < 0.5 && Math.abs(v) < 10) {
            onUpdate(to, 0);
            onComplete?.();
            return;
        }
        onUpdate(x, v);
        frame = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(frame);
}

/** Plain short tween, used in place of springs when the user prefers reduced motion. */
export function animateFade({from, to, onUpdate, onComplete}: AnimateOptions, duration = 200): () => void {
    const start = performance.now();
    let frame = requestAnimationFrame(tick);
    function tick(now: number) {
        const t = Math.min((now - start) / duration, 1);
        onUpdate(from + (to - from) * t, 0);
        if (t < 1) frame = requestAnimationFrame(tick);
        else onComplete?.();
    }
    return () => cancelAnimationFrame(frame);
}

export function prefersReducedMotion(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Tracks recent pointer samples so release velocity reflects the last ~100ms, not the whole drag. */
export class VelocityTracker {
    private samples: {t: number; y: number}[] = [];

    add(y: number, t = performance.now()) {
        this.samples.push({t, y});
        while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
    }

    /** px per second */
    velocity(): number {
        if (this.samples.length < 2) return 0;
        const first = this.samples[0];
        const lastSample = this.samples[this.samples.length - 1];
        const dt = (lastSample.t - first.t) / 1000;
        return dt > 0 ? (lastSample.y - first.y) / dt : 0;
    }

    reset() {
        this.samples = [];
    }
}
