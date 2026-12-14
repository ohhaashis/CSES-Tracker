import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const config: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  // Realtime Database (live "online" presence). Optional: without it the counter stays hidden.
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || undefined,
};

/** False when the VITE_FIREBASE_* env vars are missing (e.g. no .env yet). */
export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

export const app = initializeApp(
  isFirebaseConfigured ? config : { apiKey: 'missing', projectId: 'missing', appId: 'missing' },
);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
