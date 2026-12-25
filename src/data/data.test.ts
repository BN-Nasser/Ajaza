import test from 'node:test';
import assert from 'node:assert/strict';
import { isISODate, validateLog, validateSettings } from './validate.ts';
import { exportBackup, parseBackup } from './backup.ts';
import { Store, type KV } from './store.ts';
import { EMPTY_DATA, type AppData } from './types.ts';
import { DEFAULT_DATA } from './defaultState.ts';
import { DEFAULT_APPEARANCE } from '../theme/appearance.ts';

const settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };

test('isISODate rejects impossible dates', () => {
  assert.equal(isISODate('2027-02-29'), false);
  assert.equal(isISODate('2028-02-29'), true);
  assert.equal(isISODate('2027-1-5'), false);
});

test('settings validation', () => {
  assert.deepEqual(validateSettings(settings), []);
  assert.ok(validateSettings({ ...settings, endDate: '2026-12-03' }).includes('endBeforeStart'));
  assert.ok(validateSettings({ ...settings, leaveDays: 0 }).includes('leaveDays'));
  assert.ok(validateSettings({ ...settings, stayDays: 2.5 }).includes('stayDays'));
});

test('log validation catches gaps, overlaps and repeated kinds', () => {
  const ok = [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-31' },
    { kind: 'stay', start: '2027-01-01' },
  ] as const;
  assert.deepEqual(validateLog([...ok]), []);
  assert.ok(validateLog([ok[0], { ...ok[1], start: '2026-12-20' }]).some((e) => e.startsWith('gap')));
  assert.ok(validateLog([ok[0], { ...ok[1], start: '2026-12-17' }]).some((e) => e.startsWith('gap')));
  assert.ok(validateLog([ok[0], { kind: 'stay', start: '2026-12-18' }]).some((e) => e.startsWith('alternate')));
  assert.ok(validateLog([{ kind: 'stay', start: '2026-12-03' }, ok[1]]).some((e) => e.startsWith('open')));
});

test('backup round trip keeps everything', () => {
  const data: AppData = {
    ...EMPTY_DATA,
    lang: 'en',
    settings,
    log: [{ kind: 'stay', start: '2026-12-03', end: '2026-12-19' }],
  };
  const res = parseBackup(exportBackup(data));
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.data, data);
});

test('restore refuses bad files', () => {
  assert.equal(parseBackup('not json').ok, false);
  assert.equal(parseBackup('{"app":"other"}').ok, false);
  const bad = JSON.stringify({ app: 'ajaza', version: 1, settings: { ...settings, endDate: '2020-01-01' }, log: [] });
  assert.equal(parseBackup(bad).ok, false);
});

test('store persists and reloads', async () => {
  const mem = new Map<string, string>();
  const kv: KV = { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) };
  const a = new Store(kv);
  // A fresh install starts from the shipped default, so settings are already filled.
  assert.deepEqual((await a.load()).settings, DEFAULT_DATA.settings);
  await a.save({ ...EMPTY_DATA, settings });
  const b = new Store(kv);
  assert.deepEqual((await b.load()).settings, settings);
});

test('passes travel in the backup and are validated', () => {
  const data: AppData = { ...EMPTY_DATA, settings, log: [{ kind: 'stay', start: '2026-12-03' }], passes: [{ start: '2027-01-05', end: '2027-01-06', label: 'إذن' }] };
  const back = parseBackup(exportBackup(data));
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.deepEqual(back.data.passes, data.passes);
    assert.equal(back.data.numerals, 'latin');
    assert.equal(back.data.notify, true);
  }
  const bad = parseBackup(JSON.stringify({ app: 'ajaza', version: 1, settings, log: [], passes: [{ start: '2027-01-06', end: '2027-01-05' }] }));
  assert.equal(bad.ok, false);
});

test('a saved file that still carries the old leave type loads and keeps its periods', () => {
  const log = [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18', end: '2026-12-27', leaveType: 'sick' },
    { kind: 'stay', start: '2026-12-28' },
  ];
  assert.deepEqual(validateLog(log as never), []);
  const back = parseBackup(JSON.stringify({ app: 'ajaza', version: 1, settings, log }));
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.equal(back.data.log.length, 3);
    assert.deepEqual(back.data.log[1], { kind: 'leave', start: '2026-12-18', end: '2026-12-27' });
  }
});

test('the new shipped look reaches a phone that already had one, exactly once', async () => {
  const mem = new Map<string, string>();
  const kv: KV = { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) };
  // An install from before this release: it has its own look, and no appearance version.
  const old = { ...EMPTY_DATA, settings, appearance: { mode: 'light', accent: 'teal', scale: 'l', shape: 'ring', palette: 'cool' } as AppData['appearance'] };
  await new Store(kv).save(old);
  const moved = await new Store(kv).load();
  assert.deepEqual(moved.appearance, DEFAULT_APPEARANCE);
  assert.equal(moved.appearanceV, 1);
  // His periods come through untouched.
  assert.deepEqual(moved.settings, settings);
  // He picks something else; a later launch must not move it again.
  const picked = { ...moved, appearance: { ...moved.appearance, palette: 'plum' as const } };
  await new Store(kv).save(picked);
  const later = await new Store(kv).load();
  assert.equal(later.appearance.palette, 'plum');
});

test('the settings tab he was last on survives a save and a restore, and junk is ignored', () => {
  const back = parseBackup(JSON.stringify({ app: 'ajaza', version: 1, settings, log: [], settingsTab: 'notify' }));
  assert.equal(back.ok, true);
  if (back.ok) assert.equal(back.data.settingsTab, 'notify');
  const junk = parseBackup(JSON.stringify({ app: 'ajaza', version: 1, settings, log: [], settingsTab: 'nonsense' }));
  assert.equal(junk.ok, true);
  if (junk.ok) assert.equal(junk.data.settingsTab, undefined);
});
