import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentIndex, resolveEndEdit } from './history.ts';
import { buildPlan, type Settings } from './cycle.ts';
import { chainIssues } from './travel.ts';
import { HIS_PERIODS } from '../import/history.ts';

const settings: Settings = { startDate: '2026-07-12', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = () => HIS_PERIODS.map((p) => ({ ...p }));
const TODAY = '2026-12-20';

test('ending a stay with a date in the past pulls the leave after it back, and keeps its length', () => {
  const out = resolveEndEdit(settings, log(), 6, '2026-12-10');
  assert.equal(out.ok, true);
  if (!out.ok) return;
  // The stay he remembered wrong now ends nine days earlier...
  assert.equal(out.log[6].end, '2026-12-10');
  // ...and the leave he took next moves with it, still fifteen days of travel counted at both ends.
  assert.equal(out.log[7].start, '2026-12-11');
  assert.equal(out.log[7].end, '2026-12-25');
  assert.deepEqual(out.note.moved, { count: 18, days: -9 });
  // Everything after recalculates: the projections resume the day after that leave.
  const plan = buildPlan(settings, out.log);
  assert.equal(plan.periods[8].start, '2026-12-26');
  assert.equal(plan.periods[8].kind, 'stay');
  // Today now falls in the leave that moved, not the one that used to be there.
  assert.equal(currentIndex(settings, out.log, TODAY), 7);
  assert.deepEqual(chainIssues(out.log), []);
});

test('ending a leave with a date in the future pushes the stay back and costs a leave later', () => {
  const before = buildPlan(settings, log());
  const out = resolveEndEdit(settings, log(), 7, '2027-01-10');
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.log[7].end, '2027-01-10');
  assert.deepEqual(out.note.moved, { count: 16, days: 7 });
  const plan = buildPlan(settings, out.log);
  // In service the day after the journey back, never on the day itself.
  assert.equal(plan.periods[8].start, '2027-01-11');
  assert.equal(plan.periods[8].kind, 'stay');
  // Seven extra leave days fit one fewer leave before the service ends.
  assert.equal(plan.leavesRemaining, before.leavesRemaining - 1);
  assert.deepEqual(chainIssues(out.log), []);
});

test('ending a leave early with a date in the past still hands the next day to the stay', () => {
  const out = resolveEndEdit(settings, log(), 7, '2026-12-30');
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.log[7].end, '2026-12-30');
  const plan = buildPlan(settings, out.log);
  assert.equal(plan.periods[8].start, '2026-12-31');
  assert.deepEqual(chainIssues(out.log), []);
});

test('a date before the period began is pulled back to its first day, not refused', () => {
  const out = resolveEndEdit(settings, log(), 7, '2026-01-01');
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.log[7].end, '2026-12-20');
  assert.equal(out.note.clampedTo, '2026-12-20');
});
