// SAMPLE DATA ONLY. This is replaced by Firebase in the next step of Phase 1.
// Everything is built around "today", so the demo always has a class you can check in to.
import type { AppState, Booking, Checkin, GymClass, Member } from './types';

export const DATA_VERSION = 1;

// Sample logins. Real accounts will be created by the front desk in the admin portal.
export const SAMPLE_LOGINS: Record<string, { password: string; memberId: string }> = {
  'td@example.com': { password: 'meltdown', memberId: 'm-td' },
  'coach@example.com': { password: 'meltdown', memberId: 'm-coach' },
};

const EXPECT: Record<GymClass['type'], string[]> = {
  HYROX: ['Run and station work, HYROX format', 'Coach-led warm-up and pacing plan', 'Bring water and running shoes'],
  'S&C': ['Main lift plus accessory work', 'Coach checks your technique on every set', 'Bring water and a towel'],
  Athlete: ['Speed, power and conditioning blocks', 'Sport-specific movement prep', 'Bring water and training shoes'],
};

const OTHERS: Array<[string, string, string?]> = [
  ['Sneha', 'R.', '50-day streak'],
  ['Aarav', 'K.'],
  ['Priya', 'S.', 'First class'],
  ['Nischal', 'T.', 'Back after 2 weeks'],
  ['Kiran', 'G.', 'Birthday today'],
  ['Anisha', 'M.'],
  ['Bibek', 'L.'],
  ['Rohan', 'B.', '100th session'],
  ['Dipesh', 'S.'],
  ['Sita', 'P.'],
  ['Manish', 'K.'],
  ['Asmita', 'D.'],
  ['Suman', 'G.'],
  ['Pooja', 'T.'],
];

export function dayKey(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function at(dayOffset: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function buildSampleState(): AppState & { seedDay: string } {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yDay = dayKey(yesterday);

  const td: Member = {
    id: 'm-td', name: 'TD', firstName: 'TD', initials: 'TD', email: 'td@example.com', role: 'member',
    streak: 24, totalCheckins: 142, goalRewardId: 'r-puma-tee', lastAttendedDay: yDay,
  };
  const coachMember: Member = {
    id: 'm-coach', name: 'Coach Ravi', firstName: 'Ravi', initials: 'CR', email: 'coach@example.com',
    role: 'coach', coachId: 'c1', streak: 0, totalCheckins: 0,
  };
  const others: Member[] = OTHERS.map(([first, last, tag], i) => ({
    id: `m-${i + 1}`,
    name: `${first} ${last}`,
    firstName: first,
    initials: `${first[0]}${last[0]}`,
    email: `${first.toLowerCase()}@example.com`,
    role: 'member',
    streak: (i * 7) % 30,
    totalCheckins: 10 + i * 9,
    lastAttendedDay: yDay,
    tag,
  }));

  // The class TD is booked into starts at the most recent half hour, so check-in is open right now.
  const nowSlotMin = now.getMinutes() < 30 ? 0 : 30;

  const classes: GymClass[] = [
    { id: 'k1', type: 'HYROX', title: 'HYROX Engine', coachId: 'c1', start: at(0, 6, 0), durationMin: 60, capacity: 12, whatToExpect: EXPECT.HYROX, cancelHoursBefore: 2 },
    { id: 'k2', type: 'S&C', title: 'Strength & Conditioning', coachId: 'c1', start: at(0, now.getHours(), nowSlotMin), durationMin: 60, capacity: 12, whatToExpect: EXPECT['S&C'], cancelHoursBefore: 2 },
    { id: 'k3', type: 'Athlete', title: 'Athlete Conditioning', coachId: 'c1', start: at(0, 17, 30), durationMin: 60, capacity: 12, whatToExpect: EXPECT.Athlete, cancelHoursBefore: 2 },
    { id: 'k4', type: 'HYROX', title: 'HYROX Simulation', coachId: 'c2', start: at(0, 19, 0), durationMin: 75, capacity: 12, whatToExpect: EXPECT.HYROX, cancelHoursBefore: 2 },
    { id: 'k5', type: 'HYROX', title: 'HYROX Engine', coachId: 'c2', start: at(1, 6, 0), durationMin: 60, capacity: 12, whatToExpect: EXPECT.HYROX, cancelHoursBefore: 2 },
    { id: 'k6', type: 'S&C', title: 'Strength & Conditioning', coachId: 'c1', start: at(1, 7, 0), durationMin: 60, capacity: 12, whatToExpect: EXPECT['S&C'], cancelHoursBefore: 2 },
    { id: 'k7', type: 'Athlete', title: 'Athlete Conditioning', coachId: 'c2', start: at(1, 18, 0), durationMin: 60, capacity: 12, whatToExpect: EXPECT.Athlete, cancelHoursBefore: 2 },
    { id: 'k8', type: 'HYROX', title: 'HYROX Simulation', coachId: 'c1', start: at(2, 6, 30), durationMin: 75, capacity: 12, whatToExpect: EXPECT.HYROX, cancelHoursBefore: 2 },
    { id: 'k9', type: 'S&C', title: 'Strength & Conditioning', coachId: 'c2', start: at(2, 17, 30), durationMin: 60, capacity: 12, whatToExpect: EXPECT['S&C'], cancelHoursBefore: 2 },
  ];

  const bookings: Booking[] = [];
  const checkins: Checkin[] = [];
  let n = 0;
  const book = (memberId: string, classId: string, status: Booking['status'] = 'booked') =>
    bookings.push({ id: `b${++n}`, memberId, classId, status, createdAt: now.toISOString() });

  // 6 AM HYROX: 9 booked, 7 already checked in and waiting for the coach.
  others.slice(0, 9).forEach((m, i) => {
    book(m.id, 'k1');
    if (i < 7) {
      checkins.push({
        id: `c${i + 1}`, memberId: m.id, classId: 'k1', time: at(0, 5, 55), brandId: ['puma', 'huawei', 'java', 'byd'][i % 4],
        coins: 10, status: 'pending',
      });
    }
  });
  // Current S&C class: TD plus 9 others.
  book(td.id, 'k2');
  others.slice(4, 13).forEach((m) => book(m.id, 'k2'));
  // 5:30 PM Athlete: full with 2 on the waitlist.
  others.slice(0, 12).forEach((m) => book(m.id, 'k3'));
  book(others[12].id, 'k3', 'waitlist');
  book(others[13].id, 'k3', 'waitlist');
  // 7 PM HYROX Simulation: 3 booked.
  others.slice(9, 12).forEach((m) => book(m.id, 'k4'));
  // Tomorrow and the day after: a few bookings each.
  others.slice(0, 6).forEach((m) => book(m.id, 'k5'));
  others.slice(3, 11).forEach((m) => book(m.id, 'k6'));
  others.slice(2, 14).forEach((m) => book(m.id, 'k7'));
  others.slice(1, 5).forEach((m) => book(m.id, 'k8'));
  others.slice(5, 9).forEach((m) => book(m.id, 'k9'));

  const endsIn12 = new Date(now);
  endsIn12.setDate(endsIn12.getDate() + 12);

  return {
    version: DATA_VERSION,
    seedDay: dayKey(now),
    members: [td, coachMember, ...others],
    coaches: [
      { id: 'c1', name: 'Coach Ravi' },
      { id: 'c2', name: 'Coach Maya' },
    ],
    classes,
    bookings,
    checkins,
    brands: [
      { id: 'puma', name: 'PUMA', color: '#FFFFFF', active: true, note: 'Goal: Training Tee' },
      { id: 'huawei', name: 'HUAWEI', color: '#FFFFFF', active: true, note: 'Challenge live' },
      { id: 'java', name: 'HIMALAYAN JAVA', color: '#FFFFFF', active: true, note: 'Free coffee at 300' },
      { id: 'byd', name: 'BYD', color: '#FFFFFF', active: true, note: 'New partner' },
    ],
    wallets: {
      'm-td_puma': 1240,
      'm-td_huawei': 320,
      'm-td_java': 30,
      'm-td_byd': 20,
    },
    rewards: [
      { id: 'r-puma-tee', brandId: 'puma', name: 'Training Tee', price: 2500, endsAt: endsIn12.toISOString() },
      { id: 'r-huawei-buds', brandId: 'huawei', name: 'Earbuds', price: 4000, endsAt: endsIn12.toISOString() },
      { id: 'r-java-coffee', brandId: 'java', name: 'Free Coffee', price: 300, endsAt: endsIn12.toISOString() },
      { id: 'r-byd-drive', brandId: 'byd', name: 'Test Drive Day', price: 1500, endsAt: endsIn12.toISOString() },
    ],
    confirmations: [],
    notices: [],
    sessionMemberId: null,
  };
}
