import { diffDays } from '../engine/dates.ts';
import type { Pass, Period, Settings } from '../engine/cycle.ts';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const LEAVE_TYPES = ['normal', 'sick', 'casual'];

export function isISODate(v: unknown): v is string {
  if (typeof v !== 'string' || !ISO.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateSettings(s: Settings): string[] {
  const errors: string[] = [];
  if (!isISODate(s.startDate)) errors.push('startDate');
  if (!isISODate(s.endDate)) errors.push('endDate');
  if (errors.length === 0 && diffDays(s.startDate, s.endDate) < 1) errors.push('endBeforeStart');
  for (const k of ['stayDays', 'leaveDays'] as const) {
    if (!Number.isInteger(s[k]) || s[k] < 1 || s[k] > 365) errors.push(k);
  }
  return errors;
}

/** Periods must alternate, follow each other without gaps or overlaps, and only the last may be open. */
export function validateLog(log: Period[]): string[] {
  const errors: string[] = [];
  log.forEach((p, i) => {
    if (p.kind !== 'stay' && p.kind !== 'leave') errors.push(`kind:${i}`);
    if (!isISODate(p.start)) errors.push(`start:${i}`);
    if (p.end !== undefined && !isISODate(p.end)) errors.push(`end:${i}`);
    if (p.end !== undefined && isISODate(p.start) && isISODate(p.end) && diffDays(p.start, p.end) < 0) {
      errors.push(`order:${i}`);
    }
    if (p.leaveType !== undefined && (!LEAVE_TYPES.includes(p.leaveType) || p.kind !== 'leave')) errors.push(`leaveType:${i}`);
    if (i > 0) {
      const prev = log[i - 1];
      if (prev.end === undefined) errors.push(`open:${i - 1}`);
      else if (isISODate(prev.end) && isISODate(p.start) && diffDays(prev.end, p.start) !== 1) errors.push(`gap:${i}`);
      if (prev.kind === p.kind) errors.push(`alternate:${i}`);
    }
  });
  return errors;
}

/** Passes are independent of the rotation: they only need to be real date ranges. */
export function validatePasses(passes: Pass[]): string[] {
  const errors: string[] = [];
  passes.forEach((p, i) => {
    if (!isISODate(p.start)) errors.push(`passStart:${i}`);
    if (!isISODate(p.end)) errors.push(`passEnd:${i}`);
    if (isISODate(p.start) && isISODate(p.end) && diffDays(p.start, p.end) < 0) errors.push(`passOrder:${i}`);
    if (p.label !== undefined && typeof p.label !== 'string') errors.push(`passLabel:${i}`);
  });
  return errors;
}
