import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_DATA, type AppData } from './types.ts';
import { correctedLog, isCorrected, migrateRecord, reapplyRecord, RECORD_START } from './recordMigration.ts';
import { buildPlan } from '../engine/cycle.ts';
import { diffDays } from '../engine/dates.ts';

const settings = { startDate: '2026-07-16', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const oldLog = [
  { kind: 'stay' as const, start: '2026-07-16', end: '2026-10-01', name: 'مركز التدريب', nameFixed: true },
  { kind: 'leave' as const, start: '2026-10-02', end: '2026-10-27' },
  { kind: 'stay' as const, start: '2026-10-28', end: '2026-11-22' },
  { kind: 'leave' as const, start: '2026-11-23', end: '2026-12-02' },
  { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-19' },
  { kind: 'leave' as const, start: '2026-12-20' },
];
const data: AppData = { ...EMPTY_DATA, settings, log: oldLog };

test('the correction writes the eight periods from 15 July', () => {
  const out = migrateRecord(data, '2026-12-25');
  assert.equal(out.settings!.startDate, RECORD_START);
  assert.equal(out.log.length, 8);
  assert.deepEqual(
    out.log.map((p) => [p.kind, p.start, p.end]),
    correctedLog().map((p) => [p.kind, p.start, p.end]),
  );
  assert.equal(out.log[0].name, 'فترة مركز التدريب');
  assert.equal(out.log[1].name, 'إجازة مركز التدريب');
  assert.equal(out.log[2].name, 'فترة التأهيل بالقاعدة');
  assert.equal(diffDays(out.log[0].start, out.log[7].end!) + 1, 173);
  assert.equal(out.recordV, 1);
});

test('it keeps the old record so he can go back to it', () => {
  const out = migrateRecord(data, '2026-12-25');
  assert.ok(out.recordBackup);
  assert.equal(out.recordBackup!.startDate, '2026-07-16');
  assert.equal(out.recordBackup!.log.length, 6);
  assert.equal(out.recordBackup!.at, '2026-12-25');
});

test('running it twice changes nothing', () => {
  const once = migrateRecord(data, '2026-12-25');
  const twice = migrateRecord(once, '2026-12-26');
  assert.equal(twice, once);
});

test('a reinstall that restores the old file lands on the same record, not a longer one', () => {
  const once = migrateRecord(data, '2026-12-25');
  const restored = { ...data };
  const again = migrateRecord(restored, '2026-12-26');
  assert.deepEqual(again.log, once.log);
  assert.equal(again.log.length, 8);
});

test('a record he shaped himself is left alone', () => {
  const otherStart = migrateRecord({ ...data, settings: { ...settings, startDate: '2026-08-07' } }, '2026-12-25');
  assert.equal(otherStart.settings!.startDate, '2026-08-07');
  assert.equal(otherStart.log.length, 6);
  assert.equal(otherStart.recordV, undefined);
  const seven = migrateRecord({ ...data, log: [...oldLog, { kind: 'stay' as const, start: '2027-01-04', end: '2027-01-18' }] }, '2026-12-25');
  assert.equal(seven.log.length, 7);
  assert.equal(seven.settings!.startDate, '2026-07-16');
});

test('a record that is already right is only stamped', () => {
  const right: AppData = { ...EMPTY_DATA, settings: { ...settings, startDate: RECORD_START }, log: correctedLog() };
  const out = migrateRecord(right, '2026-12-25');
  assert.equal(out.recordV, 1);
  assert.equal(out.recordBackup, undefined);
  assert.deepEqual(out.log, right.log);
});

test('the corrected chain still plans forward without a gap', () => {
  const out = migrateRecord(data, '2026-12-25');
  const plan = buildPlan(out.settings!, out.log);
  assert.equal(plan.periods[8].start, '2027-01-04');
  assert.equal(plan.periods[8].kind, 'stay');
});

test('the door swings both ways: restore, then apply the correction again', () => {
  const fixed = migrateRecord(data, '2026-12-25');
  assert.equal(isCorrected(fixed.settings!.startDate, fixed.log), true);
  // What the restore row does: the old record back, and the kept copy untouched.
  const back = { ...fixed, settings: { ...fixed.settings!, startDate: fixed.recordBackup!.startDate }, log: fixed.recordBackup!.log };
  assert.equal(isCorrected(back.settings.startDate, back.log), false);
  assert.ok(back.recordBackup);
  // And what the row does after that: the correction again, with the old record still kept.
  const again = reapplyRecord(back);
  assert.equal(isCorrected(again.settings!.startDate, again.log), true);
  assert.equal(again.recordBackup!.startDate, '2026-07-16');
  assert.equal(again.recordBackup!.log.length, 6);
  assert.equal(again.log.length, 8);
  // Twice more, to be sure nothing accumulates.
  const b2 = { ...again, settings: { ...again.settings!, startDate: again.recordBackup!.startDate }, log: again.recordBackup!.log };
  assert.equal(reapplyRecord(b2).log.length, 8);
});

test('a record he edited after the correction is not mistaken for the old one', () => {
  const fixed = migrateRecord(data, '2026-12-25');
  const edited = { ...fixed, log: fixed.log.map((p, i) => (i === 0 ? { ...p, name: 'مركز التدريب' } : p)) };
  assert.equal(isCorrected(edited.settings!.startDate, edited.log), true, 'names are his, the dates are the record');
  const moved = { ...fixed, settings: { ...fixed.settings!, startDate: '2026-07-16' } };
  assert.equal(isCorrected(moved.settings.startDate, moved.log), false);
});
