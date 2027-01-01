"use client";

import {useEffect, useState} from "react";
import {Menu, MenuButton, MenuItem, MenuItems} from "@headlessui/react";
import Link from "next/link";
import {usePathname, useRouter} from "next/navigation";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {signOut} from "firebase/auth";
import {useAiAccess} from "@/lib/ai/client";
import {auth} from "@/app/config/firebase";
import UserIcon from "@/app/components/baseComponents/UserIcon";
import {usePWAInstall} from "@/app/components/baseComponents/PWAInstallProvider";
import SlidingIndicator from "@/app/components/baseComponents/SlidingIndicator";
import Sheet, {SheetDragArea} from "@/app/components/baseComponents/Sheet";

function Avatar({photoURL, size, onError}: {photoURL?: string | null; size: "sm" | "lg"; onError: () => void}) {
    const box = size === "sm" ? "w-8 h-8" : "w-16 h-16";
    return (
        <span className={`${box} rounded-full overflow-hidden flex items-center justify-center bg-primary-fixed ring-1 ring-on-surface/10 flex-shrink-0`}>
            {photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoURL} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" onError={onError}/>
            ) : (
                <UserIcon className={size === "sm" ? "w-6 h-6 text-primary" : "w-12 h-12 text-primary"}/>
            )}
        </span>
    );
}

export default function NavigationMenu() {
    const [accountSheetOpen, setAccountSheetOpen] = useState(false);
    const [installInstructionsOpen, setInstallInstructionsOpen] = useState(false);
    const [photoError, setPhotoError] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const {user, role} = useAuth();
    const {access: aiAccess} = useAiAccess(user);
    const {canInstall, isInstalled, isIOS, installApp} = usePWAInstall();
    const router = useRouter();
    const pathname = usePathname();

    // Scroll-edge effect: the header only separates from content once content is underneath it
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 4);
        onScroll();
        window.addEventListener("scroll", onScroll, {passive: true});
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    // Guests get no tab bar, so drop the bottom space reserved for it
    useEffect(() => {
        document.documentElement.toggleAttribute("data-guest", !user);
    }, [user]);

    const navLinks = [
        {href: "/", label: "Recipes", icon: "menu_book"},
        {href: "/daily-schedule", label: "Planner", icon: "calendar_month", authOnly: true},
        {
            // With AI on, Create offers ways to get a recipe written; otherwise it is the recipe form.
            // Tapped before that is known, /create waits for the answer and forwards if AI is off.
            href: aiAccess === "off" ? "/add-recipe" : "/create",
            label: "Create", icon: "add_circle", authOnly: true, also: ["/create", "/add-recipe", "/remix"],
        },
        {href: "/login", label: "Sign In", icon: "account_circle", guestOnly: true},
    ].filter((item) => {
        if (item.authOnly) return !!user;
        if (item.guestOnly) return !user;
        return true;
    });

    const photoURL = photoError ? null : user?.photoURL;
    const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/forgot-password";

    const handleLogout = async () => {
        setAccountSheetOpen(false);
        try {
            await signOut(auth);
        } catch (err) {
            console.error("Error signing out:", err);
        }
        router.replace("/login");
    };

    const handleInstall = async () => {
        setAccountSheetOpen(false);
        if (canInstall) {
            await installApp();
        } else {
            setInstallInstructionsOpen(true);
        }
    };

    const isActive = ({href, also}: {href: string; also?: string[]}) =>
        href === "/" ? pathname === "/" : href === "/login" ? isAuthPage : (also ?? [href]).some(h => pathname.startsWith(h));
    const activeHref = navLinks.find(isActive)?.href ?? null;

    return (
        <>
            {/* Top bar — translucent so content scrolls beneath it */}
            <header
                style={{viewTransitionName: "site-header"}}
                className={`vt-chrome fixed top-0 inset-x-0 z-50 material-chrome pt-safe transition-shadow duration-300 ${
                    scrolled ? "shadow-[0_1px_0_rgba(24,29,20,0.08)]" : ""
                } ${isAuthPage ? "hidden md:block" : ""}`}
            >
                <div className="max-w-screen-2xl mx-auto h-14 md:h-16 px-4 sm:px-8 flex items-center justify-between gap-6">
                    <Link href="/" className="pressable text-xl font-headline font-bold text-primary italic tracking-tight">
                        Lochu&apos;s Kitchen
                    </Link>

                    {/* Desktop nav links */}
                    <nav aria-label="Main" className="relative hidden md:flex items-center gap-1">
                        <SlidingIndicator activeKey={activeHref} className="rounded-full bg-primary/10"/>
                        {navLinks.map((item) => {
                            const active = isActive(item);
                            return (
                                <Link
                                    key={item.label}
                                    href={item.href}
                                    aria-current={active ? "page" : undefined}
                                    data-active={active}
                                    className={`pressable px-4 py-2 rounded-full font-body text-[15px] font-medium ${
                                        active
                                            ? "text-primary"
                                            : "text-on-surface-variant hover:text-on-surface hover:bg-on-surface/5"
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Desktop account menu — anchored to, and growing from, the avatar */}
                    <Menu as="div" className="relative hidden md:block">
                        <MenuButton className="pressable rounded-full" aria-label="Account">
                            <Avatar photoURL={photoURL} size="sm" onError={() => setPhotoError(true)}/>
                        </MenuButton>
                        <MenuItems
                            transition
                            anchor={{to: "bottom end", gap: 8}}
                            className="z-[55] w-60 origin-top-right rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl shadow-[0_12px_40px_rgba(24,29,20,0.16)] ring-1 ring-on-surface/5 p-1.5 focus:outline-none transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
                        >
                            <div className="px-3 py-2.5">
                                <p className="font-label text-xs text-on-surface-variant">{user ? "Signed in as" : "Not signed in"}</p>
                                <p className="font-body text-sm text-on-surface font-medium truncate">
                                    {user ? (user.displayName || user.email) : "Guest"}
                                </p>
                            </div>
                            <div className="h-px bg-on-surface/5 mx-2 my-1"/>
                            {!user && (
                                <MenuItem>
                                    <Link href="/login" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-on-surface data-[focus]:bg-on-surface/5">
                                        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">login</span>
                                        Sign in
                                    </Link>
                                </MenuItem>
                            )}
                            {user && (
                                <MenuItem>
                                    <Link href="/my-reels" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-on-surface data-[focus]:bg-on-surface/5">
                                        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">movie</span>
                                        My reels
                                    </Link>
                                </MenuItem>
                            )}
                            {user && (
                                <MenuItem>
                                    <Link href="/nutrition-check" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-on-surface data-[focus]:bg-on-surface/5">
                                        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">fact_check</span>
                                        Nutrition check
                                    </Link>
                                </MenuItem>
                            )}
                            {role === "superadmin" && (
                                <MenuItem>
                                    <Link href="/admin" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-on-surface data-[focus]:bg-on-surface/5">
                                        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">admin_panel_settings</span>
                                        Admin
                                    </Link>
                                </MenuItem>
                            )}
                            {!isInstalled && (
                                <MenuItem>
                                    <button data-count="Install app" onClick={handleInstall} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-on-surface data-[focus]:bg-on-surface/5">
                                        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">install_mobile</span>
                                        Install app
                                    </button>
                                </MenuItem>
                            )}
                            {user && (
                                <MenuItem>
                                    <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-error data-[focus]:bg-error/5">
                                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
                                        Sign out
                                    </button>
                                </MenuItem>
                            )}
                        </MenuItems>
                    </Menu>

                    {/* Mobile account button */}
                    <button
                        className="md:hidden pressable -mr-1 p-1 rounded-full"
                        onClick={() => setAccountSheetOpen(true)}
                        aria-label="Account"
                    >
                        <Avatar photoURL={photoURL} size="sm" onError={() => setPhotoError(true)}/>
                    </button>
                </div>
            </header>

            {/* Mobile tab bar — signed-in only */}
            {user && (
            <nav
                aria-label="Main"
                style={{viewTransitionName: "tab-bar"}}
                className="vt-chrome md:hidden fixed bottom-0 inset-x-0 z-40 material-chrome shadow-[0_-1px_0_rgba(24,29,20,0.08)] pb-safe"
            >
                <div className="relative h-[4.25rem] flex items-stretch justify-around px-2">
                    <SlidingIndicator activeKey={activeHref} className="rounded-full bg-primary/10"/>
                    {navLinks.map((item) => {
                        const active = isActive(item);
                        return (
                            <Link
                                key={item.label}
                                href={item.href}
                                aria-current={active ? "page" : undefined}
                                className={`pressable flex-1 flex flex-col items-center justify-center gap-0.5 ${
                                    active ? "text-primary" : "text-on-surface-variant/80"
                                }`}
                            >
                                <span
                                    className="material-symbols-outlined text-[24px] px-5 py-1 -mt-1"
                                    aria-hidden="true"
                                    data-active={active}
                                    style={active ? {fontVariationSettings: "'FILL' 1, 'wght' 500"} : undefined}
                                >
                                    {item.icon}
                                </span>
                                <span className="font-body text-[11px] font-medium tracking-[0.01em]">{item.label}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
            )}

            {/* Mobile account sheet */}
            <Sheet open={accountSheetOpen} onClose={() => setAccountSheetOpen(false)} title="Account">
                <SheetDragArea className="px-6 pt-8 pb-5 flex items-center gap-4">
                    <Avatar photoURL={photoURL} size="lg" onError={() => setPhotoError(true)}/>
                    <div className="min-w-0">
                        <h2 className="font-headline text-2xl font-bold text-on-surface truncate">
                            {user?.displayName || (user ? "Your account" : "Guest")}
                        </h2>
                        <p className="font-body text-sm text-on-surface-variant truncate">
                            {user ? user.email : "Sign in to plan meals and save recipes"}
                        </p>
                    </div>
                </SheetDragArea>

                <div className="px-4 pb-6 space-y-3">
                    {!user && (
                        <Link
                            href="/login"
                            onClick={() => setAccountSheetOpen(false)}
                            className="pressable flex items-center justify-center w-full h-14 rounded-2xl bg-primary text-on-primary font-body font-semibold"
                        >
                            Sign in
                        </Link>
                    )}
                    <div className="rounded-2xl bg-surface-container-lowest overflow-hidden divide-y divide-on-surface/5">
                        {!user && (
                            <Link
                                href="/register"
                                onClick={() => setAccountSheetOpen(false)}
                                className="flex items-center gap-4 px-4 h-14 hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary" aria-hidden="true">person_add</span>
                                <span className="flex-1 font-body text-on-surface">Create an account</span>
                                <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                            </Link>
                        )}
                        {user && (
                            <Link
                                href="/my-reels"
                                onClick={() => setAccountSheetOpen(false)}
                                className="flex items-center gap-4 px-4 h-14 hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary" aria-hidden="true">movie</span>
                                <span className="flex-1 font-body text-on-surface">My reels</span>
                                <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                            </Link>
                        )}
                        {user && (
                            <Link
                                href="/nutrition-check"
                                onClick={() => setAccountSheetOpen(false)}
                                className="flex items-center gap-4 px-4 h-14 hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary" aria-hidden="true">fact_check</span>
                                <span className="flex-1 font-body text-on-surface">Nutrition check</span>
                                <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                            </Link>
                        )}
                        {role === "superadmin" && (
                            <Link
                                href="/admin"
                                onClick={() => setAccountSheetOpen(false)}
                                className="flex items-center gap-4 px-4 h-14 hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary" aria-hidden="true">admin_panel_settings</span>
                                <span className="flex-1 font-body text-on-surface">Admin</span>
                                <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                            </Link>
                        )}
                        {!isInstalled && (
                            <button data-count="Install app" onClick={handleInstall} className="w-full flex items-center gap-4 px-4 h-14 text-left hover:bg-on-surface/5 active:bg-on-surface/5 transition-colors">
                                <span className="material-symbols-outlined text-primary" aria-hidden="true">install_mobile</span>
                                <span className="flex-1 font-body text-on-surface">Add to Home Screen</span>
                                <span className="material-symbols-outlined text-on-surface-variant/50" aria-hidden="true">chevron_right</span>
                            </button>
                        )}
                        {user && (
                            <button onClick={handleLogout} className="w-full flex items-center gap-4 px-4 h-14 text-left hover:bg-error/5 active:bg-error/5 transition-colors">
                                <span className="material-symbols-outlined text-error" aria-hidden="true">logout</span>
                                <span className="flex-1 font-body text-error">Sign out</span>
                            </button>
                        )}
                    </div>
                    <p className="pt-2 text-center font-body text-xs text-on-surface-variant/70">
                        Powered by{" "}
                        <a href="https://www.kshitijstudio.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">
                            KshitijStudio
                        </a>
                    </p>
                </div>
            </Sheet>

            {/* Install instructions */}
            <Sheet open={installInstructionsOpen} onClose={() => setInstallInstructionsOpen(false)} title="Install app" maxWidthClass="md:max-w-md">
                <SheetDragArea className="px-6 pt-8 pb-2 flex items-center justify-between">
                    <h2 className="font-headline text-2xl font-bold text-on-surface">Install app</h2>
                    <button
                        onClick={() => setInstallInstructionsOpen(false)}
                        aria-label="Close"
                        className="pressable w-8 h-8 rounded-full bg-on-surface/5 flex items-center justify-center text-on-surface-variant"
                    >
                        <span className="material-symbols-outlined icon-turn text-[20px]" aria-hidden="true">close</span>
                    </button>
                </SheetDragArea>
                <div className="px-6 pt-2 pb-8">
                    <p className="font-body text-sm text-on-surface-variant mb-5">
                        {isIOS ? "In Safari:" : "In Chrome or Edge:"}
                    </p>
                    <ol className="space-y-4">
                        {(isIOS
                            ? [
                                <>Tap <strong>Share</strong> <span className="material-symbols-outlined text-base align-middle" aria-hidden="true">ios_share</span> in the toolbar</>,
                                <>Scroll down and tap <strong>Add to Home Screen</strong></>,
                                <>Tap <strong>Add</strong> to confirm</>,
                            ]
                            : [
                                <>Open the browser <strong>menu</strong> (⋮)</>,
                                <>Choose <strong>Install app</strong> or <strong>Add to Home Screen</strong></>,
                            ]
                        ).map((step, i) => (
                            <li key={i} className="flex items-start gap-3">
                                <span className="w-7 h-7 rounded-full bg-primary-fixed text-on-primary-fixed text-sm font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                                <span className="font-body text-[15px] text-on-surface pt-0.5">{step}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            </Sheet>
        </>
    );
}
