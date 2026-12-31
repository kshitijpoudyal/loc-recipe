import {prefersReducedMotion} from "@/app/utils/spring";

let collapsing = false;

/**
 * Folds a list row away, then calls `remove`. Rows are identified by position, so a second removal
 * waits its turn: taps during the ~200ms fold are ignored rather than hitting the wrong row.
 */
export function collapseRow(button: HTMLElement, remove: () => void) {
    if (collapsing) return;
    const row = button.closest<HTMLElement>("[data-row]");
    if (!row || prefersReducedMotion()) {
        remove();
        return;
    }
    collapsing = true;
    const {marginTop, paddingTop, paddingBottom} = getComputedStyle(row);
    row.style.overflow = "hidden";
    const animation = row.animate(
        [
            {height: `${row.offsetHeight}px`, opacity: 1, marginTop, paddingTop, paddingBottom},
            {height: "0px", opacity: 0, marginTop: "0px", paddingTop: "0px", paddingBottom: "0px"},
        ],
        {duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards"},
    );
    const done = () => {
        if (!collapsing) return;
        collapsing = false;
        remove();
        // The element may live on showing the next row's content, so restore it once React has rendered
        requestAnimationFrame(() => {
            animation.cancel();
            row.style.overflow = "";
        });
    };
    animation.onfinish = done;
    animation.oncancel = done;
}
