import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chainIssues, chainTotals, leaveLength, stayResumesOn } from './travel.ts';
import { HIS_PERIODS } from '../import/history.ts';
import { buildPlan } from './cycle.ts';
import type { Settings } from './cycle.ts';

const settings: Settings = { startDate: '2026-07-12', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

test('both travel days are leave days: home on the first, back on the last', () => {
  // He goes home on the 18th and comes back on the 27th: ten leave days, not eight.
  assert.equal(leaveLength('2026-09-18', '2026-09-27'), 10);
  assert.equal(leaveLength('2026-12-20', '2027-01-03'), 15);
  // In service again the day after the journey back.
  assert.equal(stayResumesOn('2026-09-27'), '2026-09-28');
  assert.equal(stayResumesOn('2027-01-03'), '2027-01-04');
});

test('the same rule holds at the other end: the leave starts on the day he leaves the unit', () => {
  const chain = [
    { kind: 'stay' as const, start: '2026-09-01', end: '2026-09-17' },
    { kind: 'leave' as const, start: '2026-09-18', end: '2026-09-27' },
    { kind: 'stay' as const, start: '2026-09-28', end: '2026-10-10' },
  ];
  assert.deepEqual(chainIssues(chain), []);
  // A stay that grabs the journey-home day is a travel break, and the chain says which day it wanted.
  const early = [chain[0], chain[1], { kind: 'stay' as const, start: '2026-09-27', end: '2026-10-10' }];
  assert.deepEqual(chainIssues(early), [{ at: 2, kind: 'travel', days: 1, expected: '2026-09-28' }]);
});

test('his own chain has no break in it, and its totals match what he dictated', () => {
  assert.deepEqual(chainIssues(HIS_PERIODS), []);
  const t = chainTotals(HIS_PERIODS);
  assert.equal(t.periods, 8);
  assert.equal(t.leaves, 4);
  assert.equal(t.leaveDays, 10 + 10 + 14 + 15);
});

test('a gap, an overlap and a doubled type are each reported, and never repaired', () => {
  const gap = [
    { kind: 'stay' as const, start: '2026-09-01', end: '2026-09-17' },
    { kind: 'leave' as const, start: '2026-09-20', end: '2026-09-27' },
  ];
  assert.deepEqual(chainIssues(gap), [{ at: 1, kind: 'gap', days: 2 }]);
  const overlap = [
    { kind: 'stay' as const, start: '2026-09-01', end: '2026-09-17' },
    { kind: 'leave' as const, start: '2026-09-15', end: '2026-09-27' },
  ];
  assert.deepEqual(chainIssues(overlap), [{ at: 1, kind: 'overlap', days: 3 }]);
  const same = [
    { kind: 'stay' as const, start: '2026-09-01', end: '2026-09-17' },
    { kind: 'stay' as const, start: '2026-09-18', end: '2026-09-27' },
  ];
  assert.deepEqual(chainIssues(same), [{ at: 1, kind: 'same' }]);
  const backwards = [{ kind: 'leave' as const, start: '2026-09-27', end: '2026-09-18' }];
  assert.deepEqual(chainIssues(backwards), [{ at: 0, kind: 'backwards' }]);
});

test('the imported chain and the service frame make one plan that reaches the end date', () => {
  const plan = buildPlan(settings, HIS_PERIODS.map((p) => ({ ...p })));
  assert.equal(plan.periods[0].start, '2026-07-12');
  assert.equal(plan.periods[7].end, '2027-01-03');
  // Projections continue the chain the day after the last leave he took.
  assert.equal(plan.periods[8].start, '2027-01-04');
  assert.equal(plan.periods[8].kind, 'stay');
  const last = plan.periods[plan.periods.length - 1];
  assert.equal(last.end, '2027-09-01');
  assert.equal(plan.fits, true);
});
