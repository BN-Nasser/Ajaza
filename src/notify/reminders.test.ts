import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../engine/cycle.ts';
import { planReminders } from './reminders.ts';
import { EMPTY_DATA, type AppData } from '../data/types.ts';

const settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const data: AppData = {
  ...EMPTY_DATA,
  settings,
  log: [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18' },
  ],
};

test('a leave produces start, two-days-before and last-day reminders', () => {
  const plan = buildPlan(settings, data.log);
  const rs = planReminders(data, plan, '2026-12-11', 'ar');
  const first = rs.filter((r) => r.key.startsWith('l1'));
  assert.equal(first.length, 3);
  assert.equal(first[0].date, '2026-12-18');
  assert.equal(first[0].title, 'إجازتك تبدأ النهاردة');
  assert.equal(first[1].date, '2026-12-30');
  assert.equal(first[2].date, '2027-01-01');
  assert.match(first[2].body, /الرجوع يوم/);
});

test('stays never remind, past days are dropped, and the horizon holds', () => {
  const plan = buildPlan(settings, data.log);
  const rs = planReminders(data, plan, '2026-12-11', 'ar', 20);
  assert.ok(rs.every((r) => r.key.startsWith('l')));
  assert.ok(rs.every((r) => r.date >= '2026-12-11' && r.date <= '2026-12-31'));
  const none = planReminders(data, plan, '2027-09-02', 'ar');
  assert.deepEqual(none, []);
});

test('the weekly ping is opt-in and lands every seven days', () => {
  const plan = buildPlan(settings, data.log);
  const off = planReminders(data, plan, '2026-12-11', 'ar');
  assert.equal(off.some((r) => r.key.startsWith('w')), false);
  const on = planReminders({ ...data, weeklyPing: true }, plan, '2026-12-11', 'ar');
  const weekly = on.filter((r) => r.key.startsWith('w'));
  assert.equal(weekly.length, 11);
  assert.equal(weekly[0].date, '2026-12-11');
  assert.equal(weekly[1].date, '2026-12-18');
  assert.match(weekly[0].title, /باقي على نهاية الخدمة/);
});
