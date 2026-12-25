import { type ISODate, addDays, fromDay, toDay } from '../engine/dates.ts';
import type { LeaveType, Period } from '../engine/cycle.ts';
import { weekdayIndex } from './holidays.ts';

/** Weeks of a month, Saturday first. Cells outside the month are null. */
export function monthGrid(year: number, month: number): (ISODate | null)[][] {
  const p = (n: number) => String(n).padStart(2, '0');
  const first = `${year}-${p(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${p(month + 1)}-01`;
  const count = toDay(next) - toDay(first);
  const cells: (ISODate | null)[] = Array(weekdayIndex(first)).fill(null);
  for (let i = 0; i < count; i++) cells.push(fromDay(toDay(first) + i));
  while (cells.length % 7) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The month `d` months away from `ym`, so the sheet's arrows never drift over a year. */
export function shiftMonth(ym: { y: number; m: number }, d: number): { y: number; m: number } {
  const total = ym.y * 12 + (ym.m - 1) + d;
  return { y: Math.floor(total / 12), m: (total % 12) + 1 };
}

export interface DayState {
  kind: 'stay' | 'leave';
  /** True when the day comes from the projection rather than the log. */
  projected: boolean;
  /** 1-based day number inside its period. */
  dayNo: number;
  leaveType?: LeaveType;
}

export function dayState(periods: Period[], projectedFrom: number, d: ISODate): DayState | null {
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    const end = p.end ?? addDays(p.start, 0);
    if (d >= p.start && d <= end) return { kind: p.kind, projected: i >= projectedFrom, dayNo: toDay(d) - toDay(p.start) + 1, ...(p.kind === 'leave' && p.leaveType ? { leaveType: p.leaveType } : {}) };
  }
  return null;
}
