import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DATA } from './defaultState.ts';
import { Store, type KV } from './store.ts';
import { exportBackup, parseBackup } from './backup.ts';
import { validateLog, validatePasses, validateSettings } from './validate.ts';

const memoryKV = (initial: string | null = null): KV & { text: string | null } => {
  const box = {
    text: initial,
    async getItem() {
      return box.text;
    },
    async setItem(_k: string, v: string) {
      box.text = v;
    },
  };
  return box;
};

test('the shipped default is a valid state', () => {
  assert.deepEqual(validateSettings(DEFAULT_DATA.settings!), []);
  assert.deepEqual(validateLog(DEFAULT_DATA.log), []);
  assert.deepEqual(validatePasses(DEFAULT_DATA.passes), []);
  assert.equal(DEFAULT_DATA.settings!.startDate, '2026-07-16');
  assert.equal(DEFAULT_DATA.settings!.endDate, '2027-09-01');
  assert.equal(DEFAULT_DATA.settings!.stayDays, 15);
  assert.equal(DEFAULT_DATA.settings!.leaveDays, 15);
  assert.equal(DEFAULT_DATA.lang, 'ar');
  assert.equal(DEFAULT_DATA.numerals, 'latin');
  assert.equal(DEFAULT_DATA.notify, true);
});

test('the shipped default carries his six periods and the running leave', () => {
  assert.equal(DEFAULT_DATA.log.length, 6);
  const last = DEFAULT_DATA.log[5];
  assert.equal(last.kind, 'leave');
  assert.equal(last.start, '2026-12-20');
  assert.equal(last.end, undefined);
});

test('the default survives the backup round trip', () => {
  const parsed = parseBackup(exportBackup(DEFAULT_DATA));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.data.log, DEFAULT_DATA.log);
    assert.deepEqual(parsed.data.settings, DEFAULT_DATA.settings);
  }
});

test('an empty store starts from the default, not from an empty app', async () => {
  const store = new Store(memoryKV());
  const data = await store.load();
  assert.equal(data.log.length, 6);
  assert.equal(data.settings!.startDate, '2026-07-16');
});

test('data already on the device always wins over the default', async () => {
  const theirs = {
    ...DEFAULT_DATA,
    settings: { startDate: '2025-01-01', endDate: '2026-01-01', stayDays: 20, leaveDays: 10 },
    log: [{ kind: 'stay' as const, start: '2025-01-01' }],
  };
  const store = new Store(memoryKV(exportBackup(theirs)));
  const data = await store.load();
  assert.equal(data.log.length, 1);
  assert.equal(data.settings!.stayDays, 20);
});
