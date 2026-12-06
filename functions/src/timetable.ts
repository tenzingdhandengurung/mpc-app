// Turns the weekly timetable (collection "timetable") into real classes (collection "classes").
// Safe to run any number of times: each class has a fixed id, so nothing is created twice.
import { Firestore, Timestamp } from 'firebase-admin/firestore';
import { localDateTime, localDayKey, localParts } from './time';

export const DAYS_AHEAD = 14;

export const WHAT_TO_EXPECT: Record<string, string[]> = {
  HYROX: ['Run and station work, HYROX format', 'Coach-led warm-up and pacing plan', 'Bring water and running shoes'],
  'S&C': ['Main lift plus accessory work', 'Coach checks your technique on every set', 'Bring water and a towel'],
  Athlete: ['Speed, power and conditioning blocks', 'Sport-specific movement prep', 'Bring water and training shoes'],
};

export interface TimetableSlot {
  weekday: number; // 0 = Sunday … 6 = Saturday
  hour: number;
  minute: number;
  type: 'HYROX' | 'S&C' | 'Athlete';
  title: string;
  coachId: string;
  durationMin: number;
  capacity: number;
  cancelHoursBefore?: number;
  whatToExpect?: string[];
  active: boolean;
}

export async function generateClasses(db: Firestore, now = new Date(), daysAhead = DAYS_AHEAD): Promise<number> {
  const slots = await db.collection('timetable').where('active', '==', true).get();
  let created = 0;
  for (let i = 0; i < daysAhead; i++) {
    const day = new Date(now.getTime() + i * 86400000);
    const p = localParts(day);
    for (const s of slots.docs) {
      const t = s.data() as TimetableSlot;
      if (t.weekday !== p.wd) continue;
      const start = localDateTime(p.y, p.m, p.d, t.hour, t.minute);
      if (start.getTime() < now.getTime()) continue;
      const ref = db.collection('classes').doc(`${localDayKey(start)}_${s.id}`);
      try {
        await ref.create({
          timetableId: s.id,
          type: t.type,
          title: t.title,
          coachId: t.coachId,
          start: Timestamp.fromDate(start),
          durationMin: t.durationMin,
          capacity: t.capacity,
          cancelHoursBefore: t.cancelHoursBefore ?? 2,
          whatToExpect: t.whatToExpect ?? WHAT_TO_EXPECT[t.type] ?? [],
          bookedCount: 0,
          waitlistCount: 0,
        });
        created++;
      } catch (e) {
        if ((e as { code?: number }).code !== 6) throw e; // 6 = ALREADY_EXISTS: fine
      }
    }
  }
  return created;
}
