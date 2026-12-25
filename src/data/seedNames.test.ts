import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_NAMES, seedNames } from './seedNames.ts';
import { nameLog } from '../engine/names.ts';
import { HIS_PERIODS } from '../import/history.ts';
import { renamePeriod } from './model.ts';

const plain = () => nameLog(HIS_PERIODS.map((p) => ({ kind: p.kind, start: p.start, end: p.end })), 'ar', 'latin');

test('the seed lands on his imported record by the day each period starts', () => {
  const before = plain();
  const { log, changed } = seedNames(before, 'ar', 'latin');
  assert.equal(changed, true);
  assert.equal(log[0].name, 'مركز التدريب');
  assert.equal(log[1].name, 'إجازة مركز التدريب');
  assert.equal(log[2].name, 'الترحيل والتأهيل في القاعدة');
  // Everything after keeps its default, counted per kind.
  assert.equal(log[3].name, 'إجازة 2');
  assert.equal(log[7].name, 'إجازة 4');
  // Dates are untouched by naming.
  assert.deepEqual(log.map((p) => [p.start, p.end]), before.map((p) => [p.start, p.end]));
});

test('a name he typed is never replaced by the seed', () => {
  const mine = renamePeriod(plain(), 1, 'إجازة البيت');
  const { log } = seedNames(mine!, 'ar', 'latin');
  assert.equal(log[1].name, 'إجازة البيت');
  assert.equal(log[0].name, 'مركز التدريب');
});

test('running the seed twice changes nothing the second time', () => {
  const first = seedNames(plain(), 'ar', 'latin');
  const second = seedNames(first.log, 'ar', 'latin');
  assert.equal(second.changed, false);
  assert.deepEqual(second.log.map((p) => p.name), first.log.map((p) => p.name));
});

test('the seeded names survive every later write to the log', () => {
  const { log } = seedNames(plain(), 'ar', 'latin');
  const again = nameLog(log, 'ar', 'latin');
  assert.deepEqual(again.map((p) => p.name), log.map((p) => p.name));
  // A record with no matching start day is left entirely alone.
  const other = nameLog([{ kind: 'stay' as const, start: '2026-01-01', end: '2026-01-15' }], 'ar', 'latin');
  const untouched = seedNames(other, 'ar', 'latin');
  assert.equal(untouched.changed, false);
  assert.equal(untouched.log[0].name, 'إقامة 1');
  assert.equal(SEED_NAMES.length, 3);
});
