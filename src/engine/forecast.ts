import { type ISODate, addDays } from './dates.ts';
import { buildPlan, type Period, type Plan, type Settings } from './cycle.ts';

/**
 * What the rest of the plan looks like if the next period runs a few days longer or shorter.
 * The service end date does not move — it is the frame he set — so what changes is where the
 * period after it lands, how many leaves still fit, and the day of the last leave.
 */
export interface Forecast {
  /** Last day of the period being varied. */
  nextEnd: ISODate | null;
  /** First day of the period after it. */
  afterStart: ISODate | null;
  leavesRemaining: number;
  /** First day of the last leave that still fits before the service ends. */
  lastLeaveStart: ISODate | null;
  /** Last day of the whole plan. */
  finalDay: ISODate;
}

function read(plan: Plan, at: number): Forecast {
  const target = plan.periods[at] ?? null;
  const after = plan.periods[at + 1] ?? null;
  const lastLeave = [...plan.periods].reverse().find((p) => p.kind === 'leave') ?? null;
  const last = plan.periods[plan.periods.length - 1] ?? null;
  return {
    nextEnd: target?.end ?? null,
    afterStart: after ? after.start : null,
    leavesRemaining: plan.leavesRemaining,
    lastLeaveStart: lastLeave ? lastLeave.start : null,
    finalDay: last ? last.end ?? last.start : '',
  };
}

/**
 * Vary one period by `extraDays` and read the plan that follows. `index` is the period in the
 * plan (logged or projected); everything before it is kept exactly as it is.
 */
export function forecastNext(s: Settings, log: Period[], index: number, extraDays: number): { base: Forecast; moved: Forecast } {
  const plan = buildPlan(s, log);
  const at = Math.min(Math.max(index, 0), Math.max(plan.periods.length - 1, 0));
  const target = plan.periods[at];
  if (!target) {
    const only = read(plan, at);
    return { base: only, moved: only };
  }

  // Everything before the varied period stays as it is; the varied one gets an explicit end.
  const before = plan.periods.slice(0, at).map((p): Period => ({ kind: p.kind, start: p.start, ...(p.end ? { end: p.end } : {}) }));
  const naturalEnd = target.end ?? addDays(target.start, (target.kind === 'stay' ? s.stayDays : s.leaveDays) - 1);
  const shifted = addDays(naturalEnd, extraDays);
  const varied: Period = { kind: target.kind, start: target.start, end: shifted < target.start ? target.start : shifted };

  const basePlan = buildPlan(s, [...before, { kind: target.kind, start: target.start, end: naturalEnd }]);
  const movedPlan = buildPlan(s, [...before, varied]);
  return { base: read(basePlan, at), moved: read(movedPlan, at) };
}
