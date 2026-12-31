"use client";

import React, {createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState} from "react";
import {Dialog, DialogPanel, DialogTitle} from "@headlessui/react";
import {
    animateFade,
    animateSpring,
    prefersReducedMotion,
    project,
    rubberband,
    SPRING_DEFAULT,
    SPRING_MOMENTUM,
    VelocityTracker,
} from "@/app/utils/spring";

// A sheet that behaves like a physical card: it rises from the bottom on phones (a centred card on
// larger screens), tracks the finger 1:1 when dragged, and on release continues at the finger's
// velocity — projecting momentum to decide whether to settle back or dismiss. Every animation starts
// from the current on-screen position, so it can be grabbed and reversed mid-flight.

type DragHandlers = Pick<React.HTMLAttributes<HTMLElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel">;

const SheetDragContext = createContext<DragHandlers>({});

/** Wrap a sheet's header in this to make it draggable as well as the grabber. */
export function SheetDragArea({children, className = ""}: {children?: React.ReactNode; className?: string}) {
    const handlers = useContext(SheetDragContext);
    return (
        <div {...handlers} className={`touch-none md:touch-auto ${className}`}>
            {children}
        </div>
    );
}

interface SheetProps {
    open: boolean;
    onClose: () => void;
    /** Accessible name for the dialog (screen readers); render a visible heading in `children`. */
    title: string;
    /** `large` fills most of the screen on phones (like an iOS page sheet). */
    size?: "auto" | "large";
    /** Max width of the desktop card. */
    maxWidthClass?: string;
    children: React.ReactNode;
    /** Called after the exit animation finishes and the sheet unmounts. */
    afterLeave?: () => void;
}

const DESKTOP_OFFSET = 24;

export default function Sheet({
    open,
    onClose,
    title,
    size = "auto",
    maxWidthClass = "md:max-w-lg",
    children,
    afterLeave,
}: SheetProps) {
    const [mounted, setMounted] = useState(open);
    const transitionName = `sheet-${useId().replace(/\W/g, "")}`;
    const panelRef = useRef<HTMLDivElement>(null);
    const backdropRef = useRef<HTMLDivElement>(null);
    const y = useRef<number | null>(null); // presentation value: current on-screen offset in px
    const cancel = useRef<(() => void) | null>(null);
    const releaseVelocity = useRef(0);
    const drag = useRef<{startY: number; startOffset: number; active: boolean} | null>(null);
    const tracker = useRef(new VelocityTracker());
    const afterLeaveRef = useRef(afterLeave);
    useLayoutEffect(() => {
        afterLeaveRef.current = afterLeave;
    });

    const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
    const closedOffset = useCallback(() => {
        if (isDesktop()) return DESKTOP_OFFSET;
        return (panelRef.current?.offsetHeight ?? window.innerHeight) + 16;
    }, []);

    const apply = useCallback((offset: number) => {
        y.current = offset;
        const panel = panelRef.current;
        const backdrop = backdropRef.current;
        if (!panel) return;
        const closed = closedOffset();
        const progress = Math.max(0, Math.min(1, 1 - offset / closed));
        const reduced = prefersReducedMotion();
        if (isDesktop()) {
            const scale = reduced ? 1 : 0.97 + 0.03 * progress;
            panel.style.transform = reduced ? "" : `translate3d(0, ${offset}px, 0) scale(${scale})`;
            panel.style.opacity = String(progress);
        } else {
            panel.style.transform = reduced ? "" : `translate3d(0, ${offset}px, 0)`;
            panel.style.opacity = reduced ? String(progress) : "1";
        }
        if (backdrop) backdrop.style.opacity = String(progress);
    }, [closedOffset]);

    const animateTo = useCallback((target: number, velocity = 0, momentum = false, onDone?: () => void) => {
        cancel.current?.();
        const from = y.current ?? closedOffset();
        const run = prefersReducedMotion() ? animateFade : animateSpring;
        cancel.current = run({
            from,
            to: target,
            velocity,
            config: momentum ? SPRING_MOMENTUM : SPRING_DEFAULT,
            onUpdate: apply,
            onComplete: () => {
                cancel.current = null;
                onDone?.();
            },
        });
    }, [apply, closedOffset]);

    // Mount as soon as we're asked to open
    useEffect(() => {
        if (open) setMounted(true);
    }, [open]);

    // Drive enter / exit. Both start from wherever the sheet is right now.
    useLayoutEffect(() => {
        if (!mounted) return;
        if (open) {
            if (y.current === null) apply(closedOffset());
            animateTo(0);
        } else {
            const v = releaseVelocity.current;
            releaseVelocity.current = 0;
            animateTo(closedOffset(), v, v !== 0, () => {
                y.current = null;
                setMounted(false);
                afterLeaveRef.current?.();
            });
        }
    }, [open, mounted, animateTo, apply, closedOffset]);

    useEffect(() => () => cancel.current?.(), []);

    const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
        if (isDesktop() || e.button !== 0) return;
        if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
        cancel.current?.(); // grab it mid-flight
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {startY: e.clientY, startOffset: y.current ?? 0, active: false};
        tracker.current.reset();
        tracker.current.add(y.current ?? 0);
    };

    const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
        const d = drag.current;
        if (!d) return;
        const dy = e.clientY - d.startY;
        // Small hysteresis so a tap on the header doesn't nudge the sheet
        if (!d.active && Math.abs(dy) < 6) return;
        d.active = true;
        const raw = d.startOffset + dy;
        const height = panelRef.current?.offsetHeight ?? window.innerHeight;
        const offset = raw < 0 ? rubberband(raw, height) : raw;
        apply(offset);
        tracker.current.add(offset);
    };

    const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
        const d = drag.current;
        drag.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        if (!d) return;
        if (!d.active) {
            // Released without a drag (e.g. grabbed mid-animation) — resume toward the open position
            animateTo(0);
            return;
        }
        const velocity = tracker.current.velocity();
        const current = y.current ?? 0;
        const height = panelRef.current?.offsetHeight ?? window.innerHeight;
        const projected = current + project(velocity);
        if (projected > height / 2 && velocity > -50) {
            releaseVelocity.current = velocity;
            onClose();
        } else {
            animateTo(0, velocity, true);
        }
    };

    const dragHandlers: DragHandlers = {onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp};

    if (!mounted) return null;

    const heightClass = size === "large"
        ? "h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] md:h-auto md:max-h-[88vh]"
        : "max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] md:max-h-[88vh]";

    return (
        <Dialog open={mounted} onClose={onClose} className="relative z-[60] vt-overlay" style={{viewTransitionName: transitionName}}>
            <div
                ref={backdropRef}
                aria-hidden="true"
                className="fixed inset-0 bg-on-surface/35"
                style={{opacity: 0}}
            />
            <div className="fixed inset-0 flex items-end justify-center md:items-center md:p-6 pointer-events-none">
                <DialogPanel
                    ref={panelRef}
                    style={{opacity: 0, willChange: "transform"}}
                    className={`pointer-events-auto relative w-full ${maxWidthClass} ${heightClass} pb-[env(safe-area-inset-bottom)] md:pb-0 flex flex-col bg-background rounded-t-[1.75rem] md:rounded-[1.75rem] shadow-[0_-12px_48px_rgba(24,29,20,0.18)] md:shadow-[0_24px_80px_rgba(24,29,20,0.22)] after:absolute after:inset-x-0 after:top-full after:h-[50vh] after:bg-background md:after:hidden`}
                >
                    <SheetDragContext.Provider value={dragHandlers}>
                        <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden rounded-[inherit]">
                            {/* Grabber — phones only */}
                            <div
                                {...dragHandlers}
                                className="md:hidden absolute top-0 inset-x-0 z-30 flex justify-center pt-2 pb-3 touch-none cursor-grab active:cursor-grabbing"
                            >
                                <div className="sheet-grabber"/>
                            </div>
                            <DialogTitle className="sr-only">{title}</DialogTitle>
                            {children}
                        </div>
                    </SheetDragContext.Provider>
                </DialogPanel>
            </div>
        </Dialog>
    );
}
