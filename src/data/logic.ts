// Business rules from BUILD_PLAN.md section 1b, kept separate from the screens
// so they can move into Firebase Cloud Functions later.
import type { AppState, Booking, Checkin, GymClass, Member } from './types';
import { dayKey } from './sample';

export const COINS_PER_CHECKIN = 10;
export const CHECKIN_OPENS_MIN_BEFORE = 15;
export const CHECKIN_CLOSES_MIN_AFTER = 30;

export const walletKey = (memberId: string, brandId: string) => `${memberId}_${brandId}`;

export function classEnd(c: GymClass): Date {
  return new Date(new Date(c.start).getTime() + c.durationMin * 60000);
}

export type CheckinWindow = 'early' | 'open' | 'closed';
export function checkinWindow(c: GymClass, now = new Date()): CheckinWindow {
  const start = new Date(c.start).getTime();
  const t = now.getTime();
  if (t < start - CHECKIN_OPENS_MIN_BEFORE * 60000) return 'early';
  if (t <= start + CHECKIN_CLOSES_MIN_AFTER * 60000) return 'open';
  return 'closed';
}

export function cancelCutoff(c: GymClass): Date {
  return new Date(new Date(c.start).getTime() - c.cancelHoursBefore * 3600000);
}

export const activeBookings = (s: AppState, classId: string) =>
  s.bookings.filter((b) => b.classId === classId && (b.status === 'booked' || b.status === 'attended'));

export const waitlist = (s: AppState, classId: string) =>
  s.bookings.filter((b) => b.classId === classId && b.status === 'waitlist');

export function myBooking(s: AppState, memberId: string, classId: string): Booking | undefined {
  return s.bookings.find((b) => b.memberId === memberId && b.classId === classId && b.status !== 'cancelled');
}

export function myCheckin(s: AppState, memberId: string, classId: string): Checkin | undefined {
  return s.checkins.find((c) => c.memberId === memberId && c.classId === classId && c.status !== 'rejected');
}

export function confirmedTotal(s: AppState, memberId: string): number {
  return s.brands.reduce((sum, b) => sum + (s.wallets[walletKey(memberId, b.id)] ?? 0), 0);
}

export function pendingCoins(s: AppState, memberId: string): number {
  return s.checkins.filter((c) => c.memberId === memberId && c.status === 'pending').reduce((t, c) => t + c.coins, 0);
}

export function isConfirmed(s: AppState, classId: string): boolean {
  return s.confirmations.some((c) => c.classId === classId);
}

/** The streak the member will have once today's class is confirmed. */
export function streakAfterToday(m: Member, now = new Date()): number {
  const today = dayKey(now);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (m.lastAttendedDay === today) return m.streak;
  if (m.lastAttendedDay === dayKey(y)) return m.streak + 1;
  return 1;
}

export function goalBrandId(s: AppState, m: Member): string {
  const r = s.rewards.find((x) => x.id === m.goalRewardId);
  return r?.brandId ?? s.brands.find((b) => b.active)?.id ?? 'puma';
}

// ---------- Formatting ----------

export function timeParts(iso: string): { hm: string; ampm: string } {
  const d = new Date(iso);
  const h = d.getHours();
  const hm = `${h % 12 === 0 ? 12 : h % 12}:${`${d.getMinutes()}`.padStart(2, '0')}`;
  return { hm, ampm: h < 12 ? 'AM' : 'PM' };
}

export function shortTime(iso: string): string {
  const { hm, ampm } = timeParts(iso);
  return `${hm.endsWith(':00') ? hm.slice(0, -3) : hm} ${ampm}`;
}

export function fullTime(iso: string): string {
  const { hm, ampm } = timeParts(iso);
  return `${hm} ${ampm}`;
}

export function dayLabel(d: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  const wd = d.toLocaleDateString('en-US', { weekday: 'short' });
  return `${wd} ${d.getDate()}`;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

export const fmt = (n: number) => n.toLocaleString('en-US');

export const classesOn = (s: AppState, day: Date) =>
  s.classes.filter((c) => sameDay(new Date(c.start), day)).sort((a, b) => a.start.localeCompare(b.start));
