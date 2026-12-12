import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getDatabase, type Database } from 'firebase/database';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export function validateFirebaseEnv(
  env: Record<string, string | undefined>
): boolean {
  return REQUIRED_ENV_KEYS.every((key) => {
    const value = env[key]?.trim();
    return Boolean(value) && !value!.startsWith('your_');
  });
}

const rawEnv: Record<string, string | undefined> = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_DATABASE_URL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = validateFirebaseEnv(rawEnv);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let rtdb: Database | null = null;
let storage: FirebaseStorage | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  const firebaseConfig = {
    apiKey: rawEnv.VITE_FIREBASE_API_KEY,
    authDomain: rawEnv.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: rawEnv.VITE_FIREBASE_DATABASE_URL,
    projectId: rawEnv.VITE_FIREBASE_PROJECT_ID,
    storageBucket: rawEnv.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: rawEnv.VITE_FIREBASE_APP_ID,
  };

  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Ensure auth session persists across page refreshes
  void setPersistence(auth, browserLocalPersistence).catch(() => {});
  db = getFirestore(app);
  rtdb = getDatabase(app);
  storage = getStorage(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { app, auth, db, rtdb, storage, googleProvider };
