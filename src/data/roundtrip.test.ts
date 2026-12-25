import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, parseBackup } from './backup.ts';
import { EMPTY_DATA, type AppData } from './types.ts';
import { seedNames } from './seedNames.ts';
import { nameLog } from '../engine/names.ts';
import { HIS_PERIODS } from '../import/history.ts';

/** His real record, the one that must survive a move to a new phone. */
const hisData = (): AppData => {
  const log = seedNames(
    nameLog(HIS_PERIODS.map((p) => ({ kind: p.kind, start: p.start, end: p.end })), 'ar', 'latin'),
    'ar',
    'latin',
  ).log;
  return {
    ...EMPTY_DATA,
    settings: { startDate: '2026-07-12', endDate: '2027-09-01', stayDays: 15, leaveDays: 15, defaultKind: 'stay' },
    log,
    numerals: 'latin',
    lang: 'ar',
  };
};

test('a file round trip keeps every period, every name and every date', () => {
  const before = hisData();
  const parsed = parseBackup(exportBackup(before));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const after = parsed.data;
  assert.equal(after.log.length, before.log.length);
  assert.deepEqual(
    after.log.map((p) => [p.kind, p.start, p.end, p.name]),
    before.log.map((p) => [p.kind, p.start, p.end, p.name]),
  );
  assert.deepEqual(after.settings, before.settings);
  // The three names he chose are still his, not the defaults.
  assert.equal(after.log[0].name, 'مركز التدريب');
  assert.equal(after.log[2].name, 'الترحيل والتأهيل في القاعدة');
});

test('a file that does not validate is refused whole, never half applied', () => {
  const before = hisData();
  const broken = JSON.parse(exportBackup(before)) as Record<string, unknown>;
  // One period out of order is enough to refuse the file.
  const log = [...(broken.log as { start: string; end?: string }[])];
  log[2] = { ...log[2], start: '2026-01-01' };
  broken.log = log;
  const parsed = parseBackup(JSON.stringify(broken));
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.ok(parsed.errors.length > 0);
});

test('a file from another app, or with no app mark, is refused', () => {
  assert.equal(parseBackup('{"hello":1}').ok, false);
  assert.equal(parseBackup('not json').ok, false);
  assert.equal(parseBackup('{"app":"other","version":1}').ok, false);
});
