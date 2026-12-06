// The app's data store. For now it keeps SAMPLE data on the phone.
// When Firebase is connected, these same actions will talk to Firestore and
// Cloud Functions instead (coins will only ever be changed on the server).
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AppState, Checkin, Member } from './types';
import { buildSampleState, dayKey, DATA_VERSION, SAMPLE_LOGINS } from './sample';
import {
  activeBookings, cancelCutoff, checkinWindow, COINS_PER_CHECKIN, goalBrandId, myBooking, myCheckin,
  shortTime, streakAfterToday, waitlist, walletKey,
} from './logic';

const STORAGE_KEY = 'mpc-state-v1';

type Stored = AppState & { seedDay: string };

type Result = { ok: true; message?: string } | { ok: false; message: string };

interface StoreValue {
  ready: boolean;
  state: Stored;
  me: Member | null;
  login: (email: string, password: string) => Result;
  logout: () => void;
  book: (classId: string) => Result;
  cancel: (classId: string) => Result;
  checkIn: (classId: string, brandId: string) => Result;
  confirmClass: (classId: string, presentMemberIds: string[]) => Result;
  markNoticesRead: () => void;
  requestAccountDeletion: () => Result;
  resetSampleData: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

let idSeq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}-${(idSeq++).toString(36)}`;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Stored>(() => buildSampleState());
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  const stateRef = useRef(state);

  // Runs the change right away (so actions can report what happened), then re-renders.
  const update = useCallback((fn: (s: Stored) => Stored) => {
    const next = fn(stateRef.current);
    if (next !== stateRef.current) {
      stateRef.current = next;
      setState(next);
    }
  }, []);

  // Load saved data. Sample data is rebuilt each new day so the demo always has "today" classes.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as Stored;
        if (saved.version === DATA_VERSION && saved.seedDay === dayKey(new Date())) {
          update(() => saved);
        } else {
          update(() => ({ ...buildSampleState(), sessionMemberId: saved.sessionMemberId ?? null }));
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, [update]);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const me = useMemo(() => state.members.find((m) => m.id === state.sessionMemberId) ?? null, [state]);

  const login = useCallback((email: string, password: string): Result => {
    const entry = SAMPLE_LOGINS[email.trim().toLowerCase()];
    if (!entry || entry.password !== password) {
      return { ok: false, message: "That email and password don't match. Check your welcome email or ask the front desk." };
    }
    update((s) => ({ ...s, sessionMemberId: entry.memberId }));
    return { ok: true };
  }, [update]);

  const logout = useCallback(() => update((s) => ({ ...s, sessionMemberId: null })), [update]);

  const book = useCallback((classId: string): Result => {
    let result: Result = { ok: false, message: 'Something went wrong. Please try again.' };
    update((s) => {
      const meId = s.sessionMemberId;
      const cls = s.classes.find((c) => c.id === classId);
      if (!meId || !cls) return s;
      if (myBooking(s, meId, classId)) {
        result = { ok: true, message: "You're already on this one." };
        return s;
      }
      if (new Date(cls.start).getTime() + cls.durationMin * 60000 < Date.now()) {
        result = { ok: false, message: 'This class has already finished.' };
        return s;
      }
      const full = activeBookings(s, classId).length >= cls.capacity;
      result = { ok: true, message: full ? "You're on the waitlist. We'll move you in if a spot opens." : "You're in. See you on the floor." };
      return {
        ...s,
        bookings: [...s.bookings, { id: newId('b'), memberId: meId, classId, status: full ? 'waitlist' : 'booked', createdAt: new Date().toISOString() }],
      };
    });
    return result;
  }, [update]);

  const cancel = useCallback((classId: string): Result => {
    let result: Result = { ok: false, message: 'Something went wrong. Please try again.' };
    update((s) => {
      const meId = s.sessionMemberId;
      const cls = s.classes.find((c) => c.id === classId);
      const mine = meId ? myBooking(s, meId, classId) : undefined;
      if (!meId || !cls || !mine) return s;
      if (mine.status === 'booked' && Date.now() > cancelCutoff(cls).getTime()) {
        result = { ok: false, message: `Free cancel closed at ${shortTime(cancelCutoff(cls).toISOString())}. Please speak to the front desk.` };
        return s;
      }
      let bookings = s.bookings.map((b) => (b.id === mine.id ? { ...b, status: 'cancelled' as const } : b));
      // A spot opened: move the first person on the waitlist in.
      if (mine.status === 'booked') {
        const next = waitlist({ ...s, bookings }, classId)[0];
        if (next) bookings = bookings.map((b) => (b.id === next.id ? { ...b, status: 'booked' as const } : b));
      }
      result = { ok: true, message: mine.status === 'waitlist' ? "You've left the waitlist." : 'Booking cancelled. No charge.' };
      return { ...s, bookings };
    });
    return result;
  }, [update]);

  const checkIn = useCallback((classId: string, brandId: string): Result => {
    let result: Result = { ok: false, message: 'Something went wrong. Please try again.' };
    update((s) => {
      const meId = s.sessionMemberId;
      const cls = s.classes.find((c) => c.id === classId);
      if (!meId || !cls) return s;
      const booking = myBooking(s, meId, classId);
      if (!booking || booking.status === 'waitlist') {
        result = { ok: false, message: 'You need a booked spot to check in.' };
        return s;
      }
      if (myCheckin(s, meId, classId)) {
        result = { ok: true, message: 'Already checked in.' };
        return s;
      }
      const w = checkinWindow(cls);
      if (w !== 'open') {
        result = { ok: false, message: w === 'early' ? 'Check-in opens 15 minutes before class.' : 'Check-in for this class has closed.' };
        return s;
      }
      const c: Checkin = {
        id: newId('ci'), memberId: meId, classId, time: new Date().toISOString(), brandId,
        coins: COINS_PER_CHECKIN, status: 'pending',
      };
      result = { ok: true };
      return { ...s, checkins: [...s.checkins, c] };
    });
    return result;
  }, [update]);

  // Coach ticks who came after class. This releases coins for everyone ticked
  // and rejects check-ins for anyone unticked. (Cloud Function later.)
  const confirmClass = useCallback((classId: string, presentMemberIds: string[]): Result => {
    let result: Result = { ok: false, message: 'Something went wrong. Please try again.' };
    update((s) => {
      const coach = s.members.find((m) => m.id === s.sessionMemberId);
      const cls = s.classes.find((c) => c.id === classId);
      if (!coach || !cls || (coach.role !== 'coach' && coach.role !== 'admin')) return s;
      if (s.confirmations.some((c) => c.classId === classId)) {
        result = { ok: true, message: 'This class is already confirmed.' };
        return s;
      }
      const nowIso = new Date().toISOString();
      const today = dayKey(new Date());
      const present = new Set(presentMemberIds);
      let { checkins, bookings, members, wallets, notices } = s;
      wallets = { ...wallets };
      notices = [...notices];

      // Unticked check-ins are rejected: no coins.
      checkins = checkins.map((c) =>
        c.classId === classId && c.status === 'pending' && !present.has(c.memberId)
          ? { ...c, status: 'rejected' as const, confirmedBy: coach.id, confirmedAt: nowIso }
          : c,
      );

      for (const memberId of present) {
        const member = members.find((m) => m.id === memberId);
        if (!member) continue;
        let ci = checkins.find((c) => c.classId === classId && c.memberId === memberId && c.status === 'pending');
        if (ci) {
          const confirmed = { ...ci, status: 'confirmed' as const, confirmedBy: coach.id, confirmedAt: nowIso };
          checkins = checkins.map((c) => (c.id === ci!.id ? confirmed : c));
          ci = confirmed;
        } else {
          // Came but didn't tap check-in (or a walk-in): coins go to their goal brand.
          ci = {
            id: newId('ci'), memberId, classId, time: nowIso, brandId: goalBrandId(s, member), coins: COINS_PER_CHECKIN,
            status: 'confirmed', confirmedBy: coach.id, confirmedAt: nowIso,
          };
          checkins = [...checkins, ci];
        }
        const key = walletKey(memberId, ci.brandId);
        wallets[key] = (wallets[key] ?? 0) + ci.coins;

        const existing = bookings.find((b) => b.classId === classId && b.memberId === memberId && b.status !== 'cancelled');
        bookings = existing
          ? bookings.map((b) => (b.id === existing.id ? { ...b, status: 'attended' as const } : b))
          : [...bookings, { id: newId('b'), memberId, classId, status: 'attended' as const, createdAt: nowIso }];

        members = members.map((m) =>
          m.id === memberId
            ? { ...m, streak: streakAfterToday(m), totalCheckins: m.totalCheckins + 1, lastAttendedDay: today }
            : m,
        );

        const brand = s.brands.find((b) => b.id === ci!.brandId);
        notices.push({
          id: newId('n'), memberId, at: nowIso, read: false,
          text: `Coach confirmed your ${shortTime(cls.start)} ${cls.title}. +${ci.coins} coins added to ${titleCase(brand?.name ?? 'your wallet')}.`,
        });
      }

      result = { ok: true, message: `Class confirmed. Coins released to ${present.size} ${present.size === 1 ? 'member' : 'members'}.` };
      return {
        ...s, checkins, bookings, members, wallets, notices,
        confirmations: [...s.confirmations, { classId, confirmedBy: coach.id, confirmedAt: nowIso }],
      };
    });
    return result;
  }, [update]);

  const markNoticesRead = useCallback(() => {
    update((s) => ({ ...s, notices: s.notices.map((n) => (n.memberId === s.sessionMemberId ? { ...n, read: true } : n)) }));
  }, [update]);

  const requestAccountDeletion = useCallback((): Result => {
    // Later this writes a deletion request the admin portal acts on.
    return { ok: true, message: "Request sent. Our front desk will delete your account and data within 7 days and email you when it's done." };
  }, []);

  const resetSampleData = useCallback(() => {
    update((s) => ({ ...buildSampleState(), sessionMemberId: s.sessionMemberId }));
  }, [update]);

  const value: StoreValue = {
    ready, state, me, login, logout, book, cancel, checkIn, confirmClass, markNoticesRead, requestAccountDeletion, resetSampleData,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
