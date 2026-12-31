// Import the necessary functions from Firebase SDK
import {initializeApp} from 'firebase/app';
import {getFirestore} from 'firebase/firestore';
import {getStorage} from "firebase/storage";
import {getAuth} from 'firebase/auth';
import {firebaseConfig} from './firebaseConfig';

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// export instances
export const db = getFirestore(app);
export const storage = getStorage(app); // Firebase Storage instance
export const auth = getAuth(app);
export const globalUserId = "fYuhY5ZiduetO4dt73VU1RElYiV2";
/** admin@recipe.kshitijstudio.com. Keep in step with isAdmin() in firestore.rules, which is what enforces it. */
const adminUserIds = ["QNHVaWvVBSYQ6wRe0BeQZOIypE92"];
/** May manage every recipe, whoever wrote it. */
export const isAdminUser = (uid?: string | null) => !!uid && (uid === globalUserId || adminUserIds.includes(uid));
export const canManageRecipe = (uid: string | undefined | null, recipe: {createdBy?: string}) =>
    !!uid && (recipe.createdBy === uid || (isAdminUser(uid) && !!recipe.createdBy));
export const userRecipeCol = (userId: string) => `users/${userId}/recipe`;
export const userScheduleCol = (userId: string) => `users/${userId}/dailySchedule`;
