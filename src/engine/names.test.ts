import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultName, nameLog } from './names.ts';
import { HIS_PERIODS } from '../import/history.ts';
import { initialLog, renamePeriod } from '../data/model.ts';
import { setPeriodKind } from './history.ts';
import { buildPlan } from './cycle.ts';

const S = { startDate: '2026-07-12', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

test('an imported history is named from the source: each kind counted from one', () => {
  const named = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'latin');
  assert.deepEqual(
    named.map((p) => p.name),
    ['إقامة 1', 'إجازة 1', 'إقامة 2', 'إجازة 2', 'إقامة 3', 'إجازة 3', 'إقامة 4', 'إجازة 4'],
  );
});

test('a fresh log is named the moment it is created', () => {
  const log = nameLog(initialLog(S), 'ar', 'latin');
  assert.equal(log[0].name, 'إقامة 1');
});

test('a period that changes kind takes the name of its new kind, and the rest recount', () => {
  const named = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'latin');
  const switched = setPeriodKind(S, named, 1, 'stay');
  assert.equal(switched.ok, true);
  if (!switched.ok) return;
  const after = nameLog(switched.log, 'ar', 'latin');
  // The two stays around it became one block, so the names are counted again from the start.
  assert.equal(after[0].name, 'إقامة 1');
  assert.equal(after[1].name, 'إجازة 1');
  assert.ok(after.every((p, i) => i === 0 || p.kind !== after[i - 1].kind));
});

test('the name he typed himself survives every write', () => {
  const named = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'latin');
  const mine = renamePeriod(named, 2, 'تأهيل الوحدة');
  assert.ok(mine);
  const again = nameLog(mine!, 'ar', 'latin');
  assert.equal(again[2].name, 'تأهيل الوحدة');
  assert.equal(again[3].name, 'إجازة 2');
});

test('the default name follows the numerals and the language he reads in', () => {
  assert.equal(defaultName('stay', 3, 'ar', 'arabic'), 'إقامة ٣');
  assert.equal(defaultName('leave', 12, 'ar', 'latin'), 'إجازة 12');
  assert.equal(defaultName('stay', 2, 'en', 'latin'), 'Stay 2');
  const ar = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'arabic');
  assert.equal(ar[0].name, 'إقامة ١');
  assert.equal(ar[7].name, 'إجازة ٤');
});

test('a long name he types is kept whole, and renaming never moves a date or a number', () => {
  const named = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'latin');
  const long = 'الترحيل والتأهيل في القاعدة';
  const out = renamePeriod(named, 2, long);
  assert.ok(out);
  assert.equal(out![2].name, long);
  assert.deepEqual(
    out!.map((p) => [p.start, p.end]),
    named.map((p) => [p.start, p.end]),
  );
  const before = buildPlan(S, named);
  const after = buildPlan(S, out!);
  assert.deepEqual(
    after.periods.map((p) => [p.kind, p.start, p.end]),
    before.periods.map((p) => [p.kind, p.start, p.end]),
  );
  assert.equal(after.leavesRemaining, before.leavesRemaining);
  assert.equal(after.daysGained, before.daysGained);
});

test('clearing the name gives the default back instead of an empty line', () => {
  const named = nameLog(HIS_PERIODS.map((p) => ({ ...p })), 'ar', 'latin');
  const mine = renamePeriod(named, 4, 'مركز التدريب');
  const cleared = renamePeriod(mine!, 4, '   ');
  const again = nameLog(cleared!, 'ar', 'latin');
  assert.equal(again[4].name, 'إقامة 3');
});
