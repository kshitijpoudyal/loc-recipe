import {firebaseConfig} from '@/app/config/firebaseConfig';

export interface Account {
    uid: string;
    email?: string;
    emailVerified?: boolean;
}

/**
 * Verify a Firebase Auth ID token server-side without firebase-admin, using
 * the Identity Toolkit lookup endpoint (it rejects expired or forged tokens).
 * Returns the account it belongs to, or null if the token is not valid.
 */
export async function lookupAccount(idToken: string | null | undefined): Promise<Account | null> {
    if (!idToken) return null;
    try {
        const res = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
            {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({idToken}),
                signal: AbortSignal.timeout(5000),
            },
        );
        if (!res.ok) return null;
        const data = await res.json() as {users?: {localId?: string; email?: string; emailVerified?: boolean}[]};
        const user = data.users?.[0];
        return user?.localId ? {uid: user.localId, email: user.email, emailVerified: user.emailVerified} : null;
    } catch {
        return null;
    }
}

/** The uid a valid ID token belongs to, or null. */
export async function verifyIdToken(idToken: string | null | undefined): Promise<string | null> {
    return (await lookupAccount(idToken))?.uid ?? null;
}

export function bearerToken(req: Request): string | null {
    const header = req.headers.get('authorization') ?? '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    return match ? match[1] : null;
}
