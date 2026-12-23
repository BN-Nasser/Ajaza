import { type ISODate, addDays, diffDays } from './dates.ts';
import type { Period, Settings } from './cycle.ts';

export type AdjustResult = { ok: true; log: Period[] } | { ok: false; reason: 'range' | 'tooShort' };

/**
 * Add (or remove, with a negative number) days to one logged period.
 * The period's last day moves, and every logged period after it shifts by the same amount,
 * so the whole plan after it re-projects from the new dates.
 * A running period without an end gets its default length first, then the change.
 */
export function adjustPeriod(s: Settings, log: Period[], index: number, delta: number): AdjustResult {
  if (index < 0 || index >= log.length || !Number.isInteger(delta)) return { ok: false, reason: 'range' };
  const target = log[index];
  const def = target.kind === 'stay' ? s.stayDays : s.leaveDays;
  const currentEnd: ISODate = target.end ?? addDays(target.start, def - 1);
  const newEnd = addDays(currentEnd, delta);
  if (diffDays(target.start, newEnd) < 0) return { ok: false, reason: 'tooShort' };
  const next = log.map((p, i): Period => {
    if (i < index) return { ...p };
    if (i === index) return { ...p, end: newEnd };
    return { ...p, start: addDays(p.start, delta), end: p.end ? addDays(p.end, delta) : undefined };
  });
  return { ok: true, log: next.map((p) => (p.end === undefined ? { kind: p.kind, start: p.start } : p)) };
}
