import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  connectAuthEmulator,
  getAuth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  Firestore,
  getFirestore,
} from "firebase/firestore";
import {
  connectStorageEmulator,
  FirebaseStorage,
  getStorage,
} from "firebase/storage";
import rawFirebaseConfig from "./firebase-config.json";

export interface WebFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  databaseId?: string;
}

const resolvedConfig: WebFirebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    rawFirebaseConfig.apiKey ||
    "",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    rawFirebaseConfig.authDomain ||
    "",
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    rawFirebaseConfig.projectId ||
    "",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    rawFirebaseConfig.storageBucket ||
    "",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    rawFirebaseConfig.messagingSenderId ||
    "",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    rawFirebaseConfig.appId ||
    "",
  databaseId:
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID ||
    rawFirebaseConfig.databaseId ||
    "(default)",
};

export const useFirebaseEmulator =
  process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true";

export const isFirebaseConfigured = Boolean(
  (resolvedConfig.apiKey &&
    resolvedConfig.projectId &&
    resolvedConfig.appId) ||
    useFirebaseEmulator
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  const effectiveConfig = useFirebaseEmulator
    ? {
        apiKey: resolvedConfig.apiKey || "demo-ortho-api-key",
        authDomain:
          resolvedConfig.authDomain || "ortho-clinic-mansour.firebaseapp.com",
        projectId: resolvedConfig.projectId || "ortho-clinic-mansour",
        storageBucket:
          resolvedConfig.storageBucket ||
          "ortho-clinic-mansour.firebasestorage.app",
        messagingSenderId: resolvedConfig.messagingSenderId || "100000000000",
        appId: resolvedConfig.appId || "1:100000000000:web:orthoclinic2026",
      }
    : resolvedConfig;

  app = getApps().length > 0 ? getApp() : initializeApp(effectiveConfig);
  auth = getAuth(app);
  db =
    resolvedConfig.databaseId && resolvedConfig.databaseId !== "(default)"
      ? getFirestore(app, resolvedConfig.databaseId)
      : getFirestore(app);
  storage = getStorage(app);

  if (
    useFirebaseEmulator &&
    typeof window !== "undefined" &&
    !emulatorsConnected
  ) {
    emulatorsConnected = true;
    try {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
      connectStorageEmulator(storage, "127.0.0.1", 9199);
    } catch {
      // Already connected during HMR
    }
  }
}

export { app, auth, db, storage, resolvedConfig };
