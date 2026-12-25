import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastNext } from './forecast.ts';
import { buildPlan, type Settings } from './cycle.ts';
import { HIS_PERIODS } from '../import/history.ts';
import { nameLog } from './names.ts';
import { diffDays } from './dates.ts';

const settings: Settings = { startDate: '2026-07-12', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = () => nameLog(HIS_PERIODS.map((p) => ({ kind: p.kind, start: p.start, end: p.end })), 'ar', 'latin');

test('a longer next stay pushes the leave after it, and costs a leave at the end', () => {
  const plan = buildPlan(settings, log());
  const at = plan.projectedFrom; // the first period that is still ahead
  const { base, moved } = forecastNext(settings, log(), at, 5);
  assert.equal(base.afterStart, plan.periods[at + 1].start);
  assert.equal(diffDays(base.afterStart!, moved.afterStart!), 5);
  assert.ok(moved.leavesRemaining <= base.leavesRemaining);
  // The frame he set does not move.
  assert.equal(moved.finalDay, settings.endDate);
});

test('a shorter next period pulls the plan forward and can fit another leave', () => {
  const plan = buildPlan(settings, log());
  const at = plan.projectedFrom;
  const { base, moved } = forecastNext(settings, log(), at, -5);
  assert.equal(diffDays(moved.afterStart!, base.afterStart!), 5);
  assert.ok(moved.leavesRemaining >= base.leavesRemaining);
});

test('zero days leaves the plan exactly where it was', () => {
  const plan = buildPlan(settings, log());
  const at = plan.projectedFrom;
  const { base, moved } = forecastNext(settings, log(), at, 0);
  assert.deepEqual(moved, base);
});

test('varying a past period still reports the same frame, and nothing before it moves', () => {
  const before = buildPlan(settings, log());
  const { base, moved } = forecastNext(settings, log(), 2, 3);
  assert.equal(base.finalDay, before.periods[before.periods.length - 1].end);
  assert.equal(moved.finalDay, settings.endDate);
  assert.equal(diffDays(base.afterStart!, moved.afterStart!), 3);
});
