import {auth, db} from "@/app/config/firebase";
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    signInWithRedirect,
    GoogleAuthProvider,
    updateProfile,
    User,
    UserCredential,
    getRedirectResult,
    sendPasswordResetEmail,
} from 'firebase/auth';
import {doc, setDoc, getDoc} from 'firebase/firestore';
import {authErrorCode} from "@/app/utils/auth/authErrors";
import {readTaste, TastePrefs} from "@/lib/ai/taste";

export const saveUserProfile = async (uid: string, displayName: string, email: string) => {
    await setDoc(doc(db, 'users', uid), { displayName, email }, { merge: true });
};

// The profile doc is a convenience copy; signing in must not fail because of it.
const saveUserProfileQuietly = async (user: User) => {
    try {
        await saveUserProfile(user.uid, user.displayName ?? '', user.email ?? '');
    } catch (err) {
        console.error("Couldn't save user profile:", err);
    }
};

export const getUserDisplayName = async (uid: string): Promise<string | null> => {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data().displayName ?? null) : null;
};

export const handleGoogleRedirectResult = async (): Promise<UserCredential | null> => {
    const result = await getRedirectResult(auth);
    if (result) await saveUserProfileQuietly(result.user);
    return result;
};

const googleProvider = () => {
    const provider = new GoogleAuthProvider();
    // Always show the account chooser, so a shared device doesn't silently reuse the last Google account.
    provider.setCustomParameters({prompt: 'select_account'});
    return provider;
};

/**
 * Popup first on every device. Redirect sign-in breaks on browsers that block
 * third-party storage (Safari, Chrome on iOS, Firefox) unless the app serves
 * /__/auth from its own domain, so it is only a fallback for when popups can't open.
 * Returns null when the page is navigating away for a redirect sign-in.
 */
export const signInWithGoogle = async (): Promise<UserCredential | null> => {
    const provider = googleProvider();
    try {
        const credential = await signInWithPopup(auth, provider);
        await saveUserProfileQuietly(credential.user);
        return credential;
    } catch (err: unknown) {
        const code = authErrorCode(err);
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
            await signInWithRedirect(auth, provider);
            return null;
        }
        throw err;
    }
};

export const registerWithEmail = async (displayName: string, email: string, password: string) => {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    // The account exists from here on; a failure below must not be reported as "registration failed".
    try {
        await updateProfile(credential.user, { displayName });
        // Push the new name to listeners (the nav reads user.displayName).
        await credential.user.reload();
    } catch (err) {
        console.error("Couldn't set display name:", err);
    }
    try {
        await saveUserProfile(credential.user.uid, displayName, email);
    } catch (err) {
        console.error("Couldn't save user profile:", err);
    }
    return credential;
};

export const authenticateUser = async (email: string, password: string) => {
    return signInWithEmailAndPassword(auth, email, password);
}

export function getSignedInUser(): User | null {
    return auth.currentUser;
}

export const logoutUser = async () => {
    await auth.signOut();
};

/**
 * Sends the reset email. The link in it brings the person back to /login once
 * they've chosen a new password. If this domain isn't on Firebase's authorized
 * list, send the plain email rather than failing.
 */
export const sendPasswordReset = async (email: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : null;
    if (origin) {
        try {
            await sendPasswordResetEmail(auth, email, {url: `${origin}/login`});
            return;
        } catch (err) {
            const code = authErrorCode(err);
            if (code !== 'auth/unauthorized-continue-uri' && code !== 'auth/invalid-continue-uri') throw err;
        }
    }
    await sendPasswordResetEmail(auth, email);
};

/** AI taste settings live on the profile doc, which only its owner can read. */
export const fetchTaste = async (uid: string): Promise<TastePrefs> => {
    const snap = await getDoc(doc(db, 'users', uid));
    return readTaste(snap.data()?.taste);
};

export const saveTaste = async (uid: string, taste: TastePrefs) => {
    await setDoc(doc(db, 'users', uid), {taste}, {merge: true});
};

/** The never-suggest list, read fresh before each AI request so an avoided food can't slip through. */
export const fetchNeverList = async (uid: string): Promise<string[]> => {
    try {
        return (await fetchTaste(uid)).never;
    } catch (e) {
        console.error("Couldn't load the never-suggest list:", e);
        throw new Error("Couldn’t load the foods you avoid. Check your connection and try again.");
    }
};
