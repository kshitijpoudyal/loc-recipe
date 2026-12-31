import {AiModelId, DEFAULT_MODEL, isModelId} from './models';

/** What the superadmin controls on /admin, stored in `settings/ai`. */
export interface AiSettings {
    enabled: boolean;
    model: AiModelId;
    /** Lower-case sign-in emails that may use AI. */
    allowed: string[];
}

export type AiChange = {enabled: boolean} | {model: AiModelId} | {email: string; allowed: boolean};

export const MAX_ALLOWED = 200;

export const normalizeEmail = (v: unknown): string | null => {
    const email = typeof v === 'string' ? v.trim().toLowerCase() : '';
    return email.length <= 254 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) ? email : null;
};

/** "A@x.com, b@y.com" -> lower-case addresses. */
export const parseAllowlist = (value: string | undefined): string[] =>
    [...new Set((value ?? '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean))];

/**
 * Settings from the stored document. Before the first change on /admin there is no
 * document, and AI_ALLOWED_EMAILS says who may use AI. Anything unreadable counts as off.
 */
export function readSettings(stored: Record<string, unknown> | undefined, envList?: string): AiSettings {
    if (!stored) return {enabled: true, model: DEFAULT_MODEL, allowed: parseAllowlist(envList)};
    return {
        enabled: stored.enabled === true,
        model: isModelId(stored.model) ? stored.model : DEFAULT_MODEL,
        allowed: (Array.isArray(stored.allowed) ? stored.allowed : []).filter((e): e is string => typeof e === 'string'),
    };
}

export function applyChange(settings: AiSettings, change: AiChange): AiSettings {
    if (!('email' in change)) return {...settings, ...change};
    const others = settings.allowed.filter(e => e !== change.email);
    return {...settings, allowed: change.allowed ? [...others, change.email].sort() : others};
}

/** A checked change from a request body, or null. */
export function parseChange(body: unknown): AiChange | null {
    if (typeof body !== 'object' || body === null) return null;
    const b = body as Record<string, unknown>;
    if (typeof b.enabled === 'boolean') return {enabled: b.enabled};
    if (isModelId(b.model)) return {model: b.model};
    const email = normalizeEmail(b.email);
    return email && typeof b.allowed === 'boolean' ? {email, allowed: b.allowed} : null;
}
