import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestLeaves } from './suggest.ts';
import type { Settings } from './cycle.ts';

const s: Settings = { startDate: '2026-12-01', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 };
const log = [{ kind: 'stay' as const, start: '2026-12-01' }];

test('a target before the plan end asks for exactly the days it saves', () => {
  const r = suggestLeaves(s, log, '2026-12-20', '2027-08-01')!;
  assert.equal(r.currentEnd, '2027-09-01');
  assert.equal(r.needDays, 31);
  assert.equal(r.possible, true);
  const total = r.blocks.reduce((n, b) => n + b.extra, 0);
  assert.equal(total, 31);
  assert.ok(r.blocks.every((b) => b.end >= b.start));
});

test('a target on or after the plan end needs nothing, and a past target is not a question', () => {
  assert.equal(suggestLeaves(s, log, '2026-12-20', '2027-09-01')!.needDays, 0);
  assert.equal(suggestLeaves(s, log, '2026-12-20', '2027-10-01')!.needDays, 0);
  assert.equal(suggestLeaves(s, log, '2026-12-20', '2026-12-19'), null);
});

test('a target that would eat the whole service is reported as impossible', () => {
  const r = suggestLeaves(s, log, '2026-12-20', '2026-12-25')!;
  assert.equal(r.possible, false);
});
