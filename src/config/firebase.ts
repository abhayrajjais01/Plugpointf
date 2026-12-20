import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
} from "firebase/auth";

/**
 * --- WHAT IS FIREBASE? ---
 * Firebase is a tool by Google that handles our "User Accounts".
 * It takes care of checking passwords and Google logins 
 * so our app is secure.
 */

// We tell Firebase who we are by passing these secret keys.
// These are loaded from our '.env' file for safety.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "your-api-key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "your-app.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "your-project-id",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "your-app.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "your-app-id"
};

const isFirebaseConfigComplete = Object.values(firebaseConfig).every(val => val && val !== 'your-api-key' && !(val as string).includes('your-project'));

if (!isFirebaseConfigComplete) {
  console.warn("WARNING: Firebase configuration is incomplete! Some features may not work.");
}

// 1. Fire up the Firebase project
const app = initializeApp(firebaseConfig);

// 2. Turn on the "Authentication" service and export it so
// the rest of the app can use it (see useFirebaseAuth.ts).
//
// We use initializeAuth instead of getAuth so the Google popup helper
// (an iframe plus Google's gapi script, ~128 KB) is NOT loaded on every page.
// The persistence list is the same one getAuth uses, so existing logins are kept.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

// Pass this to signInWithPopup for the Google login. The helper then loads on the
// first Google click. Firebase loads it before opening the popup, so a strict
// browser (e.g. Safari) may block that first popup; the app then asks the user to
// tap again, and the second popup opens at once because the helper is loaded.
export const popupResolver = browserPopupRedirectResolver;

export default app;
