// Firebase web app settings, from Firebase console > Project settings > Your apps.
// These are not secret: they only say which project to talk to. Security comes from
// firestore.rules and the Cloud Functions. While apiKey is empty the app runs on sample data.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/** Region the Cloud Functions run in. Must match functions/src/index.ts. */
export const FUNCTIONS_REGION = 'asia-south1';

/** Testing only: EXPO_PUBLIC_FIREBASE_EMULATOR=1 points the app at the local Firebase emulators. */
export const useEmulator = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR === '1';

export const activeConfig = useEmulator
  ? { ...firebaseConfig, apiKey: 'demo-key', projectId: 'demo-mpc', authDomain: 'demo-mpc.firebaseapp.com' }
  : firebaseConfig;

export const isFirebaseConfigured = useEmulator || (firebaseConfig.apiKey.length > 0 && firebaseConfig.projectId.length > 0);
