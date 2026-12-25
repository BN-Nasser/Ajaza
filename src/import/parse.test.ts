import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHistory } from './parse.ts';
import { HIS_HISTORY_TEXT, HIS_PERIODS } from './history.ts';

test('his own eight periods read back exactly as he dictated them', () => {
  const r = parseHistory(HIS_HISTORY_TEXT);
  assert.equal(r.understood, true);
  assert.equal(r.periods.length, 8);
  assert.deepEqual(
    r.periods.map((p) => [p.kind, p.start, p.end]),
    HIS_PERIODS.map((p) => [p.kind, p.start, p.end]),
  );
  // The names he gave the first three ride with the prefill, so the history does not arrive bare.
  assert.deepEqual(
    HIS_PERIODS.map((p) => p.name ?? null),
    ['مركز التدريب', 'إجازة مركز التدريب', 'الترحيل والتأهيل في القاعدة', null, null, null, null, null],
  );
});

test('the line he would type by hand reads: type first, month names, no year', () => {
  const r = parseHistory('إقامة 12 يوليو - 17 سبتمبر\nإجازة 18 سبتمبر - 27 سبتمبر', { startYear: 2026 });
  assert.equal(r.understood, true);
  assert.deepEqual(r.periods, [
    { kind: 'stay', start: '2026-07-12', end: '2026-09-17' },
    { kind: 'leave', start: '2026-09-18', end: '2026-09-27' },
  ]);
});

test('numbers, Arabic-Indic digits, the type last, and a shared month all read', () => {
  const r = parseHistory('12/7/2026 - 17/9/2026 إقامة\n١٨ سبتمبر - ٢٧ سبتمبر إجازة', { startYear: 2026 });
  assert.equal(r.understood, true);
  assert.deepEqual(r.periods.map((p) => [p.kind, p.start, p.end]), [
    ['stay', '2026-07-12', '2026-09-17'],
    ['leave', '2026-09-18', '2026-09-27'],
  ]);
});

test('a date with no year after December rolls into the next year, not back into this one', () => {
  const r = parseHistory('إجازة 20 ديسمبر - 3 يناير', { startYear: 2026 });
  assert.equal(r.understood, true);
  assert.deepEqual(r.periods[0], { kind: 'leave', start: '2026-12-20', end: '2027-01-03' });
});

test('a line it cannot read says which line it is and what it expected', () => {
  const r = parseHistory('إقامة 12 يوليو 2026 - 17 سبتمبر 2026\n12 يوليو - 17 سبتمبر\nإقامة 12 يوليو 2026 - 17 سبتمبر 2026');
  assert.equal(r.understood, false);
  const bad = r.lines.filter((l) => l.error);
  assert.equal(bad.length, 1);
  assert.equal(bad[0].line, 2);
  assert.match(bad[0].error ?? '', /إقامة|إجازة/);
  // The good lines are still read: one bad line never drops the rest.
  assert.equal(r.periods.length, 2);
});

test('an impossible day is named, and the line keeps its place', () => {
  const r = parseHistory('إقامة 31 فبراير 2026 - 5 مارس 2026');
  assert.equal(r.understood, false);
  assert.match(r.lines[0].error ?? '', /31\/2/);
});

test('an end before the start is refused with a reason, not flipped', () => {
  const r = parseHistory('إجازة 17 سبتمبر 2026 - 12 يوليو 2026');
  assert.equal(r.understood, false);
  assert.match(r.lines[0].error ?? '', /النهاية قبل البداية/);
  assert.equal(r.periods.length, 0);
});
