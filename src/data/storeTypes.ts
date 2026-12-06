// The contract every data store follows, so screens don't care whether
// data comes from the on-phone sample or from Firebase.
import { createContext, useContext } from 'react';
import type { AppState, Member } from './types';

export type Result = { ok: true; message?: string } | { ok: false; message: string };

export interface StoreValue {
  /** 'sample' = demo data on the phone, 'firebase' = live data. */
  mode: 'sample' | 'firebase';
  ready: boolean;
  state: AppState;
  me: Member | null;
  login: (email: string, password: string) => Promise<Result>;
  resetPassword: (email: string) => Promise<Result>;
  logout: () => Promise<void>;
  book: (classId: string) => Promise<Result>;
  cancel: (classId: string) => Promise<Result>;
  checkIn: (classId: string, brandId: string) => Promise<Result>;
  confirmClass: (classId: string, presentMemberIds: string[]) => Promise<Result>;
  markNoticesRead: () => void;
  requestAccountDeletion: () => Promise<Result>;
  /** Sample mode only. */
  resetSampleData?: () => void;
}

export const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}

export function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export const EMPTY_STATE: AppState = {
  version: 0, members: [], coaches: [], classes: [], bookings: [], checkins: [], brands: [], wallets: {},
  rewards: [], confirmations: [], notices: [], sessionMemberId: null,
};
