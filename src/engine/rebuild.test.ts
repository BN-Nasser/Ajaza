import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from './cycle.ts';
import { addDays, diffDays } from './dates.ts';
import { previewRebuild, rebuildLog } from './rebuild.ts';

const s = { startDate: '2026-07-15', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

/** His log as the app holds it: six periods, with the first two merged into one 78-day stay. */
const stored = [
  { kind: 'stay' as const, start: '2026-07-16', end: '2026-10-01', name: 'مركز التدريب', nameFixed: true },
  { kind: 'leave' as const, start: '2026-10-02', end: '2026-10-27' },
  { kind: 'stay' as const, start: '2026-10-28', end: '2026-11-22' },
  { kind: 'leave' as const, start: '2026-11-23', end: '2026-12-02' },
  { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-19' },
  { kind: 'leave' as const, start: '2026-12-20' },
];

/** The chain he confirmed: 65, 10, 26, 10, 16, 14, 17, 15 from 15 July. */
const real = [65, 10, 26, 10, 16, 14, 17, 15];

test('his real chain comes out exactly, from 15 July', () => {
  const p = previewRebuild(s, stored, real, 'stay');
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.deepEqual(
    p.rows.map((r) => [r.kind, r.start, r.end, r.length]),
    [
      ['stay', '2026-07-15', '2026-09-17', 65],
      ['leave', '2026-09-18', '2026-09-27', 10],
      ['stay', '2026-09-28', '2026-10-23', 26],
      ['leave', '2026-10-24', '2026-11-02', 10],
      ['stay', '2026-11-03', '2026-11-18', 16],
      ['leave', '2026-11-19', '2026-12-02', 14],
      ['stay', '2026-12-03', '2026-12-19', 17],
      ['leave', '2026-12-20', '2027-01-03', 15],
    ],
  );
  assert.equal(p.delta, 2);
});

test('the chain closes: the lengths add up to the span, and the next period starts the day after', () => {
  const p = previewRebuild(s, stored, real, 'stay');
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.equal(real.reduce((a, b) => a + b, 0), diffDays('2026-07-15', '2027-01-03') + 1);
  const last = p.rows[p.rows.length - 1];
  assert.equal(last.end, '2027-01-03');
  const plan = buildPlan(s, rebuildLog(p.rows, stored));
  assert.equal(plan.periods[p.rows.length].start, addDays(last.end, 1));
  assert.equal(plan.periods[p.rows.length].kind, 'stay');
});

test('his name follows the day it was written on', () => {
  const p = previewRebuild(s, stored, real, 'stay');
  assert.equal(p.ok, true);
  if (!p.ok) return;
  const log = rebuildLog(p.rows, stored);
  assert.equal(log[0].name, 'مركز التدريب');
  assert.equal(log[0].nameFixed, true);
  assert.equal(log[1].name, undefined);
});

test('every stored period whose first day no longer starts a period is named', () => {
  const p = previewRebuild(s, stored, real, 'stay');
  assert.equal(p.ok, true);
  if (!p.ok) return;
  // Two of the six keep their own first day: 3 December and 20 December already sit right.
  assert.equal(p.replaced.length, 4);
  assert.ok(p.replaced.some((q) => q.name === 'مركز التدريب'));
  assert.equal(p.replaced[0].length, 78);
  assert.ok(!p.replaced.some((q) => q.start === '2026-12-03' || q.start === '2026-12-20'));
});

test('it refuses a log that holds a period before the service start', () => {
  const early = [
    { kind: 'stay' as const, start: '2026-07-01', end: '2026-07-20' },
    { kind: 'leave' as const, start: '2026-07-21' },
  ];
  const p = previewRebuild(s, early, [20, 15], 'stay');
  assert.equal(p.ok === false && p.reason, 'before-start');
});

test('it refuses a log with an overlap or a hole', () => {
  const overlap = [
    { kind: 'stay' as const, start: '2026-07-15', end: '2026-08-01' },
    { kind: 'leave' as const, start: '2026-08-01' },
  ];
  const gap = [
    { kind: 'stay' as const, start: '2026-07-15', end: '2026-08-01' },
    { kind: 'leave' as const, start: '2026-08-05' },
  ];
  const a = previewRebuild(s, overlap, [18, 15], 'stay');
  const b = previewRebuild(s, gap, [18, 15], 'stay');
  assert.equal(a.ok === false && a.reason, 'overlap');
  assert.equal(b.ok === false && b.reason, 'gap');
});

test('a length of zero or a fraction is refused rather than rounded', () => {
  assert.equal(previewRebuild(s, stored, [65, 0, 26, 10, 16, 14, 17, 15], 'stay').ok, false);
  assert.equal(previewRebuild(s, stored, [65, 10.5, 26, 10, 16, 14, 17, 15], 'stay').ok, false);
});

test('the chain can start on a leave when the service does', () => {
  const p = previewRebuild(s, stored, [20, 15], 'leave');
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.equal(p.rows[0].kind, 'leave');
  assert.equal(p.rows[1].kind, 'stay');
});
