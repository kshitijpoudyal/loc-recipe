// Where to send someone after they sign in. Only same-site paths are allowed,
// so a crafted link like /login?next=https://evil.example can't bounce users off-site.

const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/logout"];

export function safeNextPath(raw: string | null | undefined): string {
    if (!raw) return "/";
    let path: string;
    try {
        path = decodeURIComponent(raw).trim();
    } catch {
        return "/";
    }
    // Must be a single-slash absolute path: rejects "//host", "/\host", "http:", "javascript:".
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
    // Control characters (tabs, newlines) are stripped by browsers and can smuggle "//".
    if (/[\u0000-\u001f\u007f]/.test(path)) return "/";
    const pathname = path.split(/[?#]/)[0];
    if (AUTH_PAGES.some(p => pathname === p || pathname.startsWith(p + "/"))) return "/";
    return path;
}

/** Reads ?next= from the current URL (client only). */
export function nextPathFromLocation(): string {
    if (typeof window === "undefined") return "/";
    return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

export function loginUrlFor(currentPath: string | null | undefined): string {
    const next = safeNextPath(currentPath);
    return next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
}
