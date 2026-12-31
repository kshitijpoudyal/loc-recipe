import {NextResponse} from 'next/server';
import type {UserRecord} from 'firebase-admin/auth';
import {LIBRARY_UID, roleOf} from '@/app/config/roles';
import {daysInWindow, latest, Person, statusOf} from '@/lib/admin/people';
import {asSuperadmin} from '@/lib/admin/server';
import {readSettings} from '@/lib/ai/settings';

export const runtime = 'nodejs';

/** Everything the /admin page shows. */
export async function GET(req: Request) {
    return asSuperadmin(req, async ({auth, db}) => {
        const listAll = async () => {
            const users: UserRecord[] = [];
            let page: string | undefined;
            do {
                const result = await auth.listUsers(1000, page);
                users.push(...result.users);
                page = result.pageToken;
            } while (page);
            return users;
        };
        const [users, roles, activity, ai] = await Promise.all([
            listAll(), db.collection('roles').get(), db.collection('activity').get(), db.doc('settings/ai').get(),
        ]);
        const storedRoles = new Map(roles.docs.map(d => [d.id, d.data().role as unknown]));
        const daysByUid = new Map(activity.docs.map(d => [d.id, (d.data().days ?? []) as string[]]));

        const people = users.map((u): Person => {
            const days = daysByUid.get(u.uid) ?? [];
            // Midday, so a bare date reads as that date in most time zones
            const lastActive = latest(u.metadata.lastRefreshTime, u.metadata.lastSignInTime, days.length ? `${days.at(-1)}T12:00:00Z` : null);
            return {
                uid: u.uid,
                name: u.displayName || u.email || 'No name',
                email: u.email?.toLowerCase() ?? null,
                emailVerified: u.emailVerified,
                role: roleOf(u.uid, storedRoles.get(u.uid)),
                isLibrary: u.uid === LIBRARY_UID,
                status: statusOf(u.disabled, lastActive),
                lastActive,
                joined: latest(u.metadata.creationTime),
                daysActive: daysInWindow(days),
            };
        }).sort((a, b) => (b.lastActive ?? '').localeCompare(a.lastActive ?? ''));

        return NextResponse.json({
            people,
            // The first day anyone was counted, so a low number in the first month isn't misread
            countingSince: [...daysByUid.values()].flat().sort()[0] ?? null,
            ai: readSettings(ai.data(), process.env.AI_ALLOWED_EMAILS),
            hasAiKey: !!process.env.ANTHROPIC_API_KEY,
        }, {headers: {'Cache-Control': 'no-store'}});
    });
}
