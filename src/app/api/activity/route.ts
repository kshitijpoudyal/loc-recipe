import {NextResponse} from 'next/server';
import {addDay, parseDay} from '@/lib/admin/people';
import {readJson} from '@/lib/admin/server';
import {firebaseAdmin} from '@/lib/firebaseAdmin';
import {bearerToken, lookupAccount} from '@/lib/verifyIdToken';

export const runtime = 'nodejs';

/** Note that the signed-in person used the app today. Only the date is kept. */
export async function POST(req: Request) {
    const account = await lookupAccount(bearerToken(req));
    if (!account) return new NextResponse(null, {status: 401});
    const day = parseDay((await readJson(req))?.day);
    if (!day) return new NextResponse(null, {status: 400});
    try {
        const db = firebaseAdmin()?.db;
        if (!db) return new NextResponse(null, {status: 503});
        const ref = db.doc(`activity/${account.uid}`);
        await db.runTransaction(async tx => {
            const days = ((await tx.get(ref)).data()?.days ?? []) as string[];
            if (!days.includes(day)) tx.set(ref, {days: addDay(days, day)});
        });
        return new NextResponse(null, {status: 204});
    } catch (e) {
        console.error('Couldn’t record activity:', e);
        return new NextResponse(null, {status: 500});
    }
}
