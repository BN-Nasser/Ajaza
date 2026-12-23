import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../engine/cycle.ts';
import { planSummary } from './summary.ts';
import { buildIcs, planIcs } from './ics.ts';
import { EMPTY_DATA, type AppData } from '../data/types.ts';

const settings = { startDate: '2026-12-03', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const data: AppData = {
  ...EMPTY_DATA,
  settings,
  log: [
    { kind: 'stay', start: '2026-12-03', end: '2026-12-17' },
    { kind: 'leave', start: '2026-12-18' },
  ],
  passes: [{ start: '2027-01-05', end: '2027-01-06', label: 'إذن' }],
};

test('summary carries the service window, the countdown and the next leaves', () => {
  const plan = buildPlan(settings, data.log);
  const text = planSummary(data, plan, '2026-12-20', 'ar');
  assert.match(text, /بداية الخدمة/);
  assert.match(text, /نهاية الخدمة/);
  assert.match(text, /إجازة/);
  assert.match(text, /الإجازات الجاية/);
  assert.match(text, /18 ديسمبر/);
  const en = planSummary(data, plan, '2026-12-20', 'en');
  assert.match(en, /Service start/);
  assert.match(en, /Upcoming leaves/);
});

test('ics is well formed and its end dates are exclusive', () => {
  const plan = buildPlan(settings, data.log);
  const ics = planIcs(data, plan, 'ar', '2026-12-20');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  const events = ics.split('BEGIN:VEVENT').length - 1;
  assert.equal(events, plan.periods.length + 1);
  assert.match(ics, /DTSTART;VALUE=DATE:20261218/);
  // The first leave runs 18 Dec - 1 Jan, so the event ends on 2 Jan (exclusive).
  assert.match(ics, /DTEND;VALUE=DATE:20270102/);
  assert.ok(ics.includes('\r\n'));
});

test('ics escapes separators in names', () => {
  const one = buildIcs([{ uid: 'a', start: '2027-01-01', end: '2027-01-02', summary: 'إجازة, عيد; خاص' }], '2027-01-01');
  assert.match(one, /SUMMARY:إجازة\\, عيد\\; خاص/);
});
