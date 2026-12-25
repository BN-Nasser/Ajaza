import test from 'node:test';
import assert from 'node:assert/strict';
import { ltr, refLabel } from './format.ts';
import { buildPlan } from './engine/cycle.ts';
import { widgetPayload } from './native/widget.ts';

/**
 * A number pair in a right-to-left line is re-ordered by the renderer unless it is isolated:
 * "94:5" reads as "5:94", "8/15" as "15/8". These are the places the app puts one in a line.
 */
test('a surah reference is kept left to right', () => {
  assert.equal(refLabel('94:5'), '\u202A94:5\u202C');
  assert.equal(refLabel('2:153'), '\u202A2:153\u202C');
});

test('the widget fraction is kept left to right', () => {
  const settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
  const log = [
    { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave' as const, start: '2026-12-18' },
  ];
  const plan = buildPlan(settings, log);
  const w = widgetPayload(plan, settings, '2026-12-25', 'ar', 'latin');
  assert.match(w.title, /\u202A8\/15\u202C/);
});

test('ltr wraps and closes in the right order', () => {
  assert.equal(ltr('a'), '\u202Aa\u202C');
});
