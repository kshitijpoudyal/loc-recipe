// Firebase web config. These values are public by design; access is controlled
// by Firestore / Storage security rules (see firestore.rules and storage.rules).
export const firebaseConfig = {
    apiKey: "AIzaSyCIQ6Fdv7mxpib9ykhCYw0Em0xdddhwWII",
    // Set NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN to the app's own domain once Google's
    // OAuth client lists https://<that domain>/__/auth/handler as a redirect URI.
    // next.config.ts proxies /__/auth to Firebase, so Google redirect sign-in
    // then works on browsers that block third-party storage (iOS Safari).
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "loc-recipe.firebaseapp.com",
    projectId: "loc-recipe",
    storageBucket: "loc-recipe.firebasestorage.app",
    messagingSenderId: "397427942472",
    appId: "1:397427942472:web:be949bc3d231689691247d",
    measurementId: "G-BGF2SSQLCM"
};
