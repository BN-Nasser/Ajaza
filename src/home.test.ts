import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from './engine/cycle.ts';
import { homeSummary } from './home.ts';
import { diffDays } from './engine/dates.ts';

const s = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = [{ kind: 'stay' as const, start: '2026-12-03' }];
const plan = buildPlan(s, log);

test('day 4 of the first stay, leave starts in 12 days', () => {
  const h = homeSummary(plan, s, '2026-12-06');
  assert.equal(h.daysLeft, 269);
  assert.equal(h.state.phase, 'in');
  if (h.state.phase === 'in') {
    assert.equal(h.state.kind, 'stay');
    assert.equal(h.state.dayNo, 4);
    assert.equal(h.state.length, 15);
    assert.equal(h.state.changeIn, 12);
    assert.equal(h.state.changeOn, '2026-12-18');
  }
});

test('before start and after end', () => {
  assert.equal(homeSummary(plan, s, '2026-11-30').state.phase, 'before');
  const after = homeSummary(plan, s, '2027-09-05');
  assert.equal(after.state.phase, 'after');
  assert.equal(after.progress, 1);
});

test('progress grows with time', () => {
  assert.ok(homeSummary(plan, s, '2027-03-01').progress > homeSummary(plan, s, '2026-12-10').progress);
});

test('the running period reports its own progress, apart from the service', () => {
  const h = homeSummary(plan, s, '2026-12-06');
  assert.equal(h.state.phase, 'in');
  if (h.state.phase !== 'in') return;
  assert.equal(h.state.dayNo, 4);
  assert.equal(h.state.length, 15);
  assert.equal(h.state.periodDaysLeft, 11);
  assert.ok(Math.abs(h.state.periodProgress - 4 / 15) < 1e-9);
  // the two measures are different things and move at different speeds
  assert.notEqual(h.state.periodProgress, h.progress);
});

test('a one-day period is done the moment it starts', () => {
  const short = { ...s, stayDays: 1 };
  const h = homeSummary(buildPlan(short, [{ kind: 'stay' as const, start: '2026-12-03' }]), short, '2026-12-03');
  assert.equal(h.state.phase, 'in');
  if (h.state.phase !== 'in') return;
  assert.equal(h.state.periodProgress, 1);
  assert.equal(h.state.periodDaysLeft, 0);
});

test('the return day is the leave own last day, not the day after', () => {
  const s2 = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
  const log2 = [
    { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave' as const, start: '2026-12-18' },
  ];
  const plan2 = buildPlan(s2, log2);
  const leaveEnd = plan2.periods[1].end!;
  assert.equal(leaveEnd, '2027-01-01');
  for (const day of ['2026-12-18', '2027-01-01']) {
    const h = homeSummary(plan2, s2, day);
    assert.equal(h.state.phase, 'in');
    if (h.state.phase !== 'in') return;
    assert.equal(h.state.kind, 'leave');
    assert.equal(h.state.changeOn, leaveEnd, `on ${day}`);
    assert.equal(h.state.changeIn, diffDays(day, leaveEnd), `on ${day}`);
  }
  const last = homeSummary(plan2, s2, '2027-01-01');
  assert.equal(last.state.phase === 'in' && last.state.changeIn, 0);
  const back = homeSummary(plan2, s2, '2027-01-02');
  assert.equal(back.state.phase === 'in' && back.state.kind, 'stay');
  assert.equal(back.state.phase === 'in' && back.state.changeOn, '2027-01-17');
});
