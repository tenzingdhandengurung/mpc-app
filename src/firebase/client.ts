// Creates the Firebase connection once, for the whole app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth, initializeAuth, Persistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { Platform } from 'react-native';
import { activeConfig, FUNCTIONS_REGION, useEmulator } from './config';

function create() {
  const app = getApps().length ? getApp() : initializeApp(activeConfig);
  let auth: Auth;
  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    // The phone-only helper is in the React Native build of @firebase/auth, but its type
    // information isn't published under 'firebase/auth', so load it directly here.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getReactNativePersistence } = require('@firebase/auth') as {
      getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
    };
    try {
      // Keeps members logged in between app launches.
      auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    } catch {
      auth = getAuth(app); // already initialised (e.g. after a hot reload)
    }
  }
  const db = getFirestore(app);
  const functions = getFunctions(app, FUNCTIONS_REGION);
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  }
  return { app, auth, db, functions };
}

let cached: ReturnType<typeof create> | null = null;
export function firebase() {
  if (!cached) cached = create();
  return cached;
}
