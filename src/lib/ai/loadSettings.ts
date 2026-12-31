import {firebaseAdmin} from '@/lib/firebaseAdmin';
import {AiSettings, readSettings} from './settings';

/** The settings in force now. Server only. Throws when they can't be read, and callers then treat AI as off. */
export async function loadAiSettings(): Promise<AiSettings> {
    const stored = await firebaseAdmin()?.db.doc('settings/ai').get();
    return readSettings(stored?.data(), process.env.AI_ALLOWED_EMAILS);
}
