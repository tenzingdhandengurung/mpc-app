// One-off setup: brands, rewards, coaches, the weekly timetable and two TEST accounts,
// then the next 14 days of classes. Safe to run again: it updates rather than duplicates.
// Runs from GitHub Actions (".github/workflows/firebase.yml", "seed" option).
// Real coaches, timetable and members will be managed in the admin portal.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { generateClasses, TimetableSlot } from './timetable';

initializeApp();
const db = getFirestore();
const auth = getAuth();

const TEST_PASSWORD = process.env.SEED_TEST_PASSWORD || 'meltdown123';

async function upsertUser(email: string, displayName: string): Promise<string> {
  try {
    const u = await auth.getUserByEmail(email);
    return u.uid;
  } catch {
    const u = await auth.createUser({ email, password: TEST_PASSWORD, displayName, emailVerified: true });
    return u.uid;
  }
}

async function main() {
  const in30Days = Timestamp.fromDate(new Date(Date.now() + 30 * 86400000));

  const brands = {
    puma: { name: 'PUMA', color: '#FFFFFF', active: true, note: 'Goal: Training Tee' },
    huawei: { name: 'HUAWEI', color: '#FFFFFF', active: true, note: 'Challenge live' },
    java: { name: 'HIMALAYAN JAVA', color: '#FFFFFF', active: true, note: 'Free coffee at 300' },
    byd: { name: 'BYD', color: '#FFFFFF', active: true, note: 'New partner' },
  };
  const rewards = {
    'r-puma-tee': { brandId: 'puma', name: 'Training Tee', price: 2500, stock: 20, endsAt: in30Days },
    'r-huawei-buds': { brandId: 'huawei', name: 'Earbuds', price: 4000, stock: 5, endsAt: in30Days },
    'r-java-coffee': { brandId: 'java', name: 'Free Coffee', price: 300, stock: 100, endsAt: in30Days },
    'r-byd-drive': { brandId: 'byd', name: 'Test Drive Day', price: 1500, stock: 10, endsAt: in30Days },
  };
  // SAMPLE coaches: rename or replace once the admin portal is ready.
  const coaches = {
    c1: { name: 'Coach Ravi', bio: '' },
    c2: { name: 'Coach Maya', bio: '' },
  };
  // SAMPLE weekly timetable (0 = Sunday). Mon–Sat four classes a day, Sunday one.
  const weekday = (wd: number): Record<string, TimetableSlot> => ({
    [`wd${wd}-0600`]: { weekday: wd, hour: 6, minute: 0, type: 'HYROX', title: 'HYROX Engine', coachId: 'c1', durationMin: 60, capacity: 12, active: true },
    [`wd${wd}-0700`]: { weekday: wd, hour: 7, minute: 0, type: 'S&C', title: 'Strength & Conditioning', coachId: 'c1', durationMin: 60, capacity: 12, active: true },
    [`wd${wd}-1730`]: { weekday: wd, hour: 17, minute: 30, type: 'Athlete', title: 'Athlete Conditioning', coachId: 'c2', durationMin: 60, capacity: 12, active: true },
    [`wd${wd}-1900`]: { weekday: wd, hour: 19, minute: 0, type: 'HYROX', title: 'HYROX Simulation', coachId: 'c2', durationMin: 75, capacity: 12, active: true },
  });
  const timetable: Record<string, TimetableSlot> = {
    ...weekday(1), ...weekday(2), ...weekday(3), ...weekday(4), ...weekday(5), ...weekday(6),
    'wd0-0800': { weekday: 0, hour: 8, minute: 0, type: 'HYROX', title: 'HYROX Simulation', coachId: 'c1', durationMin: 75, capacity: 12, active: true },
  };

  const batch = db.batch();
  Object.entries(brands).forEach(([id, d]) => batch.set(db.collection('brands').doc(id), d, { merge: true }));
  Object.entries(rewards).forEach(([id, d]) => batch.set(db.collection('rewards').doc(id), d, { merge: true }));
  Object.entries(coaches).forEach(([id, d]) => batch.set(db.collection('coaches').doc(id), d, { merge: true }));
  Object.entries(timetable).forEach(([id, d]) => batch.set(db.collection('timetable').doc(id), d, { merge: true }));
  await batch.commit();
  console.log(`Brands ${Object.keys(brands).length}, rewards ${Object.keys(rewards).length}, coaches ${Object.keys(coaches).length}, timetable slots ${Object.keys(timetable).length}`);

  // TEST accounts. Delete these before launch.
  const memberUid = await upsertUser('member@mpc.test', 'Test Member');
  await db.collection('members').doc(memberUid).set(
    { name: 'Test Member', firstName: 'Test', initials: 'TM', role: 'member', goalRewardId: 'r-puma-tee', tag: 'Test account' },
    { merge: true },
  );
  const coachUid = await upsertUser('coach@mpc.test', 'Coach Ravi');
  await db.collection('members').doc(coachUid).set(
    { name: 'Coach Ravi', firstName: 'Ravi', initials: 'CR', role: 'coach', coachId: 'c1' },
    { merge: true },
  );
  // New members start with zero streak and check-ins.
  for (const uid of [memberUid, coachUid]) {
    const ref = db.collection('members').doc(uid);
    const snap = await ref.get();
    if (snap.data()?.streak === undefined) await ref.update({ streak: 0, totalCheckins: 0 });
  }
  console.log('Test accounts ready: member@mpc.test and coach@mpc.test');

  const created = await generateClasses(db);
  console.log(`Classes created for the next 14 days: ${created}`);

  // A one-off TEST class starting 10 minutes from now, with the test member booked,
  // so check-in and coach confirmation can be tried straight away.
  const start = new Date(Math.ceil((Date.now() + 10 * 60000) / 60000) * 60000);
  const testClass = db.collection('classes').doc(`test-${start.getTime()}`);
  await testClass.set({
    type: 'S&C', title: 'Test Class', coachId: 'c1', start: Timestamp.fromDate(start), durationMin: 45, capacity: 12,
    cancelHoursBefore: 0, whatToExpect: ['A test class for trying check-in and coach confirmation'], bookedCount: 1, waitlistCount: 0,
  });
  await db.collection('bookings').doc(`${testClass.id}_${memberUid}`).set({
    memberId: memberUid, classId: testClass.id, classStart: Timestamp.fromDate(start), status: 'booked', createdAt: Timestamp.now(),
  });
  console.log(`Test class at ${start.toISOString()} with the test member booked`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
