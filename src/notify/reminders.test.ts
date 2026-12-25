import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../engine/cycle.ts';
import { addDays } from '../engine/dates.ts';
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
  // He goes back on the leave's own last day, not the morning after it.
  assert.match(first[2].body, /1 يناير/);
  assert.doesNotMatch(first[2].body, /2 يناير/);
  assert.match(first[1].body, /1 يناير/);
});

test('the stay that follows a leave reminds twice, and past days are dropped', () => {
  const plan = buildPlan(settings, data.log);
  const rs = planReminders(data, plan, '2026-12-11', 'ar', 40);
  const stay = rs.filter((r) => r.key.startsWith('s'));
  // Only the morning the stay begins. "Two days before you go back" is the leave's own reminder
  // now, because the return is the leave's last day and the two would land on the same morning.
  assert.equal(stay.length, 1);
  assert.equal(stay[0].date, '2027-01-02');
  assert.equal(stay[0].title, 'الإقامة تبدأ النهاردة');
  // The first stay is the service start, not a return from a leave: it never reminds.
  assert.equal(rs.some((r) => r.key === 's02'), false);
  assert.ok(rs.every((r) => r.date >= '2026-12-11' && r.date <= addDays('2026-12-11', 40)));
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
