// LIVE data store: Firebase Auth for logins, Firestore for live data, and Cloud Functions
// for every change. The app never writes bookings, check-ins or coins itself, so members
// can't edit their own coins (BUILD_PLAN section 2).
import {
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  collection, doc, DocumentData, getDoc, onSnapshot, query, QueryConstraint, Timestamp, where, writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { firebase } from '../firebase/client';
import { startOfDay, walletKey } from './logic';
import { EMPTY_STATE, Result, StoreContext, StoreValue } from './storeTypes';
import type {
  AppNotice, AppState, Booking, Brand, Checkin, ClassConfirmation, Coach, GymClass, Member, Reward,
} from './types';

const DAYS_SHOWN = 3;

const iso = (v: unknown): string => {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (typeof v === 'string') return v;
  return new Date(0).toISOString();
};

/** Re-renders at midnight so "today" moves on. */
function useDayKey() {
  const [day, setDay] = useState(() => startOfDay(new Date()).getTime());
  useEffect(() => {
    const t = setInterval(() => {
      const d = startOfDay(new Date()).getTime();
      setDay((prev) => (prev === d ? prev : d));
    }, 60000);
    return () => clearInterval(t);
  }, []);
  return day;
}

function authMessage(code: string | undefined): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return "That email and password don't match. Check your welcome email or ask the front desk.";
    case 'auth/too-many-requests':
      return 'Too many tries. Please wait a few minutes and try again.';
    case 'auth/user-disabled':
      return 'This account is switched off. Please speak to the front desk.';
    case 'auth/network-request-failed':
      return "Couldn't connect. Check your internet and try again.";
    default:
      return 'Something went wrong logging in. Please try again.';
  }
}

export function FirebaseStoreProvider({ children }: { children: React.ReactNode }) {
  const { auth, db, functions } = firebase();
  const [uid, setUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [s, setS] = useState<AppState>(EMPTY_STATE);
  const day = useDayKey();

  const patch = useCallback((p: Partial<AppState>) => setS((prev) => ({ ...prev, ...p })), []);

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        setUid(user?.uid ?? null);
        setAuthReady(true);
        if (!user) {
          setS(EMPTY_STATE);
          setMembersLoaded(false);
        }
      }),
    [auth],
  );

  // Live listeners for everything a signed-in person can see.
  useEffect(() => {
    if (!uid) return;
    const from = Timestamp.fromDate(new Date(day));
    const to = Timestamp.fromDate(new Date(day + DAYS_SHOWN * 86400000));
    const listen = <T,>(
      name: string,
      constraints: QueryConstraint[],
      map: (id: string, d: DocumentData) => T,
      apply: (items: T[]) => void,
    ) =>
      onSnapshot(
        query(collection(db, name), ...constraints),
        (snap) => apply(snap.docs.map((x) => map(x.id, x.data()))),
        (err) => console.warn(`[firestore] ${name}:`, err.code, err.message),
      );

    const unsubs = [
      listen<Member>('members', [], (id, d) => ({
        id, name: d.name ?? '', firstName: d.firstName ?? d.name ?? '', initials: d.initials ?? '?', email: '',
        role: d.role ?? 'member', coachId: d.coachId, streak: d.streak ?? 0, totalCheckins: d.totalCheckins ?? 0,
        lastAttendedDay: d.lastAttendedDay, goalRewardId: d.goalRewardId, tag: d.tag,
      }), (members) => {
        patch({ members });
        setMembersLoaded(true);
      }),
      listen<Coach>('coaches', [], (id, d) => ({ id, name: d.name ?? 'Coach', bio: d.bio }), (coaches) => patch({ coaches })),
      listen<Brand>('brands', [where('active', '==', true)], (id, d) => ({
        id, name: d.name ?? '', color: d.color ?? '#FFFFFF', active: true, note: d.note,
      }), (brands) => patch({ brands: brands.sort((a, b) => (a.name < b.name ? -1 : 1)) })),
      listen<Reward>('rewards', [], (id, d) => ({
        id, brandId: d.brandId, name: d.name, price: d.price ?? 0, endsAt: iso(d.endsAt),
      }), (rewards) => patch({ rewards })),
      listen<GymClass & { confirmedAt?: string; confirmedBy?: string }>('classes', [where('start', '>=', from), where('start', '<', to)], (id, d) => ({
        id, type: d.type, title: d.title, coachId: d.coachId, start: iso(d.start), durationMin: d.durationMin ?? 60,
        capacity: d.capacity ?? 12, whatToExpect: d.whatToExpect ?? [], cancelHoursBefore: d.cancelHoursBefore ?? 2,
        confirmedAt: d.confirmedAt ? iso(d.confirmedAt) : undefined, confirmedBy: d.confirmedBy,
      }), (classes) => {
        const confirmations: ClassConfirmation[] = classes
          .filter((c) => c.confirmedAt)
          .map((c) => ({ classId: c.id, confirmedBy: c.confirmedBy ?? '', confirmedAt: c.confirmedAt! }));
        patch({ classes, confirmations });
      }),
      listen<Booking>('bookings', [where('classStart', '>=', from), where('classStart', '<', to)], (id, d) => ({
        id, memberId: d.memberId, classId: d.classId, status: d.status, createdAt: iso(d.createdAt),
      }), (bookings) => patch({ bookings: bookings.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) })),
      listen<{ memberId: string; brandId: string; balance: number }>('wallets', [where('memberId', '==', uid)], (_id, d) => ({
        memberId: d.memberId, brandId: d.brandId, balance: d.balance ?? 0,
      }), (rows) => {
        const wallets: Record<string, number> = {};
        rows.forEach((w) => { wallets[walletKey(w.memberId, w.brandId)] = w.balance; });
        patch({ wallets });
      }),
      listen<AppNotice>('notices', [where('memberId', '==', uid), where('read', '==', false)], (id, d) => ({
        id, memberId: d.memberId, text: d.text ?? '', at: iso(d.at), read: false,
      }), (notices) => patch({ notices: notices.sort((a, b) => a.at.localeCompare(b.at)) })),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, day, db, patch]);

  const me = useMemo(() => {
    const m = s.members.find((x) => x.id === uid);
    return m ? { ...m, email: auth.currentUser?.email ?? '' } : null;
  }, [s.members, uid, auth]);
  const role = me?.role;

  // Check-ins: members see their own; coaches and admins see everyone's for the days shown.
  useEffect(() => {
    if (!uid || !role) return;
    const from = Timestamp.fromDate(new Date(day));
    const to = Timestamp.fromDate(new Date(day + DAYS_SHOWN * 86400000));
    const constraints =
      role === 'member'
        ? [where('memberId', '==', uid), where('classStart', '>=', from)]
        : [where('classStart', '>=', from), where('classStart', '<', to)];
    return onSnapshot(
      query(collection(db, 'checkins'), ...constraints),
      (snap) =>
        patch({
          checkins: snap.docs.map((x) => {
            const d = x.data();
            return {
              id: x.id, memberId: d.memberId, classId: d.classId, time: iso(d.time), brandId: d.brandId, coins: d.coins ?? 0,
              status: d.status, confirmedBy: d.confirmedBy, confirmedAt: d.confirmedAt ? iso(d.confirmedAt) : undefined,
            } as Checkin;
          }),
        }),
      (err) => console.warn('[firestore] checkins:', err.code, err.message),
    );
  }, [uid, role, day, db, patch]);

  // Signed in to Auth but no member profile: the account isn't set up yet.
  useEffect(() => {
    if (uid && membersLoaded && !me) signOut(auth).catch(() => {});
  }, [uid, membersLoaded, me, auth]);

  const call = useCallback(
    async (name: string, data: Record<string, unknown>): Promise<Result> => {
      try {
        const r = await httpsCallable<Record<string, unknown>, { message?: string }>(functions, name)(data);
        return { ok: true, message: r.data?.message };
      } catch (e) {
        const err = e as { code?: string; message?: string };
        if (err.code === 'functions/unavailable' || err.code === 'functions/deadline-exceeded') {
          return { ok: false, message: "Couldn't reach MPC. Check your internet and try again." };
        }
        if (!err.message || err.code === 'functions/internal' || err.code === 'functions/not-found') {
          return { ok: false, message: 'Something went wrong on our side. Please try again in a moment.' };
        }
        return { ok: false, message: err.message };
      }
    },
    [functions],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<Result> => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const profile = await getDoc(doc(db, 'members', cred.user.uid));
        if (!profile.exists()) {
          await signOut(auth);
          return { ok: false, message: "Your account isn't fully set up yet. Please ask the front desk." };
        }
        return { ok: true };
      } catch (e) {
        return { ok: false, message: authMessage((e as { code?: string }).code) };
      }
    },
    [auth, db],
  );

  const resetPassword = useCallback(
    async (email: string): Promise<Result> => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === 'auth/invalid-email') return { ok: false, message: 'That email address looks incomplete.' };
        if (code === 'auth/network-request-failed') return { ok: false, message: "Couldn't connect. Check your internet and try again." };
        // Other errors (e.g. no such user) get the same reply, so emails can't be guessed.
      }
      return { ok: true, message: `If ${email.trim()} is a member account, a reset link is on its way.` };
    },
    [auth],
  );

  const markNoticesRead = useCallback(() => {
    const unread = s.notices.filter((n) => !n.read);
    if (!unread.length) return;
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notices', n.id), { read: true }));
    batch.commit().catch((e) => console.warn('[firestore] notices:', e));
  }, [s.notices, db]);

  const value: StoreValue = {
    mode: 'firebase',
    ready: authReady && (!uid || membersLoaded),
    state: { ...s, sessionMemberId: me ? uid : null },
    me,
    login,
    resetPassword,
    logout: () => signOut(auth),
    book: (classId) => call('bookClass', { classId }),
    cancel: (classId) => call('cancelBooking', { classId }),
    checkIn: (classId, brandId) => call('checkIn', { classId, brandId }),
    confirmClass: (classId, presentMemberIds) => call('confirmClass', { classId, presentMemberIds }),
    markNoticesRead,
    requestAccountDeletion: () => call('requestAccountDeletion', {}),
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
