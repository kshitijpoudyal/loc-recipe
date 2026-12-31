"use client";

import React, {useLayoutEffect, useRef} from "react";

/**
 * The highlight behind the selected item of a row. Place it as the first child of a `relative`
 * container and mark the selected item with `data-active="true"`; it slides to wherever that is.
 */
export default function SlidingIndicator({activeKey, className = ""}: {activeKey: string | null; className?: string}) {
    const ref = useRef<HTMLSpanElement>(null);

    useLayoutEffect(() => {
        const el = ref.current;
        const row = el?.parentElement;
        if (!el || !row) return;

        const place = () => {
            const target = row.querySelector<HTMLElement>('[data-active="true"]');
            if (!target || !target.offsetWidth) {
                el.style.opacity = "0";
                delete el.dataset.placed;
                return;
            }
            let x = 0;
            let y = 0;
            for (let node: HTMLElement | null = target; node && node !== row; node = node.offsetParent as HTMLElement | null) {
                x += node.offsetLeft;
                y += node.offsetTop;
            }
            el.style.width = `${target.offsetWidth}px`;
            el.style.height = `${target.offsetHeight}px`;
            el.style.transform = `translate(${x}px, ${y}px)`;
            el.style.opacity = "1";
            // The first placement (and any after being hidden) jumps; only moves between items slide
            if (!el.dataset.placed) {
                el.style.transitionProperty = "none";
                void el.offsetWidth;
                el.style.transitionProperty = "";
                el.dataset.placed = "true";
            }
        };

        place();
        const observer = new ResizeObserver(place);
        observer.observe(row);
        for (const child of row.children) if (child !== el) observer.observe(child);
        return () => observer.disconnect();
    }, [activeKey]);

    return <span ref={ref} aria-hidden="true" style={{opacity: 0}} className={`sliding-indicator ${className}`}/>;
}
