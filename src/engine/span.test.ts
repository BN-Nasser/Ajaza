import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, monthsDays } from './span.ts';

test('addMonths clamps the day at the end of a short month', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
  assert.equal(addMonths('2027-03-01', -1), '2027-02-01');
});

test('monthsDays splits a long stretch into months and days', () => {
  assert.deepEqual(monthsDays('2027-01-01', '2027-01-01'), { months: 0, days: 0 });
  assert.deepEqual(monthsDays('2027-01-01', '2027-01-10'), { months: 0, days: 9 });
  assert.deepEqual(monthsDays('2027-01-01', '2027-02-01'), { months: 1, days: 0 });
  assert.deepEqual(monthsDays('2027-01-01', '2027-03-05'), { months: 2, days: 4 });
  assert.deepEqual(monthsDays('2027-03-05', '2027-01-01'), { months: 0, days: 0 });
});
