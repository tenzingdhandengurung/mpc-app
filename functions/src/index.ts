// MPC server actions. The app calls these; it never writes bookings, check-ins or coins itself.
// Every rule is checked here, inside a database transaction, so two people can't take the last spot
// and nobody can change their own coins.
import { initializeApp } from 'firebase-admin/app';
import { DocumentReference, FieldValue, getFirestore, Timestamp, Transaction } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions';
import { CallableRequest, HttpsError, onCall } from 'firebase-functions/https';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';
import {
  canConfirm, cancelCutoff, checkinWindow, classHasEnded, COINS_PER_CHECKIN, nextStreak, Role,
} from './rules';
import { GYM_TZ, localDayKey, shortLocalTime } from './time';
import { generateClasses } from './timetable';

initializeApp();
const db = getFirestore();

// Mumbai: closest region to Nepal. Must match FUNCTIONS_REGION in the app (src/firebase/config.ts).
setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

interface MemberDoc {
  name: string;
  role: Role;
  coachId?: string;
  streak?: number;
  totalCheckins?: number;
  lastAttendedDay?: string;
  goalRewardId?: string;
}

interface ClassDoc {
  title: string;
  coachId: string;
  start: Timestamp;
  durationMin: number;
  capacity: number;
  cancelHoursBefore?: number;
  bookedCount?: number;
  waitlistCount?: number;
  confirmedAt?: Timestamp;
}

const fail = (reason: string, code: 'failed-precondition' | 'not-found' | 'permission-denied' | 'invalid-argument' = 'failed-precondition') => {
  throw new HttpsError(code, reason);
};

function uidOf(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Please log in again.');
  return req.auth.uid;
}

function idArg(v: unknown, name: string): string {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(v)) fail(`Missing or invalid ${name}.`, 'invalid-argument');
  return v as string;
}

async function getClass(tx: Transaction, classId: string) {
  const ref = db.collection('classes').doc(classId) as DocumentReference<ClassDoc>;
  const snap = await tx.get(ref);
  if (!snap.exists) fail("This class isn't on the timetable any more.", 'not-found');
  return { ref, cls: snap.data()! };
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// ---------- Book a spot (or join the waitlist) ----------
export const bookClass = onCall(async (req) => {
  const uid = uidOf(req);
  const classId = idArg(req.data?.classId, 'class');
  return db.runTransaction(async (tx) => {
    const { ref, cls } = await getClass(tx, classId);
    const bRef = db.collection('bookings').doc(`${classId}_${uid}`);
    const existing = await tx.get(bRef);
    const now = new Date();
    if (classHasEnded(cls.start.toDate(), cls.durationMin, now)) fail('This class has already finished.');
    const status = existing.data()?.status;
    if (status === 'booked' || status === 'attended') return { message: "You're already on this one." };
    if (status === 'waitlist') return { message: "You're already on the waitlist." };

    const full = (cls.bookedCount ?? 0) >= cls.capacity;
    tx.set(bRef, {
      memberId: uid, classId, classStart: cls.start, status: full ? 'waitlist' : 'booked',
      createdAt: Timestamp.fromDate(now),
    });
    tx.update(ref, full ? { waitlistCount: FieldValue.increment(1) } : { bookedCount: FieldValue.increment(1) });
    return { message: full ? "You're on the waitlist. We'll move you in if a spot opens." : "You're in. See you on the floor." };
  });
});

// ---------- Cancel a spot or leave the waitlist ----------
export const cancelBooking = onCall(async (req) => {
  const uid = uidOf(req);
  const classId = idArg(req.data?.classId, 'class');
  return db.runTransaction(async (tx) => {
    const { ref, cls } = await getClass(tx, classId);
    const bRef = db.collection('bookings').doc(`${classId}_${uid}`);
    const b = await tx.get(bRef);
    const status = b.data()?.status;
    if (status !== 'booked' && status !== 'waitlist') fail("You're not booked into this class.", 'not-found');

    // All reads before writes: find who's first on the waitlist.
    const next = await tx.get(
      db.collection('bookings').where('classId', '==', classId).where('status', '==', 'waitlist').orderBy('createdAt').limit(2),
    );

    if (status === 'waitlist') {
      tx.update(bRef, { status: 'cancelled', cancelledAt: FieldValue.serverTimestamp() });
      tx.update(ref, { waitlistCount: FieldValue.increment(-1) });
      return { message: "You've left the waitlist." };
    }

    const cutoff = cancelCutoff(cls.start.toDate(), cls.cancelHoursBefore ?? 2);
    if (Date.now() > cutoff.getTime()) {
      fail(`Free cancel closed at ${shortLocalTime(cutoff)}. Please speak to the front desk.`);
    }
    tx.update(bRef, { status: 'cancelled', cancelledAt: FieldValue.serverTimestamp() });
    const promote = next.docs.find((d) => d.id !== bRef.id);
    if (promote) {
      // A spot opened: the first person on the waitlist moves in. Booked count stays the same.
      tx.update(promote.ref, { status: 'booked', promotedAt: FieldValue.serverTimestamp() });
      tx.update(ref, { waitlistCount: FieldValue.increment(-1) });
      tx.create(db.collection('notices').doc(), {
        memberId: promote.data().memberId, read: false, at: FieldValue.serverTimestamp(),
        text: `A spot opened in ${cls.title} at ${shortLocalTime(cls.start.toDate())}. You're in!`,
      });
    } else {
      tx.update(ref, { bookedCount: FieldValue.increment(-1) });
    }
    return { message: 'Booking cancelled. No charge.' };
  });
});

// ---------- Check in and choose the brand wallet (coins stay pending) ----------
export const checkIn = onCall(async (req) => {
  const uid = uidOf(req);
  const classId = idArg(req.data?.classId, 'class');
  const brandId = idArg(req.data?.brandId, 'brand');
  return db.runTransaction(async (tx) => {
    const { cls } = await getClass(tx, classId);
    const [booking, brand, existing] = await Promise.all([
      tx.get(db.collection('bookings').doc(`${classId}_${uid}`)),
      tx.get(db.collection('brands').doc(brandId)),
      tx.get(db.collection('checkins').doc(`${classId}_${uid}`)),
    ]);
    if (booking.data()?.status !== 'booked') fail('You need a booked spot to check in.');
    if (!brand.exists || brand.data()?.active !== true) fail("That brand isn't available right now. Please pick another.");
    if (existing.exists && existing.data()?.status !== 'rejected') return { message: 'Already checked in.' };
    const w = checkinWindow(cls.start.toDate(), new Date());
    if (w === 'early') fail('Check-in opens 15 minutes before class.');
    if (w === 'closed') fail('Check-in for this class has closed.');

    tx.set(existing.ref, {
      memberId: uid, classId, classStart: cls.start, brandId, coins: COINS_PER_CHECKIN, status: 'pending',
      time: FieldValue.serverTimestamp(),
    });
    return { message: `Checked in. +${COINS_PER_CHECKIN} coins pending until your coach confirms.` };
  });
});

// ---------- Coach confirms who came: releases coins, updates streaks ----------
export const confirmClass = onCall(async (req) => {
  const uid = uidOf(req);
  const classId = idArg(req.data?.classId, 'class');
  const raw = req.data?.presentMemberIds;
  if (!Array.isArray(raw) || raw.length > 200) fail('Invalid attendance list.', 'invalid-argument');
  const present = [...new Set((raw as unknown[]).map((v) => idArg(v, 'member')))];

  return db.runTransaction(async (tx) => {
    const callerSnap = await tx.get(db.collection('members').doc(uid));
    const caller = callerSnap.data() as MemberDoc | undefined;
    if (!caller) fail('Your account is not set up.', 'permission-denied');
    const { ref: classRef, cls } = await getClass(tx, classId);
    const now = new Date();
    const allowed = canConfirm(caller!.role, caller!.coachId, cls.coachId, cls.start.toDate(), now);
    if (!allowed.ok) fail(allowed.reason, 'permission-denied');
    if (cls.confirmedAt) return { message: 'This class is already confirmed.' };

    // ---- Reads (all before any write) ----
    const [bookingsSnap, checkinsSnap, brandsSnap] = await Promise.all([
      tx.get(db.collection('bookings').where('classId', '==', classId)),
      tx.get(db.collection('checkins').where('classId', '==', classId)),
      tx.get(db.collection('brands')),
    ]);
    const memberRefs = present.map((id) => db.collection('members').doc(id));
    const memberSnaps = memberRefs.length ? await tx.getAll(...memberRefs) : [];
    const members = new Map(memberSnaps.filter((m) => m.exists).map((m) => [m.id, m.data() as MemberDoc]));
    const unknown = present.filter((id) => !members.has(id));
    if (unknown.length) fail('Some people on the list are not members. Please refresh and try again.', 'invalid-argument');

    const checkins = new Map(checkinsSnap.docs.map((d) => [d.data().memberId as string, d]));
    const brandNames = new Map(brandsSnap.docs.map((d) => [d.id, (d.data().name as string) ?? d.id]));
    const fallbackBrand = brandsSnap.docs.find((d) => d.data().active)?.id;
    // Goal brand for people who came but didn't check in (or walk-ins).
    const goalIds = [...new Set([...members.values()].map((m) => m.goalRewardId).filter(Boolean))] as string[];
    const goalSnaps = goalIds.length ? await tx.getAll(...goalIds.map((id) => db.collection('rewards').doc(id))) : [];
    const goalBrand = new Map(goalSnaps.filter((g) => g.exists).map((g) => [g.id, g.data()!.brandId as string]));

    const credit = present.map((memberId) => {
      const ci = checkins.get(memberId);
      const pending = ci && ci.data().status === 'pending' ? ci : undefined;
      const m = members.get(memberId)!;
      const brandId = pending ? (pending.data().brandId as string) : (m.goalRewardId && goalBrand.get(m.goalRewardId)) || fallbackBrand;
      if (!brandId) fail('Add at least one active brand before confirming classes.');
      return { memberId, m, pending, ci, brandId: brandId as string, coins: pending ? (pending.data().coins as number) : COINS_PER_CHECKIN };
    });

    // ---- Writes ----
    const nowTs = Timestamp.fromDate(now);
    const presentSet = new Set(present);
    // Unticked check-ins: rejected, no coins.
    checkinsSnap.docs
      .filter((d) => d.data().status === 'pending' && !presentSet.has(d.data().memberId))
      .forEach((d) => tx.update(d.ref, { status: 'rejected', confirmedBy: uid, confirmedAt: nowTs }));

    const bookings = new Map(bookingsSnap.docs.map((d) => [d.data().memberId as string, d]));
    for (const c of credit) {
      const ciRef = db.collection('checkins').doc(`${classId}_${c.memberId}`);
      if (c.pending) {
        tx.update(ciRef, { status: 'confirmed', confirmedBy: uid, confirmedAt: nowTs });
      } else {
        tx.set(ciRef, {
          memberId: c.memberId, classId, classStart: cls.start, brandId: c.brandId, coins: c.coins, status: 'confirmed',
          time: nowTs, confirmedBy: uid, confirmedAt: nowTs, addedByCoach: true,
        });
      }
      tx.set(
        db.collection('wallets').doc(`${c.memberId}_${c.brandId}`),
        { memberId: c.memberId, brandId: c.brandId, balance: FieldValue.increment(c.coins), updatedAt: nowTs },
        { merge: true },
      );
      const b = bookings.get(c.memberId);
      if (b) tx.update(b.ref, { status: 'attended' });
      else tx.set(db.collection('bookings').doc(`${classId}_${c.memberId}`), {
        memberId: c.memberId, classId, classStart: cls.start, status: 'attended', createdAt: nowTs, walkIn: true,
      });
      tx.update(db.collection('members').doc(c.memberId), {
        streak: nextStreak(c.m.streak ?? 0, c.m.lastAttendedDay, now),
        totalCheckins: FieldValue.increment(1),
        lastAttendedDay: localDayKey(now),
      });
      tx.create(db.collection('notices').doc(), {
        memberId: c.memberId, read: false, at: nowTs,
        text: `Coach confirmed your ${shortLocalTime(cls.start.toDate())} ${cls.title}. +${c.coins} coins added to ${titleCase(brandNames.get(c.brandId) ?? 'your wallet')}.`,
      });
    }
    tx.update(classRef, { confirmedAt: nowTs, confirmedBy: uid, attendedCount: present.length });
    logger.info('class confirmed', { classId, by: uid, present: present.length });
    return { message: `Class confirmed. Coins released to ${present.length} ${present.length === 1 ? 'member' : 'members'}.` };
  });
});

// ---------- "Delete my account" request (Apple requires this) ----------
export const requestAccountDeletion = onCall(async (req) => {
  const uid = uidOf(req);
  await db.collection('deletionRequests').doc(uid).set({
    memberId: uid, email: req.auth?.token.email ?? null, requestedAt: FieldValue.serverTimestamp(), status: 'open',
  });
  return { message: "Request sent. Our front desk will delete your account and data within 7 days and email you when it's done." };
});

// ---------- Every night: create classes for the next 14 days from the weekly timetable ----------
export const generateUpcomingClasses = onSchedule({ schedule: '10 0 * * *', timeZone: GYM_TZ }, async () => {
  const created = await generateClasses(db);
  logger.info('timetable generated', { created });
});
