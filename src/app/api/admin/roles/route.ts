import {NextResponse} from 'next/server';
import {LIBRARY_UID, SUPERADMIN_UID} from '@/app/config/roles';
import {asSuperadmin, badRequest, readJson} from '@/lib/admin/server';

export const runtime = 'nodejs';

/** Make someone an admin or a user. */
export async function PUT(req: Request) {
    return asSuperadmin(req, async ({auth, db}) => {
        const {uid, role} = await readJson(req) ?? {};
        if (typeof uid !== 'string' || !uid || (role !== 'admin' && role !== 'user')) return badRequest();
        if (uid === SUPERADMIN_UID || uid === LIBRARY_UID) return badRequest('That account’s role can’t be changed.');
        const {users} = await auth.getUsers([{uid}]);
        if (!users.length) return badRequest('That account no longer exists.');
        // "user" is stored too: without a document, the first admins would be admins again.
        await db.doc(`roles/${uid}`).set({role});
        return NextResponse.json({role});
    });
}
