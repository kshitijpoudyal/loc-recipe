// Import the necessary functions from Firebase SDK
import {initializeApp} from 'firebase/app';
import {getFirestore} from 'firebase/firestore';
import {getStorage} from "firebase/storage";
import {getAuth} from 'firebase/auth';
import {firebaseConfig} from './firebaseConfig';
import {LIBRARY_UID} from './roles';

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// export instances
export const db = getFirestore(app);
export const storage = getStorage(app); // Firebase Storage instance
export const auth = getAuth(app);
export const globalUserId = LIBRARY_UID;
export const userRecipeCol = (userId: string) => `users/${userId}/recipe`;
export const userScheduleCol = (userId: string) => `users/${userId}/dailySchedule`;
