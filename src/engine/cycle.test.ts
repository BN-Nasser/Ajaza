import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, type Settings } from './cycle.ts';
import { addDays, diffDays } from './dates.ts';

const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

test('date helpers cross month and year borders', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(diffDays('2026-12-03', '2027-09-01'), 272);
});

test('default plan matches the expected numbers', () => {
  const p = buildPlan(s, [{ kind: 'stay', start: s.startDate }]);
  const leaves = p.periods.filter((x) => x.kind === 'leave');
  assert.equal(leaves.length, 9);
  assert.equal(leaves[0].start, '2026-12-18');
  assert.equal(leaves[8].start, '2027-08-15');
  assert.equal(leaves[8].end, '2027-08-29');
  assert.equal(p.lastReturn, '2027-08-29');
  assert.equal(p.periods.at(-1)!.end, '2027-09-01');
  assert.equal(p.leavesRemaining, 9);
  assert.equal(p.daysGained, 0);
});

test('periods never overlap and leave no gaps', () => {
  const p = buildPlan(s, [{ kind: 'stay', start: s.startDate }]);
  for (let i = 1; i < p.periods.length; i++) {
    assert.equal(p.periods[i].start, addDays(p.periods[i - 1].end!, 1));
  }
});

test('a logged leave counts as taken and the plan continues from real dates', () => {
  const p = buildPlan(s, [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
  ]);
  assert.equal(p.leavesTaken, 1);
  assert.equal(p.periods[2].kind, 'stay');
  assert.equal(p.periods[2].start, '2027-01-01');
});

test('a stay that ran longer than 15 days pushes the plan and loses a leave', () => {
  const base = buildPlan(s, [{ kind: 'stay', start: s.startDate }]);
  const late = buildPlan(s, [{ kind: 'stay', start: '2026-12-03', end: '2026-12-27' }]);
  assert.ok(late.leavesRemaining < base.leavesRemaining);
  assert.equal(late.periods[1].start, '2026-12-28');
  assert.equal(late.periods.at(-1)!.end, '2027-09-01');
});

test('a running stay past its default length is still treated as running', () => {
  const p = buildPlan(s, [{ kind: 'stay', start: '2026-12-03' }]);
  assert.equal(p.periods[0].end, '2026-12-17');
});

test('a plan with no leaves left reports fits and zero remaining', () => {
  const tight: Settings = { ...s, endDate: '2026-12-10' };
  const p = buildPlan(tight, [{ kind: 'stay', start: tight.startDate }]);
  assert.equal(p.leavesRemaining, 0);
  assert.equal(p.lastReturn, null);
  assert.equal(p.fits, true);
});
