import {NextResponse} from 'next/server';
import {SUPERADMIN_UID} from '@/app/config/roles';
import {Admin, firebaseAdmin} from '@/lib/firebaseAdmin';
import {bearerToken, lookupAccount} from '@/lib/verifyIdToken';

const fail = (error: string, status: number) => NextResponse.json({error}, {status});

/** Run an /admin request for the superadmin only. Failures come back as messages the page can show. */
export async function asSuperadmin(req: Request, run: (admin: Admin) => Promise<Response>): Promise<Response> {
    const account = await lookupAccount(bearerToken(req));
    if (!account) return fail('Please sign in again.', 401);
    if (account.uid !== SUPERADMIN_UID) return fail('Only the superadmin can do this.', 403);
    try {
        const admin = firebaseAdmin();
        if (!admin) return fail('The site has no Firebase key yet. Add FIREBASE_SERVICE_ACCOUNT in Vercel, then redeploy.', 503);
        return await run(admin);
    } catch (e) {
        console.error('Admin request failed:', e);
        return fail('That didn’t work. Please try again.', 500);
    }
}

export const badRequest = (error = 'Something was wrong with that request.') => fail(error, 400);

export const readJson = (req: Request): Promise<Record<string, unknown> | null> =>
    req.json().then(b => typeof b === 'object' && b !== null ? b : null, () => null);
