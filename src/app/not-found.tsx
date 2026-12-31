import Link from "next/link";

export default function NotFound() {
    return (
        <section className="min-h-[80dvh] flex items-center justify-center px-6 pt-[calc(3.5rem+env(safe-area-inset-top))]">
            <div className="max-w-md text-center rise-in">
                <span className="material-symbols-outlined text-6xl text-primary-container" aria-hidden="true">soup_kitchen</span>
                <p className="mt-4 font-label text-sm font-semibold text-primary">404</p>
                <h1 className="mt-2 font-headline text-4xl sm:text-5xl font-bold text-on-surface">
                    Page not found
                </h1>
                <p className="mt-4 font-body text-lg text-on-surface-variant">
                    This page isn’t on the menu. It may have moved, or the link might be wrong.
                </p>
                <Link
                    href="/"
                    className="pressable lift mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-primary text-on-primary font-body font-semibold"
                >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
                    Back to recipes
                </Link>
            </div>
        </section>
    );
}
