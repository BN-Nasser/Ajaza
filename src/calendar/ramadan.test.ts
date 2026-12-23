import test from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid } from './grid.ts';
import { isRamadanDay, ramadanAround, ramadanOf } from './ramadan.ts';
import { addDays, diffDays } from '../engine/dates.ts';

test('ramadan spans 29 or 30 days and starts in the 9th Hijri month', () => {
  for (const y of [1447, 1448, 1449]) {
    const r = ramadanOf(y);
    const len = diffDays(r.start, r.end) + 1;
    assert.ok(len === 29 || len === 30, `year ${y} length ${len}`);
    assert.equal(isRamadanDay(r.start), true);
    assert.equal(isRamadanDay(r.end), true);
    assert.equal(isRamadanDay(addDays(r.end, 1)), false);
  }
});

test('inside Ramadan it counts down, outside it counts to the next one', () => {
  const r = ramadanOf(1448);
  const inRamadan = ramadanAround(r.start);
  assert.equal(inRamadan.state, 'in');
  assert.equal(inRamadan.dayNo, 1);
  assert.equal(inRamadan.days, diffDays(r.start, r.end) + 1);
  assert.equal(inRamadan.range.start, r.start);

  const before = ramadanAround('2026-12-11');
  assert.equal(before.state, 'before');
  assert.ok(before.days > 0);
  assert.ok(before.range.start > '2026-12-11');
});

test('Ramadan marks every day across both Gregorian month grids', () => {
  const days = (month: number) => monthGrid(2027, month).flat().filter((d): d is string => d !== null).filter(isRamadanDay);
  assert.deepEqual(days(2), Array.from({ length: 21 }, (_, i) => addDays('2027-02-08', i)));
  assert.deepEqual(days(3), Array.from({ length: 9 }, (_, i) => addDays('2027-03-01', i)));
});
