import { type ISODate, addDays, diffDays } from './dates.ts';
import type { Kind } from './cycle.ts';

/**
 * The two travel days of a leave are leave days. The day he goes home is the leave's first day and
 * the day he comes back is its last day, so the count includes both journeys, and the stay resumes
 * the day after he is back. Nothing in the app asks him to add or remove a travel day by hand.
 */
export function leaveLength(start: ISODate, end: ISODate): number {
  return diffDays(start, end) + 1;
}

/** The day a stay resumes after a leave ends on `end`: the day after the journey back. */
export function stayResumesOn(end: ISODate): ISODate {
  return addDays(end, 1);
}

/** A period as the chain reads it: a type and two days, both inclusive. */
export interface ChainPeriod {
  kind: Kind;
  start: ISODate;
  end?: ISODate;
}

export type IssueKind = 'backwards' | 'gap' | 'overlap' | 'travel' | 'same';

/** Something the chain cannot hide: a missing day, a shared day, or a stay that starts too early or late. */
export interface ChainIssue {
  /** Index of the period the issue sits on: the later one of the pair. */
  at: number;
  kind: IssueKind;
  /** How many days are missing (gap) or shared (overlap). */
  days?: number;
  /** The day the chain expects, for a boundary that broke the travel-day rule. */
  expected?: ISODate;
}

/**
 * Every break in the chain, in order. A gap is days nobody accounted for, an overlap is days
 * counted twice, and a travel break is a leave followed by a stay that does not begin the day
 * after the journey back. Breaks are reported, never repaired: he is rebuilding from memory.
 */
export function chainIssues(periods: ChainPeriod[]): ChainIssue[] {
  const out: ChainIssue[] = [];
  periods.forEach((p, i) => {
    if (p.end && diffDays(p.start, p.end) < 0) out.push({ at: i, kind: 'backwards' });
    const prev = periods[i - 1];
    if (!prev || !prev.end) return;
    const expected = addDays(prev.end, 1);
    const off = diffDays(expected, p.start);
    if (prev.kind === 'leave' && p.kind === 'stay') {
      // The travel-day rule: back on the last day of the leave, in service the day after.
      if (off !== 0) out.push({ at: i, kind: 'travel', days: Math.abs(off), expected });
    } else if (off > 0) {
      out.push({ at: i, kind: 'gap', days: off });
    } else if (off < 0) {
      out.push({ at: i, kind: 'overlap', days: -off });
    }
    if (p.kind === prev.kind) out.push({ at: i, kind: 'same' });
  });
  return out;
}

/** The chain's totals, for the preview line above the periods. */
export function chainTotals(periods: ChainPeriod[]): { periods: number; stayDays: number; leaveDays: number; leaves: number } {
  let stayDays = 0;
  let leaveDays = 0;
  let leaves = 0;
  for (const p of periods) {
    if (!p.end) continue;
    const days = diffDays(p.start, p.end) + 1;
    if (p.kind === 'stay') stayDays += days;
    else {
      leaveDays += days;
      leaves += 1;
    }
  }
  return { periods: periods.length, stayDays, leaveDays, leaves };
}
