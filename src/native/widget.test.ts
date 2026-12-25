import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../engine/cycle.ts';
import { countdownPayload, widgetPayload } from './widget.ts';

const settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = [
  { kind: 'stay' as const, start: '2026-12-03', end: '2026-12-17' },
  { kind: 'leave' as const, start: '2026-12-18' },
];

test('the widget shows the period he is in, days left in it, and what comes next', () => {
  const plan = buildPlan(settings, log);
  const w = widgetPayload(plan, settings, '2026-12-25', 'ar', 'latin');
  assert.equal(w.title, 'إجازة · \u202A8/15\u202C');
  assert.equal(w.big, '7');
  assert.equal(w.unit, 'يوم فاضل');
  assert.match(w.sub, /^الرجوع 1 يناير$/);
  assert.match(w.foot, /^باقي من الخدمة · /);
});

test('the widget speaks the same numerals as the app', () => {
  const plan = buildPlan(settings, log);
  const w = widgetPayload(plan, settings, '2026-12-25', 'ar', 'arabic');
  assert.equal(w.title, 'إجازة · \u202A٨/١٥\u202C');
  assert.equal(w.big, '٧');
});

test('before the service starts the widget counts down to the first day', () => {
  const plan = buildPlan(settings, log);
  const w = widgetPayload(plan, settings, '2026-11-30', 'ar', 'latin');
  assert.equal(w.big, '3');
  assert.equal(w.unit, 'يوم على البداية');
});

test('the countdown counts down to the end of the period he is in', () => {
  const plan = buildPlan(settings, log);
  const c = countdownPayload(plan, settings, '2026-12-25', 'ar', 'latin');
  assert.ok(c);
  // The leave ends on 1 January, so the clock runs to midnight after it.
  const target = new Date(c.targetAt);
  assert.equal(target.getFullYear(), 2027);
  assert.equal(target.getMonth(), 0);
  assert.equal(target.getDate(), 2);
  assert.equal(target.getHours(), 0);
  assert.match(c.title, /^باقي على نهاية الإجازة · 7 يوم$/);
});

test('no countdown once the service is over', () => {
  const plan = buildPlan(settings, log);
  assert.equal(countdownPayload(plan, settings, '2027-10-01', 'ar', 'latin'), null);
});
