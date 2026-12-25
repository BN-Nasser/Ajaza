import { type ISODate, addDays, diffDays } from './dates.ts';
import type { Kind, Period, Settings } from './cycle.ts';

export interface RebuildRow {
  kind: Kind;
  start: ISODate;
  end: ISODate;
  length: number;
  /** The stored period whose first day falls inside this one, when there is one. */
  before?: { start: ISODate; end?: ISODate; length: number; name?: string };
}

export type RebuildFail = 'empty' | 'lengths' | 'before-start' | 'overlap' | 'gap' | 'open-middle';

export type RebuildPreview =
  | {
      ok: true;
      rows: RebuildRow[];
      /** Every stored period, with the dates it holds now, so the preview can show both chains. */
      old: { kind: Kind; start: ISODate; end?: ISODate; length: number; name?: string }[];
      /** Stored periods whose first day is not the first day of any period in the new chain. */
      replaced: { kind: Kind; start: ISODate; end?: ISODate; length: number; name?: string }[];
      /** How many periods the chain gains, negative when it loses some. */
      delta: number;
      changed: boolean;
    }
  | { ok: false; reason: RebuildFail; at?: number };

const span = (p: Period, fallback: number) => (p.end ? diffDays(p.start, p.end) + 1 : fallback);

/**
 * Re-derive the whole chain from the lengths he knows, starting on the service's first day.
 *
 * This is a preview, not a write: it works out what the log would become and hands the screen
 * every fact it needs to show him before he agrees. Nothing here touches his data.
 *
 * It refuses rather than guesses. A log holding a period before the service start, or periods
 * that overlap or leave a hole, is a log this action does not understand, and it says so.
 */
export function previewRebuild(s: Settings, log: Period[], lengths: number[], firstKind: Kind): RebuildPreview {
  if (!log.length) return { ok: false, reason: 'empty' };
  if (lengths.length === 0 || lengths.some((n) => !Number.isInteger(n) || n < 1)) return { ok: false, reason: 'lengths' };
  for (let i = 0; i < log.length; i++) {
    const p = log[i];
    if (diffDays(s.startDate, p.start) < 0) return { ok: false, reason: 'before-start', at: i };
    if (i < log.length - 1 && !p.end) return { ok: false, reason: 'open-middle', at: i };
    if (i > 0) {
      const prev = log[i - 1];
      if (!prev.end) return { ok: false, reason: 'open-middle', at: i - 1 };
      const next = addDays(prev.end, 1);
      const step = diffDays(next, p.start);
      if (step < 0) return { ok: false, reason: 'overlap', at: i };
      if (step > 0) return { ok: false, reason: 'gap', at: i };
    }
  }

  const old = log.map((p) => ({ kind: p.kind, start: p.start, end: p.end, length: span(p, 0), name: p.name }));
  const rows: RebuildRow[] = [];
  let cursor: ISODate = s.startDate;
  let kind: Kind = firstKind;
  for (let i = 0; i < lengths.length; i++) {
    const end = addDays(cursor, lengths[i] - 1);
    const heir = old.find((o) => o.start >= cursor && o.start <= end);
    rows.push({ kind, start: cursor, end, length: lengths[i], before: heir });
    cursor = addDays(end, 1);
    kind = kind === 'stay' ? 'leave' : 'stay';
  }

  const starts = new Set(rows.map((r) => r.start));
  const replaced = old.filter((o) => !starts.has(o.start));
  return { ok: true, rows, old, replaced, delta: rows.length - log.length, changed: replaced.length > 0 || rows.length !== log.length || rows.some((r) => !r.before) };
}

/**
 * The log the preview describes. One array, written once, so a single undo puts the old one back.
 * A name follows the day it was written on: it lands on the new period that holds that first day.
 */
export function rebuildLog(rows: RebuildRow[], old: Period[]): Period[] {
  return rows.map((r) => {
    const heir = old.find((p) => p.start >= r.start && p.start <= r.end);
    return {
      kind: r.kind,
      start: r.start,
      end: r.end,
      ...(heir?.name ? { name: heir.name } : {}),
      ...(heir?.nameFixed ? { nameFixed: true } : {}),
      ...(heir?.note ? { note: heir.note } : {}),
    };
  });
}
