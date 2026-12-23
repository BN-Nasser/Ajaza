import test from 'node:test';
import assert from 'node:assert/strict';
import { addPeriod, adjustAt, deleteLast, endPeriodOn, extendPrevious, finishedPeriods, nextEntryDefaults, settle, currentIndex, startPeriodAt, resolveStartEdit, resolveEndEdit, removePeriod, setPeriodKind } from './history.ts';
import { kindNoteLine } from '../i18n/editNote.ts';
import { setPeriodRange, initialLog } from '../data/model.ts';
import { adjustPeriod } from './adjust.ts';
import { buildPlan, type Period, type Settings } from './cycle.ts';
import { validateLog } from '../data/validate.ts';

const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const fresh: Period[] = [{ kind: 'stay', start: '2026-12-03' }];

test('a stay that ran its length flips to leave by itself', () => {
  const out = settle(s, fresh, '2026-12-20');
  assert.deepEqual(out, [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18' },
  ]);
});

test('settle jumps over several periods and counts the leaves taken', () => {
  const out = settle(s, fresh, '2027-02-10');
  assert.equal(out.length, 5);
  assert.equal(out[4].kind, 'stay');
  assert.equal(out[4].end, undefined);
  assert.equal(buildPlan(s, out).leavesTaken, 2);
});

test('settle changes nothing while today is inside the running period', () => {
  assert.equal(settle(s, fresh, '2026-12-10'), fresh);
});

test('settle changes nothing before the start or after the end', () => {
  assert.equal(settle(s, fresh, '2026-11-20'), fresh);
  assert.equal(settle(s, fresh, '2027-10-01'), fresh);
});

test('reopen: went on to leave, but stayed 3 more days, so the leave start shifts', () => {
  const settled = settle(s, fresh, '2026-12-20');
  const out = extendPrevious(s, settled, 1, 3)!;
  assert.equal(out[0].end, '2026-12-20');
  assert.equal(out[1].start, '2026-12-21');
  assert.deepEqual(validateLog(out), []);
  const plan = buildPlan(s, out);
  assert.equal(plan.periods[1].end, '2027-01-04');
  // today (Dec 20) is inside the stay again
  assert.equal(currentIndex(s, out, '2026-12-20'), 0);
  assert.equal(currentIndex(s, out, '2026-12-21'), 1);
});

test('reopen works for a leave too, and later periods re-plan', () => {
  const settled = settle(s, fresh, '2027-01-05');
  const before = buildPlan(s, settled);
  const out = extendPrevious(s, settled, 2, 2)!;
  assert.equal(out[1].end, '2027-01-03');
  assert.equal(out[2].start, '2027-01-04');
  const after = buildPlan(s, out);
  assert.equal(after.periods[3].start, '2027-01-19');
  assert.ok(after.periods[3].start > before.periods[3].start);
});

test('shortening the stay moves the leave earlier', () => {
  const out = endPeriodOn(s, fresh, 0, '2026-12-12')!;
  assert.equal(out[0].end, '2026-12-12');
  assert.equal(buildPlan(s, out).periods[1].start, '2026-12-13');
});

test('end today closes a stay that is still projected', () => {
  const out = endPeriodOn(s, fresh, 0, '2026-12-10')!;
  assert.deepEqual(out[0], { kind: 'stay', start: '2026-12-03', end: '2026-12-10' });
});

test('past history: add periods in order, the current one stays running', () => {
  let log = fresh;
  let r = addPeriod(s, log, { kind: 'leave', start: '2026-12-20', end: '2027-01-03' });
  assert.ok(r.ok);
  if (r.ok) log = r.log;
  assert.equal(log[0].end, '2026-12-19');
  r = addPeriod(s, log, { kind: 'stay', start: '2027-01-04' });
  assert.ok(r.ok);
  if (r.ok) log = r.log;
  assert.equal(log.length, 3);
  assert.deepEqual(validateLog(log), []);
  assert.equal(buildPlan(s, log).leavesTaken, 1);
});

test('past history rejects same kind, gaps and backwards ranges', () => {
  const closed: Period[] = [{ kind: 'stay', start: '2026-12-03', end: '2026-12-17' }];
  assert.deepEqual(addPeriod(s, closed, { kind: 'stay', start: '2026-12-18' }), { ok: false, reason: 'sameKind' });
  assert.deepEqual(addPeriod(s, closed, { kind: 'leave', start: '2026-12-25' }), { ok: false, reason: 'order' });
  assert.deepEqual(addPeriod(s, fresh, { kind: 'leave', start: '2026-12-20', end: '2026-12-10' }), { ok: false, reason: 'range' });
  assert.deepEqual(addPeriod(s, fresh, { kind: 'leave', start: '2026-12-03' }), { ok: false, reason: 'order' });
});

test('defaults for the next entry follow the last period', () => {
  assert.deepEqual(nextEntryDefaults(s, fresh), { kind: 'leave', start: '2026-12-18' });
});

test('delete last reopens the one before it', () => {
  const log = settle(s, fresh, '2026-12-20');
  assert.deepEqual(deleteLast(log), [{ kind: 'stay', start: '2026-12-03' }]);
  assert.equal(deleteLast(fresh), null);
});

test('picking a new start for the current period moves the end of the previous one', () => {
  const settled = settle(s, fresh, '2026-12-20');
  const out = endPeriodOn(s, settled, 0, '2026-12-19')!;
  assert.equal(out[0].end, '2026-12-19');
  assert.equal(out[1].start, '2026-12-20');
  assert.deepEqual(validateLog(out), []);
  assert.equal(endPeriodOn(s, settled, 0, '2026-12-01'), null);
});

test('every finished period can be picked, stay or leave, and moved', () => {
  const log = settle(s, fresh, '2027-02-10');
  const plan = buildPlan(s, log);
  const cur = currentIndex(s, log, '2027-02-10');
  const fin = finishedPeriods(plan, cur);
  assert.equal(fin.length, cur);
  assert.deepEqual(fin.map((f) => f.period.kind), ['stay', 'leave', 'stay', 'leave']);
  // adding days to the very first stay pushes everything after it, not just the next card
  const out = adjustAt(s, log, fin[0].index, 3)!;
  assert.equal(out[0].end, '2026-12-20');
  assert.equal(out[1].start, '2026-12-21');
  assert.deepEqual(validateLog(out), []);
  // the second leave is editable the same way
  const out2 = adjustAt(s, log, fin[3].index, 2)!;
  assert.equal(out2[3].end, '2027-02-02');
  assert.deepEqual(validateLog(out2), []);
});

test('nothing is finished before the first period ends', () => {
  const plan = buildPlan(s, fresh);
  assert.deepEqual(finishedPeriods(plan, 0), []);
  assert.deepEqual(finishedPeriods(plan, -1), []);
});

test('moving a period start back shortens the one before it and drags the rest', () => {
  const log = settle(s, fresh, '2026-12-20');
  const r = startPeriodAt(s, log, 1, '2026-12-15');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[0].end, '2026-12-14');
  assert.equal(r.log[1].start, '2026-12-15');
  assert.equal(r.log[1].end, undefined); // the running period keeps running
  assert.deepEqual(validateLog(r.log), []);
});

test('a start cannot move past the day the previous period began', () => {
  const log = settle(s, fresh, '2026-12-20');
  const r = startPeriodAt(s, log, 1, '2026-12-03');
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.earliest, '2026-12-04');
});

test('a start can land one day into the previous period', () => {
  const log = settle(s, fresh, '2026-12-20');
  const r = startPeriodAt(s, log, 1, '2026-12-04');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[0].end, '2026-12-03');
  assert.equal(r.log[1].start, '2026-12-04');
  assert.deepEqual(validateLog(r.log), []);
});

test('the first period start moves the whole log with it', () => {
  const log = settle(s, fresh, '2026-12-20');
  const r = startPeriodAt(s, log, 0, '2026-11-30');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[0].start, '2026-11-30');
  assert.equal(r.log[1].start, '2026-12-15');
  assert.deepEqual(validateLog(r.log), []);
});

test('a one-day previous period still leaves one place the start can go', () => {
  const log: Period[] = [
    { kind: 'stay', start: '2026-11-18', end: '2026-12-16' },
    { kind: 'leave', start: '2026-12-17', end: '2026-12-17' },
    { kind: 'stay', start: '2026-12-18', end: '2027-01-03' },
  ];
  const bad = startPeriodAt(s, log, 2, '2026-12-15');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.earliest, '2026-12-18');
  const good = startPeriodAt(s, log, 2, '2026-12-18');
  assert.equal(good.ok, true);
});

const midLog: Period[] = [
  { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
  { kind: 'leave', start: '2026-12-18', end: '2027-01-01' },
  { kind: 'stay', start: '2027-01-02', end: '2027-01-16' },
  { kind: 'leave', start: '2027-01-17' },
];

const lengths = (log: Period[]) => log.map((p) => (p.end ? diff(p.start, p.end) + 1 : 0));
function diff(a: string, b: string) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
function noEmpty(log: Period[]) {
  for (let i = 0; i < log.length - 1; i++) assert.ok(diff(log[i].start, log[i].end!) >= 0, `period ${i} is empty`);
}

test('moving a mid-plan start shifts the whole rest and keeps every length', () => {
  const r = resolveStartEdit(s, midLog, 2, '2027-01-05');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[1].end, '2027-01-04');
  assert.equal(r.log[2].start, '2027-01-05');
  assert.equal(r.log[2].end, '2027-01-19');
  assert.equal(r.log[3].start, '2027-01-20');
  assert.equal(r.note.moved.days, 3);
  assert.equal(r.note.moved.count, buildPlan(s, r.log).periods.length - 3);
  assert.equal(r.note.clampedTo, undefined);
  assert.equal(r.note.shrunk, undefined);
  noEmpty(r.log);
});

test('an end before the start is pulled back to the first day, so a period is never empty', () => {
  const r = resolveEndEdit(s, midLog, 2, '2026-01-01');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[2].start, '2027-01-02');
  assert.equal(r.log[2].end, '2027-01-02');
  assert.equal(r.note.clampedTo, '2027-01-02');
  noEmpty(r.log);
});

test('adding days to a past period moves the later ones by the same amount', () => {
  const r = resolveEndEdit(s, midLog, 1, '2027-01-06');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[1].end, '2027-01-06');
  assert.equal(r.log[2].start, '2027-01-07');
  assert.equal(diff(r.log[2].start, r.log[2].end!), 14);
  assert.equal(r.log[3].start, '2027-01-22');
  assert.equal(r.note.moved.days, 5);
  assert.equal(r.note.moved.count, buildPlan(s, r.log).periods.length - 2);
});

test('dropping a period joins the two around it instead of leaving a gap', () => {
  const out = removePeriod(midLog, 1);
  assert.ok(out);
  assert.equal(out!.length, 2);
  assert.equal(out![0].kind, 'stay');
  assert.equal(out![0].end, '2027-01-16');
  assert.equal(out![1].kind, 'leave');
  assert.equal(out![1].start, '2027-01-17');
});

test('the log editor clamps a past period instead of refusing the change', () => {
  const out = setPeriodRange(s, midLog, 2, '2026-12-01', '2026-12-01');
  assert.ok(out);
  assert.equal(out!.log[1].end, '2026-12-18');
  assert.equal(out!.log[2].start, '2026-12-19');
  noEmpty(out!.log);
  assert.deepEqual(validateLog(out!.log), []);
});

test('a start that would leave nothing of the period before asks first, then drops it', () => {
  const ask = resolveStartEdit(s, midLog, 2, '2026-12-10');
  assert.equal(ask.ok, false);
  if (ask.ok) return;
  assert.equal(ask.reason, 'confirm');
  if (ask.reason !== 'confirm') return;
  assert.equal(ask.deletes.index, 1);
  assert.equal(ask.deletes.period.kind, 'leave');

  const done = resolveStartEdit(s, midLog, 2, '2026-12-10', { confirmDelete: true });
  assert.equal(done.ok, true);
  if (!done.ok) return;
  // the leave is gone and the two stays around it are now one block
  assert.equal(done.log.length, 2);
  assert.equal(done.log[0].kind, 'stay');
  assert.equal(done.log[0].start, '2026-12-03');
  assert.equal(done.log[0].end, '2027-01-16');
  assert.equal(done.log[1].kind, 'leave');
  assert.deepEqual(done.note.deleted, { kind: 'leave', start: '2026-12-18', end: '2027-01-01' });
  noEmpty(done.log);
  assert.deepEqual(validateLog(done.log), []);
});

test('a start that still leaves one day only shortens the period before it', () => {
  const r = resolveStartEdit(s, midLog, 2, '2026-12-19');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[1].start, '2026-12-18');
  assert.equal(r.log[1].end, '2026-12-18');
  assert.equal(r.log[2].start, '2026-12-19');
  assert.equal(r.note.deleted, undefined);
  noEmpty(r.log);
});

test('switching a past period to the other type joins it with its neighbour and flips the rest', () => {
  const r = setPeriodKind(s, midLog, 1, 'stay');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  // the leave becomes a stay, joins the stay before it, and the rest take the other type
  assert.equal(r.log.length, 3);
  assert.equal(r.log[0].kind, 'stay');
  assert.equal(r.log[0].start, '2026-12-03');
  assert.equal(r.log[0].end, '2027-01-01');
  assert.equal(r.log[1].kind, 'leave');
  assert.equal(r.log[1].start, '2027-01-02');
  assert.equal(r.log[2].kind, 'stay');
  assert.equal(r.log[2].start, '2027-01-17');
  assert.equal(r.note.to, 'stay');
  assert.equal(r.note.merged, 'before');
  assert.equal(r.note.flipped, 2);
  assert.deepEqual(validateLog(r.log), []);
  noEmpty(r.log);
});

test('switching the running period changes the projection after it', () => {
  const before = buildPlan(s, midLog);
  const r = setPeriodKind(s, midLog, 3, 'stay');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.log[r.log.length - 1].kind, 'stay');
  assert.equal(r.log[r.log.length - 1].end, undefined);
  assert.deepEqual(validateLog(r.log), []);
  const after = buildPlan(s, r.log);
  assert.equal(before.periods[3].kind, 'leave');
  assert.equal(after.periods[2].kind, 'stay');
  assert.equal(after.periods[3].kind, 'leave');
});

test('switching to the type a period already has changes nothing', () => {
  const r = setPeriodKind(s, midLog, 1, 'leave');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.log, midLog);
  assert.equal(r.note.flipped, 0);
});

test('the type note says what the switch did', () => {
  assert.equal(
    kindNoteLine({ from: 'leave', to: 'stay', merged: 'before', flipped: 2, block: { kind: 'stay', start: '2026-12-03' } }, 'ar', (v) => String(v)),
    'بقت إقامة · واتدمجت مع اللي قبلها · 2 فترات بعدها اتغير نوعها',
  );
  assert.equal(
    kindNoteLine({ from: 'stay', to: 'leave', merged: 'before', flipped: 1, block: { kind: 'leave', start: '2026-12-03' } }, 'en', (v) => String(v)),
    'now leave · joined the one before it · 1 period after it changed type',
  );
});

test('adding days to a finished period pulls it back to today and it becomes the running one', () => {
  const today = '2027-02-10';
  const before = buildPlan(s, midLog);
  assert.ok(before.periods[2].end! < today);
  const need = Math.round((Date.parse(today) - Date.parse(before.periods[2].end!)) / 86400000);
  const r = adjustPeriod(s, midLog, 2, need);
  assert.ok(r.ok);
  if (!r.ok) return;
  const after = buildPlan(s, r.log);
  const holder = after.periods.findIndex((p) => today >= p.start && today <= (p.end ?? p.start));
  assert.equal(holder, 2);
  assert.equal(after.periods[2].end, today);
  // the period that used to hold today simply moved later
  assert.equal(after.periods[3].start > today, true);
});

test('a new plan starts with the type picked in Settings', () => {
  assert.equal(initialLog(s)[0].kind, 'stay');
  assert.equal(initialLog({ ...s, defaultKind: 'leave' })[0].kind, 'leave');
});
