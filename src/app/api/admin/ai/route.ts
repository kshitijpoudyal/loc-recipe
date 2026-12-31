import {NextResponse} from 'next/server';
import {asSuperadmin, badRequest, readJson} from '@/lib/admin/server';
import {applyChange, MAX_ALLOWED, parseChange, readSettings} from '@/lib/ai/settings';

export const runtime = 'nodejs';

/** Change one AI setting, and return them all as they now stand. */
export async function PATCH(req: Request) {
    return asSuperadmin(req, async ({db}) => {
        const change = parseChange(await readJson(req));
        if (!change) return badRequest('That doesn’t look right. Check the email address.');
        const ref = db.doc('settings/ai');
        // Two quick changes must not undo each other
        const next = await db.runTransaction(async tx => {
            const settings = applyChange(readSettings((await tx.get(ref)).data(), process.env.AI_ALLOWED_EMAILS), change);
            if (settings.allowed.length > MAX_ALLOWED) return null;
            tx.set(ref, settings);
            return settings;
        });
        return next ? NextResponse.json(next) : badRequest(`The list can hold ${MAX_ALLOWED} people.`);
    });
}
