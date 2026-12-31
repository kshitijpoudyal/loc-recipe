import {App, cert, getApps, initializeApp} from 'firebase-admin/app';
import {Auth, getAuth} from 'firebase-admin/auth';
import {Firestore, getFirestore} from 'firebase-admin/firestore';
import {firebaseConfig} from '@/app/config/firebaseConfig';

export interface Admin {
    auth: Auth;
    db: Firestore;
}

let admin: Admin | null = null;

/**
 * Firebase with the server's own access, which skips the security rules: check who
 * is asking before using it. Null until FIREBASE_SERVICE_ACCOUNT holds a service
 * account key (the JSON file's content). Server only.
 */
export function firebaseAdmin(): Admin | null {
    if (admin) return admin;
    const key = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!key) return null;
    let app: App;
    try {
        app = getApps()[0] ?? initializeApp({credential: cert(JSON.parse(key)), projectId: firebaseConfig.projectId});
    } catch {
        // The parser's own message can quote the key, so it is never logged.
        throw new Error('FIREBASE_SERVICE_ACCOUNT isn’t a valid service account key.');
    }
    admin = {auth: getAuth(app), db: getFirestore(app)};
    return admin;
}
