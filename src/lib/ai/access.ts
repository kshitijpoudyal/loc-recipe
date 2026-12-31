import {AiSettings} from './settings';
import {AiAccess} from './types';

/**
 * Anyone can register for the app, but every AI request costs its owner money, so
 * AI is only for the addresses the superadmin allows on /admin. An address counts
 * once it is confirmed; otherwise someone could register with a listed person's
 * email. With no key, or AI switched off, it is off for everyone.
 */
export function aiAccess(
    account: {email?: string; emailVerified?: boolean},
    settings: AiSettings,
    key = process.env.ANTHROPIC_API_KEY,
): AiAccess {
    if (!key || !settings.enabled) return 'off';
    const email = account.email?.trim().toLowerCase();
    if (!email || !settings.allowed.includes(email)) return 'off';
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
