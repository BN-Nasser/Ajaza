import { type ISODate, addDays, diffDays } from './dates.ts';
import { buildPlan, periodLength, type LeaveType, type Pass, type Period, type Settings } from './cycle.ts';

export interface Stats {
  /** Days of service completed so far, inclusive of today. */
  served: number;
  total: number;
  left: number;
  /** Closed stay and leave periods in the log. */
  stays: number;
  leaves: number;
  /** Days spent on leave, closed periods plus a running leave up to today. */
  leaveDays: number;
  longestStay: number;
  longestLeave: number;
  /** Mean leave length, rounded. */
  avgLeave: number;
  passDays: number;
  /** Leave days per kind. */
  byType: Record<LeaveType, number>;
  /** Leave days inside the current calendar year. */
  yearUsed: number;
  year: number;
  halfService: ISODate;
  last100: ISODate;
  lastLeaveStart: ISODate | null;
  /** Leave and stay days inside each calendar month of the plan, oldest first. */
  byMonth: { ym: string; leave: number; stay: number }[];
}

const within = (a: ISODate, b: ISODate, from: ISODate, to: ISODate) => {
  const s = a > from ? a : from;
  const e = b < to ? b : to;
  return diffDays(s, e) >= 0 ? diffDays(s, e) + 1 : 0;
};

/** Everything the stats screen shows, derived from the log so it never drifts from the plan. */
export function computeStats(s: Settings, log: Period[], passes: Pass[], today: ISODate): Stats {
  const total = diffDays(s.startDate, s.endDate) + 1;
  const served = Math.min(Math.max(diffDays(s.startDate, today) + 1, 0), total);
  const closed = log.filter((p) => p.end !== undefined);
  const closedStays = closed.filter((p) => p.kind === 'stay');
  const closedLeaves = closed.filter((p) => p.kind === 'leave');
  const running = log.length > 0 && log[log.length - 1].end === undefined ? log[log.length - 1] : null;

  let leaveDays = closedLeaves.reduce((n, p) => n + periodLength(p), 0);
  if (running && running.kind === 'leave') {
    const upTo = today < running.start ? 0 : Math.min(diffDays(running.start, today) + 1, s.leaveDays);
    leaveDays += Math.max(upTo, 0);
  }

  const byType: Record<LeaveType, number> = { normal: 0, sick: 0, casual: 0 };
  for (const p of closedLeaves) byType[p.leaveType ?? 'normal'] += periodLength(p);

  const year = Number(today.slice(0, 4));
  const yearFrom = `${year}-01-01`;
  const yearTo = `${year}-12-31`;
  let yearUsed = 0;
  for (const p of log) {
    if (p.kind !== 'leave') continue;
    const end = p.end ?? (today < p.start ? p.start : today);
    yearUsed += within(p.start, end, yearFrom, yearTo);
  }

  const plan = buildPlan(s, log);
  const planned = plan.periods.filter((p) => p.kind === 'leave');
  const lastLeaveStart = planned.length ? planned[planned.length - 1].start : null;

  const months = new Map<string, { ym: string; leave: number; stay: number }>();
  for (const p of plan.periods) {
    if (!p.end) continue;
    for (let d = p.start; d <= p.end; d = addDays(d, 1)) {
      const ym = d.slice(0, 7);
      const m = months.get(ym) ?? { ym, leave: 0, stay: 0 };
      if (p.kind === 'leave') m.leave += 1;
      else m.stay += 1;
      months.set(ym, m);
    }
  }
  const byMonth = [...months.values()].sort((a, b) => (a.ym < b.ym ? -1 : 1));

  return {
    served,
    total,
    left: Math.max(diffDays(today, s.endDate), 0),
    stays: closedStays.length,
    leaves: closedLeaves.length,
    leaveDays,
    longestStay: closedStays.reduce((n, p) => Math.max(n, periodLength(p)), 0),
    longestLeave: closedLeaves.reduce((n, p) => Math.max(n, periodLength(p)), 0),
    avgLeave: closedLeaves.length ? Math.round(leaveDays / closedLeaves.length) : 0,
    passDays: passes.reduce((n, p) => n + (diffDays(p.start, p.end) + 1), 0),
    byType,
    yearUsed,
    year,
    halfService: addDays(s.startDate, Math.floor((total - 1) / 2)),
    last100: addDays(s.endDate, -99),
    lastLeaveStart,
    byMonth,
  };
}
