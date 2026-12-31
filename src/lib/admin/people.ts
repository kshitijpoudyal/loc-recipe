import {UserRole} from '@/app/config/roles';

// How the /admin page describes people. Days are "YYYY-MM-DD".

export const WINDOW_DAYS = 30;
/** Days of use kept per person. */
export const KEEP_DAYS = 90;

const DAY = 24 * 60 * 60 * 1000;

export type PersonStatus = 'active' | 'quiet' | 'disabled';

export interface Person {
    uid: string;
    name: string;
    email: string | null;
    /** AI needs a confirmed address. */
    emailVerified: boolean;
    role: UserRole;
    /** The shared library's own account, not a person. */
    isLibrary: boolean;
    status: PersonStatus;
    /** ISO times, or null when Firebase has none. */
    lastActive: string | null;
    joined: string | null;
    /** Days used in the last 30. */
    daysActive: number;
}

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY;
const today = (now: number) => Math.floor(now / DAY);

/**
 * The day to record, from the person's own calendar, or null. Theirs can be a day
 * either side of UTC, so anything further out is refused.
 */
export function parseDay(v: unknown, now = Date.now()): string | null {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const n = dayNumber(v);
    return Number.isInteger(n) && Math.abs(n - today(now)) <= 1 ? v : null;
}

/** Add a day to someone's record, once, dropping the oldest. */
export function addDay(days: string[], day: string): string[] {
    const oldest = dayNumber(day) - KEEP_DAYS;
    return [...new Set([...days, day])].filter(d => dayNumber(d) > oldest).sort();
}

export const daysInWindow = (days: string[], now = Date.now()): number =>
    days.filter(d => dayNumber(d) > today(now) - WINDOW_DAYS).length;

/** The latest of several times Firebase or the app recorded, as an ISO time. */
export function latest(...times: (string | null | undefined)[]): string | null {
    const known = times.map(t => t ? Date.parse(t) : NaN).filter(Number.isFinite);
    return known.length ? new Date(Math.max(...known)).toISOString() : null;
}

export function statusOf(disabled: boolean, lastActive: string | null, now = Date.now()): PersonStatus {
    if (disabled) return 'disabled';
    return lastActive && now - Date.parse(lastActive) < WINDOW_DAYS * DAY ? 'active' : 'quiet';
}
