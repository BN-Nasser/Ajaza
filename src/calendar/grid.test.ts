import test from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, dayState, shiftMonth } from './grid.ts';

test('December 2026 starts on Tuesday: Saturday-first grid has 3 empty cells before the 1st', () => {
  const g = monthGrid(2026, 12);
  assert.equal(g[0].filter((x) => x === null).length, 3);
  assert.equal(g[0][3], '2026-12-01');
  assert.equal(g.flat().filter(Boolean).length, 31);
  assert.ok(g.every((w) => w.length === 7));
});

test('Friday sits in the last column', () => {
  const g = monthGrid(2026, 12);
  assert.equal(g[0][6], '2026-12-04');
});

test('dayState finds stay, leave and gaps', () => {
  const periods = [
    { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave' as const, start: '2026-12-18', end: '2026-12-32'.replace('32', '31') },
  ];
  assert.deepEqual(dayState(periods, 1, '2026-12-03'), { kind: 'stay', projected: false, dayNo: 1 });
  assert.deepEqual(dayState(periods, 1, '2026-12-20'), { kind: 'leave', projected: true, dayNo: 3 });
  assert.equal(dayState(periods, 1, '2026-12-01'), null);
});

test('calendar keeps each logged leave kind on its days without changing projected defaults', () => {
  const periods = [
    { kind: 'leave', leaveType: 'normal', start: '2027-02-08', end: '2027-02-09' },
    { kind: 'leave', leaveType: 'sick', start: '2027-02-12', end: '2027-02-13' },
    { kind: 'leave', leaveType: 'casual', start: '2027-02-16', end: '2027-02-17' },
    { kind: 'leave', start: '2027-02-20', end: '2027-02-21' },
  ] as const;
  for (const period of periods) {
    const state = dayState([...periods], 3, period.end);
    assert.equal(state?.kind, 'leave');
    assert.equal(state?.leaveType ?? 'normal', 'leaveType' in period ? period.leaveType : 'normal');
    assert.equal(state?.projected, !('leaveType' in period));
  }
});

test('shiftMonth walks forwards and backwards across a year boundary', () => {
  assert.deepEqual(shiftMonth({ y: 2026, m: 12 }, 1), { y: 2027, m: 1 });
  assert.deepEqual(shiftMonth({ y: 2026, m: 1 }, -1), { y: 2025, m: 12 });
  assert.deepEqual(shiftMonth({ y: 2026, m: 6 }, -18), { y: 2024, m: 12 });
  assert.deepEqual(shiftMonth({ y: 2026, m: 6 }, 12), { y: 2027, m: 6 });
});
