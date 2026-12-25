import { type ISODate, addDays, diffDays } from './dates.ts';
import { buildPlan, type Period, type Settings } from './cycle.ts';

/**
 * What it would take to finish the service on a day he picks.
 *
 * Every extra day of leave is one day less of service at the end, so the answer is a number
 * of days to add and a place to put them: spread evenly over the leaves that are still ahead.
 * Nothing here changes the plan; the screen shows it and he decides.
 */
export interface LeaveSuggestion {
  target: ISODate;
  /** Where the plan ends today. */
  currentEnd: ISODate;
  /** Days that have to move from service to leave. 0 when he already finishes on or before the target. */
  needDays: number;
  /** False when there is not enough service left to give those days up. */
  possible: boolean;
  /** The leaves that would grow, oldest first. */
  blocks: { start: ISODate; end: ISODate; extra: number }[];
}

export function suggestLeaves(s: Settings, log: Period[], today: ISODate, target: ISODate): LeaveSuggestion | null {
  if (target <= today) return null;
  const plan = buildPlan(s, log);
  const last = plan.periods[plan.periods.length - 1];
  const currentEnd = last?.end ?? s.endDate;
  const need = diffDays(target, currentEnd);
  if (need <= 0) return { target, currentEnd, needDays: 0, possible: true, blocks: [] };

  const ahead = plan.periods.filter((p) => p.kind === 'leave' && p.end !== undefined && p.end >= today);
  // Days can only move out of service if there is service left to move, and a plan that ends
  // inside the next week is not a plan worth showing him.
  const possible = need < diffDays(today, currentEnd) && diffDays(today, target) >= 7 && ahead.length > 0;
  if (!ahead.length) return { target, currentEnd, needDays: need, possible: false, blocks: [] };

  const base = Math.floor(need / ahead.length);
  const rest = need % ahead.length;
  const blocks = ahead.map((p, i) => {
    const extra = base + (i < rest ? 1 : 0);
    return { start: p.start, end: addDays(p.end!, extra), extra };
  });
  return { target, currentEnd, needDays: need, possible, blocks };
}
