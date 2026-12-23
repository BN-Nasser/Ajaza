import test from 'node:test';
import assert from 'node:assert/strict';
import { fromHijri, toHijri } from './hijri.ts';
import { addDays } from '../engine/dates.ts';

test('known anchor: 1 Shawwal 1420 is 2000-01-08', () => {
  assert.deepEqual(toHijri('2000-01-08'), { year: 1420, month: 10, day: 1 });
});

test('round trip over a long range', () => {
  let d = '2020-01-01';
  for (let i = 0; i < 4000; i++) {
    const h = toHijri(d);
    assert.equal(fromHijri(h), d);
    d = addDays(d, 1);
  }
});

test('matches the ICU islamic-civil calendar for every day in 2026-2027', () => {
  const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-civil-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  let d = '2026-01-01';
  for (let i = 0; i < 730; i++) {
    const parts = fmt.formatToParts(new Date(d + 'T00:00:00Z'));
    const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
    const h = toHijri(d);
    assert.deepEqual([h.year, h.month, h.day], [get('year'), get('month'), get('day')], d);
    d = addDays(d, 1);
  }
});
