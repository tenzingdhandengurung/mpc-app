// Run with: npm test (inside functions/)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canConfirm, checkinWindow, nextStreak } from './rules';
import { localDateTime, localDayKey, shortLocalTime } from './time';

const sixAm = localDateTime(2026, 11, 7, 6, 0); // 7 Dec 2026, 6:00 AM Kathmandu

test('check-in window: 15 min before to 30 min after start', () => {
  assert.equal(checkinWindow(sixAm, new Date(sixAm.getTime() - 16 * 60000)), 'early');
  assert.equal(checkinWindow(sixAm, new Date(sixAm.getTime() - 15 * 60000)), 'open');
  assert.equal(checkinWindow(sixAm, new Date(sixAm.getTime() + 30 * 60000)), 'open');
  assert.equal(checkinWindow(sixAm, new Date(sixAm.getTime() + 31 * 60000)), 'closed');
});

test('Kathmandu time helpers', () => {
  assert.equal(sixAm.toISOString(), '2026-12-07T00:15:00.000Z');
  assert.equal(shortLocalTime(sixAm), '6 AM');
  assert.equal(shortLocalTime(localDateTime(2026, 11, 7, 17, 30)), '5:30 PM');
  // 11:00 PM UTC on the 6th is already the 7th in Kathmandu.
  assert.equal(localDayKey(new Date('2026-12-06T23:00:00Z')), '2026-12-07');
});

test('coaches confirm their own class until 11:59 PM; admins any time after start', () => {
  const evening = localDateTime(2026, 11, 7, 23, 50);
  const nextDay = localDateTime(2026, 11, 8, 9, 0);
  assert.deepEqual(canConfirm('coach', 'c1', 'c1', sixAm, evening), { ok: true });
  assert.equal(canConfirm('coach', 'c2', 'c1', sixAm, evening).ok, false);
  assert.equal(canConfirm('coach', 'c1', 'c1', sixAm, nextDay).ok, false);
  assert.deepEqual(canConfirm('admin', undefined, 'c1', sixAm, nextDay), { ok: true });
  assert.equal(canConfirm('member', undefined, 'c1', sixAm, evening).ok, false);
  assert.equal(canConfirm('coach', 'c1', 'c1', sixAm, new Date(sixAm.getTime() - 60000)).ok, false);
});

test('streak grows on consecutive days, resets after a gap', () => {
  const now = localDateTime(2026, 11, 7, 8, 0);
  assert.equal(nextStreak(24, '2026-12-06', now), 25);
  assert.equal(nextStreak(25, '2026-12-07', now), 25);
  assert.equal(nextStreak(24, '2026-12-01', now), 1);
  assert.equal(nextStreak(0, undefined, now), 1);
});
