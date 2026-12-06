// Picks the data store: live Firebase once src/firebase/config.ts is filled in, sample data until then.
import React from 'react';
import { isFirebaseConfigured } from '../firebase/config';
import { FirebaseStoreProvider } from './firebaseStore';
import { SampleStoreProvider } from './sampleStore';

export { titleCase, useStore } from './storeTypes';
export type { Result, StoreValue } from './storeTypes';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  return isFirebaseConfigured ? <FirebaseStoreProvider>{children}</FirebaseStoreProvider> : <SampleStoreProvider>{children}</SampleStoreProvider>;
}
