import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustPeriod } from './adjust.ts';
import { netAdjustment, resetAt } from './history.ts';
import { buildPlan, type Period, type Settings } from './cycle.ts';
import { validateLog } from '../data/validate.ts';

const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log: Period[] = [
  { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
  { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
  { kind: 'stay', start: '2027-01-01' },
];

test('adding days to a stay shifts every later period', () => {
  const r = adjustPeriod(s, log, 0, 2);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.log[0].end, '2026-12-19');
  assert.equal(r.log[1].start, '2026-12-20');
  assert.equal(r.log[1].end, '2027-01-02');
  assert.equal(r.log[2].start, '2027-01-03');
  assert.deepEqual(validateLog(r.log), []);
});

test('removing days from a leave pulls later periods earlier', () => {
  const r = adjustPeriod(s, log, 1, -3);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.log[1].end, '2026-12-28');
  assert.equal(r.log[2].start, '2026-12-29');
  assert.deepEqual(validateLog(r.log), []);
});

test('a period cannot shrink below one day', () => {
  const r = adjustPeriod(s, log, 1, -14);
  assert.equal(r.ok, false);
});

test('a running period gets its default end first', () => {
  const r = adjustPeriod(s, log, 2, 4);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.log[2].end, '2027-01-19');
});

test('after adding days the plan loses days and keeps the end date', () => {
  const r = adjustPeriod(s, log, 0, 5);
  assert.ok(r.ok);
  if (!r.ok) return;
  const base = buildPlan(s, log);
  const next = buildPlan(s, r.log);
  assert.ok(next.leavesRemaining <= base.leavesRemaining);
  assert.equal(next.periods.at(-1)!.end, '2027-09-01');
});

test('bad index is rejected', () => {
  assert.equal(adjustPeriod(s, log, 9, 1).ok, false);
});

test('any number works and adjustments can be repeated up and down', () => {
  let cur = log;
  for (const d of [7, -3, 2, -1, 12, -20]) {
    const r = adjustPeriod(s, cur, 0, d);
    assert.ok(r.ok, `delta ${d}`);
    if (r.ok) cur = r.log;
    assert.deepEqual(validateLog(cur), []);
  }
  assert.equal(cur[0].end, '2026-12-14');
  assert.equal(cur[1].start, '2026-12-15');
});

test('netAdjustment reports the manual change vs the default length', () => {
  assert.equal(netAdjustment(s, log[0]), 0);
  const r = adjustPeriod(s, log, 0, 2);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(netAdjustment(s, r.log[0]), 2);
  const r2 = adjustPeriod(s, log, 1, -3);
  assert.ok(r2.ok);
  if (!r2.ok) return;
  assert.equal(netAdjustment(s, r2.log[1]), -4); // fixture leave is 14 days, already -1 vs the 15-day default
});

test('resetAt returns the period to its default length and shifts later periods back', () => {
  const r = adjustPeriod(s, log, 0, 2);
  assert.ok(r.ok);
  if (!r.ok) return;
  const back = resetAt(s, r.log, 0);
  assert.ok(back);
  assert.deepEqual(back, log);
  assert.deepEqual(validateLog(back), []);
  assert.equal(resetAt(s, log, 0), null);
});
