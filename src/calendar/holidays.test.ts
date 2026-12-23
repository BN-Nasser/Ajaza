import test from 'node:test';
import assert from 'node:assert/strict';
import { eventsOn, isFriday, orthodoxEaster, weekdayIndex } from './holidays.ts';
import { addDays } from '../engine/dates.ts';

test('Orthodox Easter matches known years', () => {
  assert.equal(orthodoxEaster(2025), '2025-04-20');
  assert.equal(orthodoxEaster(2026), '2026-04-12');
});

test('Sham El-Nessim 2026 is Monday 13 April, as the presidency list says', () => {
  assert.ok(eventsOn('2026-04-13').some((e) => e.id === 'shamElNessim'));
});

test('fixed holidays', () => {
  assert.ok(eventsOn('2027-01-07').some((e) => e.id === 'copticChristmas' && e.basis === 'rule'));
  assert.ok(eventsOn('2027-10-06').some((e) => e.id === 'oct6'));
});

test('weeks start on Saturday and Friday is the weekend', () => {
  assert.equal(weekdayIndex('2026-12-05'), 0); // Saturday
  assert.equal(isFriday('2026-12-04'), true);
  assert.equal(isFriday('2026-12-06'), false);
});

test('islamic markers are flagged as sighting dependent and Ramadan covers a whole month', () => {
  let ramadanDays = 0;
  let d = '2027-01-01';
  for (let i = 0; i < 365; i++) {
    for (const e of eventsOn(d)) {
      if (e.id === 'ramadan') ramadanDays++;
      if (e.id === 'eidFitr' || e.id === 'eidAdha') assert.equal(e.basis, 'sighting');
    }
    d = addDays(d, 1);
  }
  assert.ok(ramadanDays === 29 || ramadanDays === 30);
});
