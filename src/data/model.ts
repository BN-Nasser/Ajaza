import { type ISODate, addDays, diffDays } from '../engine/dates.ts';
import type { Period, Settings } from '../engine/cycle.ts';
import { endPeriodOn } from '../engine/history.ts';

/** The log of a fresh install: the first stay started on the service start date and is still running. */
export function initialLog(s: Settings): Period[] {
  return [{ kind: s.defaultKind ?? 'stay', start: s.startDate }];
}

/**
 * Close the running period on `lastDay` and start the other kind on the next day.
 * Returns null when there is no running period or the day is before its start.
 */
export function endRunningAndStartNext(log: Period[], lastDay: ISODate): Period[] | null {
  const last = log[log.length - 1];
  if (!last || last.end !== undefined) return null;
  if (diffDays(last.start, lastDay) < 0) return null;
  const closed: Period = { ...last, end: lastDay };
  return [...log.slice(0, -1), closed, { kind: last.kind === 'stay' ? 'leave' : 'stay', start: addDays(lastDay, 1) }];
}

/** Change the service dates without losing the log: keep the log, move only the first start if it changed. */
export function applySettings(prev: Settings | null, next: Settings, log: Period[]): Period[] {
  if (log.length === 0) return initialLog(next);
  if (prev && prev.startDate !== next.startDate && log[0].kind === 'stay') {
    const delta = diffDays(prev.startDate, next.startDate);
    return log.map((p) => ({
      ...p,
      start: addDays(p.start, delta),
      ...(p.end ? { end: addDays(p.end, delta) } : {}),
    }));
  }
  return log;
}

/** Attach a free-text note to one period (empty clears it). */
export function setPeriodNote(log: Period[], index: number, note: string): Period[] | null {
  if (index < 0 || index >= log.length) return null;
  const trimmed = note.trim().slice(0, 300);
  return log.map((q, i) => {
    if (i !== index) return { ...q };
    const next: Period = { ...q };
    if (trimmed) next.note = trimmed;
    else delete next.note;
    return next;
  });
}

/** Give a logged period a custom name (empty clears it). */
export function renamePeriod(log: Period[], index: number, name: string): Period[] | null {
  if (index < 0 || index >= log.length) return null;
  const trimmed = name.trim();
  return log.map((q, i) => {
    if (i !== index) return { ...q };
    const next: Period = { ...q };
    if (trimmed) {
      next.name = trimmed;
      next.nameFixed = true;
    } else {
      delete next.name;
      delete next.nameFixed;
    }
    return next;
  });
}

/**
 * Edit any logged period's dates. The start moves by lengthening/shortening the previous period
 * (or the service start date for the first one); the end moves with the usual cascade,
 * so every card after it re-projects.
 */
export function setPeriodRange(s: Settings, log: Period[], index: number, start: ISODate, end: ISODate): { s: Settings; log: Period[] } | null {
  const p = log[index];
  if (!p) return null;
  // A period always keeps at least one day and never runs backwards: the day is pulled back
  // to the earliest one it can still have instead of the whole edit being refused.
  const start2 = index > 0 && diffDays(log[index - 1].start, start) <= 0 ? addDays(log[index - 1].start, 1) : start;
  const end2 = diffDays(start2, end) < 0 ? start2 : end;
  start = start2;
  end = end2;
  let curS = s;
  let curLog = log;
  if (p.start !== start) {
    if (index === 0) {
      const ns: Settings = { ...curS, startDate: start };
      curLog = applySettings(curS, ns, curLog);
      curS = ns;
    } else {
      const r = endPeriodOn(curS, curLog, index - 1, addDays(start, -1));
      if (!r) return null;
      curLog = r;
    }
  }
  if (curLog[index].end !== end) {
    const r = endPeriodOn(curS, curLog, index, end);
    if (!r) return null;
    curLog = r;
  }
  return { s: curS, log: curLog };
}
