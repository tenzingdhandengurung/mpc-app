// Business rules from BUILD_PLAN.md section 1b. Pure functions, so they are easy to test.
import { endOfLocalDay, localDayKey } from './time';

export const COINS_PER_CHECKIN = 10;
export const CHECKIN_OPENS_MIN_BEFORE = 15;
export const CHECKIN_CLOSES_MIN_AFTER = 30;

export type Role = 'member' | 'coach' | 'admin';

export function checkinWindow(start: Date, now: Date): 'early' | 'open' | 'closed' {
  if (now.getTime() < start.getTime() - CHECKIN_OPENS_MIN_BEFORE * 60000) return 'early';
  if (now.getTime() <= start.getTime() + CHECKIN_CLOSES_MIN_AFTER * 60000) return 'open';
  return 'closed';
}

export function cancelCutoff(start: Date, cancelHoursBefore: number): Date {
  return new Date(start.getTime() - cancelHoursBefore * 3600000);
}

export function classHasEnded(start: Date, durationMin: number, now: Date): boolean {
  return now.getTime() > start.getTime() + durationMin * 60000;
}

/**
 * Who may confirm a class, and when. Coaches confirm their own classes after the class starts,
 * until 11:59 PM that day. Admins can confirm any class at any time after it starts (e.g. next day).
 */
export function canConfirm(
  role: Role, callerCoachId: string | undefined, classCoachId: string, start: Date, now: Date,
): { ok: true } | { ok: false; reason: string } {
  if (role !== 'coach' && role !== 'admin') return { ok: false, reason: 'Only coaches can confirm classes.' };
  if (role === 'coach' && callerCoachId !== classCoachId) return { ok: false, reason: "This isn't one of your classes." };
  if (now.getTime() < start.getTime()) return { ok: false, reason: 'Confirm who came after the class starts.' };
  if (role === 'coach' && now.getTime() > endOfLocalDay(start).getTime()) {
    return { ok: false, reason: 'The 11:59 PM deadline has passed. Please ask an admin to confirm this class.' };
  }
  return { ok: true };
}

/** Streak after attending on `now`: +1 if they came yesterday, same if already today, else back to 1. */
export function nextStreak(streak: number, lastAttendedDay: string | undefined, now: Date): number {
  const today = localDayKey(now);
  const yesterday = localDayKey(new Date(now.getTime() - 86400000));
  if (lastAttendedDay === today) return streak;
  if (lastAttendedDay === yesterday) return streak + 1;
  return 1;
}
