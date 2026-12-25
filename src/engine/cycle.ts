import { type ISODate, addDays, diffDays } from './dates.ts';

export type Kind = 'stay' | 'leave';

/** What kind of leave a leave period was. Stays never carry one. */
export type LeaveType = 'normal' | 'sick' | 'casual';

export interface Period {
  kind: Kind;
  start: ISODate;
  /** Last day of the period (inclusive). Undefined while it is still running. */
  end?: ISODate;
  /** The period's name. Every period carries one; see engine/names.ts. */
  name?: string;
  /** True when the name is settled: his own, or one we seeded. The default never replaces it. */
  nameFixed?: boolean;
  /** Optional free-text note he wrote for this period. */
  note?: string;
  /** Leave periods only: normal, sick or casual. Missing means normal. */
  leaveType?: LeaveType;
}

/** A short pass (permission / casual absence). It is a fact on the calendar, not part of the rotation. */
export interface Pass {
  start: ISODate;
  end: ISODate;
  label?: string;
}

export interface Settings {
  startDate: ISODate;   // first day of the first stay
  endDate: ISODate;     // service end date
  stayDays: number;     // default 15
  leaveDays: number;    // default 15
  /** Which type the first period of a plan takes. The chain alternates from there. */
  defaultKind?: Kind;
}

export interface Plan {
  periods: Period[];     // logged, then projected
  projectedFrom: number; // index of the first projected period
  leavesTaken: number;
  leavesRemaining: number;
  lastReturn: ISODate | null;
  fits: boolean;
  /** Days between the plan's final day and the end date. Positive means gained. */
  daysGained: number;
}

const len = (p: Period) => diffDays(p.start, p.end!) + 1;

/**
 * Logged periods are facts. After them, the plan alternates default stays and
 * leaves until the next leave would not finish before the end date.
 * The last period before the end date is a stay that runs out on endDate.
 */
export function buildPlan(s: Settings, logged: Period[]): Plan {
  const periods: Period[] = logged.map((p) => ({ ...p }));
  let cursor: ISODate;
  let nextKind: Kind;

  if (periods.length === 0) {
    cursor = s.startDate;
    nextKind = 'stay';
  } else {
    const last = periods[periods.length - 1];
    if (!last.end) {
      // running period: project its default end
      const def = last.kind === 'stay' ? s.stayDays : s.leaveDays;
      last.end = addDays(last.start, def - 1);
      if (diffDays(last.end, s.endDate) < 0) last.end = s.endDate;
      (last as Period & { projected?: boolean }).projected = true;
    }
    cursor = addDays(last.end!, 1);
    nextKind = last.kind === 'stay' ? 'leave' : 'stay';
  }
  const projectedFrom = Math.max(0, logged.filter((p) => p.end).length);

  while (diffDays(cursor, s.endDate) >= 0) {
    const def = nextKind === 'stay' ? s.stayDays : s.leaveDays;
    let end = addDays(cursor, def - 1);
    if (diffDays(end, s.endDate) < 0) end = s.endDate;
    // a leave must be followed by at least one day of service before the end
    if (nextKind === 'leave' && diffDays(end, s.endDate) < 1) {
      periods.push({ kind: 'stay', start: cursor, end: s.endDate });
      cursor = addDays(s.endDate, 1);
      break;
    }
    periods.push({ kind: nextKind, start: cursor, end });
    cursor = addDays(end, 1);
    nextKind = nextKind === 'stay' ? 'leave' : 'stay';
  }

  const leaves = periods.filter((p) => p.kind === 'leave');
  const taken = logged.filter((p) => p.kind === 'leave' && p.end).length;
  const lastLeave = leaves[leaves.length - 1];
  const finalDay = periods.length ? periods[periods.length - 1].end! : s.startDate;
  return {
    periods,
    projectedFrom,
    leavesTaken: taken,
    leavesRemaining: leaves.length - taken,
    lastReturn: lastLeave ? addDays(lastLeave.end!, 1) : null,
    fits: diffDays(finalDay, s.endDate) >= 0,
    daysGained: diffDays(finalDay, s.endDate),
  };
}

export { len as periodLength };
