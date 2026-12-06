// Gym local time. Nepal is UTC+5:45 all year (no daylight saving).
// If a location opens in another time zone, this becomes a per-location setting.
export const GYM_TZ = 'Asia/Kathmandu';
export const GYM_UTC_OFFSET_MIN = 345;

const shift = (d: Date) => new Date(d.getTime() + GYM_UTC_OFFSET_MIN * 60000);

/** Year, month (0-11), day, weekday (0 = Sunday) of a moment, in gym local time. */
export function localParts(d: Date) {
  const s = shift(d);
  return { y: s.getUTCFullYear(), m: s.getUTCMonth(), d: s.getUTCDate(), wd: s.getUTCDay(), h: s.getUTCHours(), min: s.getUTCMinutes() };
}

/** A gym-local wall-clock time as a real moment. */
export function localDateTime(y: number, m: number, d: number, h: number, min: number): Date {
  return new Date(Date.UTC(y, m, d, h, min) - GYM_UTC_OFFSET_MIN * 60000);
}

/** yyyy-mm-dd in gym local time. */
export function localDayKey(d: Date): string {
  const p = localParts(d);
  return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/** 11:59:59.999 PM gym local time on the same day as `d`. */
export function endOfLocalDay(d: Date): Date {
  const p = localParts(d);
  return new Date(localDateTime(p.y, p.m, p.d, 23, 59).getTime() + 59999);
}

/** "6 AM", "5:30 PM" in gym local time. */
export function shortLocalTime(d: Date): string {
  const p = localParts(d);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `${h12}${p.min ? `:${String(p.min).padStart(2, '0')}` : ''} ${p.h < 12 ? 'AM' : 'PM'}`;
}
