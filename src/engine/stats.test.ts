import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from './stats.ts';
import type { Settings } from './cycle.ts';

const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = [
  { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-17' },
  { kind: 'leave' as const, start: '2026-12-18', end: '2026-12-27', leaveType: 'normal' as const },
  { kind: 'stay' as const, start: '2026-12-28', end: '2027-01-11' },
  { kind: 'leave' as const, start: '2027-01-12', end: '2027-01-19', leaveType: 'sick' as const },
  { kind: 'stay' as const, start: '2027-01-20' },
];

test('stats read the log, not the projection', () => {
  const st = computeStats(s, log, [], '2027-01-25');
  assert.equal(st.total, 273);
  assert.equal(st.stays, 2);
  assert.equal(st.leaves, 2);
  assert.equal(st.leaveDays, 10 + 8);
  assert.equal(st.longestStay, 15);
  assert.equal(st.longestLeave, 10);
  assert.equal(st.avgLeave, 9);
  assert.deepEqual(st.byType, { normal: 10, sick: 8, casual: 0 });
  assert.equal(st.served, 54);
  assert.equal(st.left, 219);
});

test('a running leave counts up to today, and the year total ignores other years', () => {
  const running = [...log.slice(0, 4), { kind: 'stay' as const, start: '2027-01-20', end: '2027-02-03' }, { kind: 'leave' as const, start: '2027-02-04' }];
  const st = computeStats(s, running, [{ start: '2027-01-01', end: '2027-01-03' }], '2027-02-06');
  assert.equal(st.leaveDays, 18 + 3);
  assert.equal(st.passDays, 3);
  // 2026 leaves: 18-27 Dec = 10 days. 2027: 12-19 Jan = 8, 4-6 Feb = 3.
  assert.equal(st.yearUsed, 11);
  assert.equal(st.year, 2027);
});

test('milestones sit inside the service window', () => {
  const st = computeStats(s, log, [], '2027-01-25');
  assert.equal(st.halfService, '2027-04-18');
  assert.equal(st.last100, '2027-05-25');
  assert.equal(st.lastLeaveStart, '2027-08-03');
});
