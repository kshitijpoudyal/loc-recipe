import {AiAccess} from './types';

/** "A@x.com, b@y.com" -> a set of lower-case addresses. */
export function parseAllowlist(value: string | undefined): Set<string> {
    return new Set((value ?? '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean));
}

/**
 * Anyone can register for the app, but every AI request costs its owner money,
 * so AI is only for the addresses listed in AI_ALLOWED_EMAILS. An address counts
 * once it is confirmed; otherwise someone could register with a listed person's
 * email. With no key or no list, AI is off for everyone.
 */
export function aiAccess(
    account: {email?: string; emailVerified?: boolean},
    env: {ANTHROPIC_API_KEY?: string; AI_ALLOWED_EMAILS?: string},
): AiAccess {
    if (!env.ANTHROPIC_API_KEY) return 'off';
    const email = account.email?.trim().toLowerCase();
    if (!email || !parseAllowlist(env.AI_ALLOWED_EMAILS).has(email)) return 'off';
    return account.emailVerified ? 'ready' : 'verify';
}

/**
 * A brake on runaway use: at most `max` requests per person in any `windowMs`.
 * It lives in one server's memory, so it is a courtesy limit; the spend limit in
 * the Claude Console is the real ceiling.
 */
export function createRateLimiter(max: number, windowMs: number) {
    const hits = new Map<string, number[]>();
    return (key: string, now = Date.now()): boolean => {
        const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs);
        const allowed = recent.length < max;
        if (allowed) recent.push(now);
        hits.set(key, recent);
        return allowed;
    };
}
