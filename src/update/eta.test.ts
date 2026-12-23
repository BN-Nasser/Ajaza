import test from 'node:test';
import assert from 'node:assert/strict';
import { humanBytes, humanEta, speedEta } from './eta.ts';

test('speed is measured over the recent window, not the whole download', () => {
  // 1 MB/s for the first 10 s, then 100 KB/s for the last 4 s.
  const s = [
    { t: 0, bytes: 0 },
    { t: 10000, bytes: 10 * 1024 * 1024 },
    { t: 12000, bytes: 10 * 1024 * 1024 + 200 * 1024 },
    { t: 14000, bytes: 10 * 1024 * 1024 + 400 * 1024 },
  ];
  const r = speedEta(s, 20 * 1024 * 1024);
  assert.ok(Math.abs(r.bps - 100 * 1024) < 1024, `got ${r.bps}`);
  assert.ok(r.etaSec && Math.abs(r.etaSec - (20 * 1024 * 1024 - (10 * 1024 * 1024 + 400 * 1024)) / (100 * 1024)) < 3);
});

test('a stalled download reports no speed and no estimate', () => {
  const r = speedEta([{ t: 0, bytes: 100 }, { t: 5000, bytes: 100 }], 1000);
  assert.equal(r.bps, 0);
  assert.equal(r.etaSec, null);
});

test('one sample is not enough to promise anything', () => {
  assert.deepEqual(speedEta([{ t: 0, bytes: 10 }], 100), { bps: 0, etaSec: null });
});

test('finished download has zero left', () => {
  const r = speedEta([{ t: 0, bytes: 0 }, { t: 1000, bytes: 500 }], 500);
  assert.equal(r.etaSec, 0);
});

test('sizes read like a person would say them', () => {
  assert.deepEqual(humanBytes(46 * 1024 * 1024), { value: '46.0', unit: 'MB' });
  assert.deepEqual(humanBytes(800 * 1024), { value: '800', unit: 'KB' });
  assert.deepEqual(humanBytes(0), { value: '0', unit: 'KB' });
});

test('time left is minutes and seconds, and refuses to guess past 99 minutes', () => {
  assert.deepEqual(humanEta(65), { minutes: 1, seconds: 5 });
  assert.equal(humanEta(99 * 60 + 30), null);
  assert.equal(humanEta(null), null);
});
