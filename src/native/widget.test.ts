import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../engine/cycle.ts';
import { countdownPayload, widgetPayload, widgetSchedule, WIDGET_HORIZON } from './widget.ts';
import { diffDays } from '../engine/dates.ts';

const COLOURS = { page: '#08090B', ink: '#F4F1E9', muted: '#8E8879', stay: '#4F8CFF', leave: '#19889f', service: '#F4F1E9' };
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

test('the widget is handed one payload per day, so it can draw without the app', () => {
  const plan = buildPlan(settings, log);
  const sc = widgetSchedule(plan, settings, '2026-12-25', 'ar', 'latin', COLOURS);
  const keys = Object.keys(sc.days);
  assert.equal(sc.v, 3);
  assert.equal(sc.takenOn, '2026-12-25');
  assert.equal(keys.length, WIDGET_HORIZON);
  assert.equal(keys[0], '2026-12-25');
  assert.equal(keys[keys.length - 1], '2027-02-07');
  assert.equal(sc.days['2026-12-25'].big, '7');
});

test('each day in the schedule carries its own number, one less than the day before', () => {
  const plan = buildPlan(settings, log);
  const sc = widgetSchedule(plan, settings, '2026-12-25', 'ar', 'latin', COLOURS);
  assert.equal(sc.days['2026-12-26'].big, '6');
  assert.equal(sc.days['2026-12-31'].big, '1');
  assert.equal(sc.days['2026-12-31'].sub, 'الرجوع 1 يناير');
});

test('the schedule turns the page by itself when a period ends', () => {
  const plan = buildPlan(settings, log);
  const sc = widgetSchedule(plan, settings, '2026-12-30', 'ar', 'latin', COLOURS);
  assert.match(sc.days['2027-01-01'].title, /^إجازة/);
  assert.match(sc.days['2027-01-02'].title, /^إقامة/);
  assert.equal(sc.days['2027-01-02'].sub, 'إجازتك 17 يناير');
});

test('the payload carries the numbers every design reads', () => {
  const plan = buildPlan(settings, log);
  const w = widgetPayload(plan, settings, '2026-12-25', 'ar', 'latin');
  assert.equal(w.pct, 8);
  assert.equal(w.periodPct, 53); // day 8 of 15
  assert.equal(w.kind, 'leave');
  assert.equal(w.serviceLbl, 'تقدم الخدمة');
  assert.equal(w.kindLbl, 'إجازة');
  assert.equal(w.dayOfService, 23); // 3 December to 25 December
  assert.equal(w.dayOfServiceText, '23');
  assert.equal(w.serviceDaysText, '273');
  assert.equal(w.serviceDays, 273);
  assert.equal(w.nextName, 'الرجوع للوحدة');
  assert.equal(w.nextDate, '1 يناير');
  assert.equal(w.nextIn, 7);
  assert.equal(w.nextLeaveDate, '17 يناير'); // the leave after the one he is in
  assert.equal(w.nextLeaveIn, 23);
  assert.equal(w.nextLeaveProjected, true);
  assert.equal(w.dateDay, '25');
  assert.equal(w.dateMonth, 'ديسمبر');
  assert.equal(w.dateYear, '2026');
});

test('the strip is the whole plan, oldest first, with today marked', () => {
  const plan = buildPlan(settings, log);
  const sc = widgetSchedule(plan, settings, '2026-12-25', 'ar', 'latin', COLOURS);
  const total = sc.strip.reduce((n, s) => n + s[1], 0);
  const planDays = plan.periods.reduce((n, p) => n + Math.max(diffDays(p.start, p.end ?? p.start) + 1, 1), 0);
  assert.equal(total, planDays);
  assert.equal(sc.strip[0][0], 0, 'the plan opens on a stay');
  assert.equal(sc.strip[sc.stripAt][0], 1, 'today is inside a leave');
  assert.equal(sc.stripToday, 22); // 3 December to 25 December, counted from the plan's first day
  assert.deepEqual(sc.colours, COLOURS);
});
