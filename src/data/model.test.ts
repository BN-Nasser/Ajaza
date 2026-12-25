import test from 'node:test';
import assert from 'node:assert/strict';
import { applySettings, endRunningAndStartNext, initialLog, renamePeriod, setPeriodNote, setPeriodRange } from './model.ts';
import { validateLog } from './validate.ts';
import type { Period, Settings } from '../engine/cycle.ts';
import { formatDate, formatDateFull, formatWeekday, todayISO } from '../format.ts';

const s = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

test('first log is one running stay', () => {
  assert.deepEqual(initialLog(s), [{ kind: 'stay', start: '2026-12-03' }]);
});

test('ending the running period starts the other kind the next day', () => {
  const log = endRunningAndStartNext(initialLog(s), '2026-12-17')!;
  assert.deepEqual(log, [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18' },
  ]);
  assert.deepEqual(validateLog(log), []);
  assert.equal(endRunningAndStartNext(log, '2026-12-01'), null);
  assert.equal(endRunningAndStartNext([{ kind: 'stay', start: '2026-12-03', end: '2026-12-10' }], '2026-12-11'), null);
});

test('moving the service start moves the whole log with it', () => {
  const log = endRunningAndStartNext(initialLog(s), '2026-12-17')!;
  const moved = applySettings(s, { ...s, startDate: '2026-12-05' }, log);
  assert.equal(moved[0].start, '2026-12-05');
  assert.equal(moved[1].start, '2026-12-20');
  assert.deepEqual(validateLog(moved), []);
});

test('changing only the end date leaves the log alone', () => {
  const log = initialLog(s);
  assert.deepEqual(applySettings(s, { ...s, endDate: '2027-09-10' }, log), log);
});

test('date formatting', () => {
  assert.equal(formatDate('2026-12-03', 'ar'), '3 ديسمبر 2026');
  assert.equal(formatDate('2026-12-03', 'en', false), '3 Dec');
  assert.equal(todayISO(new Date(2026, 11, 6)), '2026-12-06');
});

test('date formatting with weekday', () => {
  assert.equal(formatWeekday('2026-12-03', 'ar'), '\u0627\u0644\u062e\u0645\u064a\u0633');
  assert.equal(formatWeekday('2026-12-11', 'ar'), '\u0627\u0644\u062c\u0645\u0639\u0629');
  assert.equal(formatWeekday('2026-12-05', 'ar'), '\u0627\u0644\u0633\u0628\u062a');
  assert.equal(formatDateFull('2026-12-03', 'ar', false), '\u0627\u0644\u062e\u0645\u064a\u0633 3 \u062f\u064a\u0633\u0645\u0628\u0631');
  assert.equal(formatDateFull('2026-12-08', 'en', false), 'Tuesday 8 Dec');
  assert.equal(formatDateFull('2026-12-08', 'en'), 'Tuesday 8 Dec 2026');
});

test('renamePeriod sets and clears a custom name', () => {
  const log: Period[] = [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
  ];
  const named = renamePeriod(log, 1, 'إجازة العيد');
  assert.ok(named);
  assert.equal(named[1].name, 'إجازة العيد');
  assert.equal(named[0].name, undefined);
  const cleared = renamePeriod(named, 1, '   ');
  assert.ok(cleared);
  assert.equal(cleared[1].name, undefined);
});

test('setPeriodRange edits any old card and re-projects everything after it', () => {
  const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
  const log: Period[] = [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
    { kind: 'stay', start: '2027-01-01' },
  ];
  const r = setPeriodRange(s, log, 1, '2026-12-20', '2027-01-05');
  assert.ok(r);
  assert.equal(r.log[0].end, '2026-12-19');
  assert.equal(r.log[1].start, '2026-12-20');
  assert.equal(r.log[1].end, '2027-01-05');
  assert.equal(r.log[2].start, '2027-01-06');
  assert.deepEqual(validateLog(r.log), []);
  // An end before the start is pulled back to the first day instead of the edit being refused.
  const pulled = setPeriodRange(s, log, 1, '2026-12-25', '2026-12-20');
  assert.ok(pulled);
  assert.equal(pulled.log[1].start, '2026-12-25');
  assert.equal(pulled.log[1].end, '2026-12-25');
  assert.deepEqual(validateLog(pulled.log), []);
});

test('setPeriodRange on the first card moves the service start date and shifts all', () => {
  const s: Settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
  const log: Period[] = [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
  ];
  const r = setPeriodRange(s, log, 0, '2026-12-01', '2026-12-15');
  assert.ok(r);
  assert.equal(r.s.startDate, '2026-12-01');
  assert.equal(r.log[0].start, '2026-12-01');
  assert.equal(r.log[0].end, '2026-12-15');
  assert.equal(r.log[1].start, '2026-12-16');
  assert.deepEqual(validateLog(r.log), []);
});

test('a note goes on one period only and an empty note clears it', () => {
  const log: import('../engine/cycle.ts').Period[] = [
    { kind: 'stay', start: '2026-12-01', end: '2026-12-15' },
    { kind: 'leave', start: '2026-12-16' },
  ];
  const withNote = setPeriodNote(log, 0, '  أول فترة  ')!;
  assert.equal(withNote[0].note, 'أول فترة');
  assert.equal(withNote[1].note, undefined);
  assert.equal(log[0].note, undefined);
  assert.equal(setPeriodNote(withNote, 0, '   ')![0].note, undefined);
  assert.equal(setPeriodNote(log, 9, 'x'), null);
});
