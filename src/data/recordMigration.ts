import { type ISODate, addDays, diffDays } from '../engine/dates.ts';
import type { Kind, Period } from '../engine/cycle.ts';
import type { AppData } from './types.ts';

/**
 * The one-time correction of his service record.
 *
 * The app had merged the first two periods of his service into a single 78-day stay starting
 * 16 July, which shifted every length and every percentage after it. He confirmed the real
 * rotation, period by period, on 20 December: eight periods from 15 July to 3 January, 173 days,
 * no gap. This writes that record once, on the first launch after the update, and never again.
 *
 * It refuses to touch anything that does not look like the record it was written for: a start
 * date other than the two the app ever had, or a period count other than six, is a record he
 * shaped himself, and it is left alone.
 */
export const RECORD_VERSION = 1;

/** The two first days the app has ever shipped with. */
const KNOWN_STARTS: ISODate[] = ['2026-07-12', '2026-07-16'];

const CHAIN: { kind: Kind; length: number; name?: string }[] = [
  { kind: 'stay', length: 65, name: 'فترة مركز التدريب' },
  { kind: 'leave', length: 10, name: 'إجازة مركز التدريب' },
  { kind: 'stay', length: 26, name: 'فترة التأهيل بالقاعدة' },
  { kind: 'leave', length: 10 },
  { kind: 'stay', length: 16 },
  { kind: 'leave', length: 14 },
  { kind: 'stay', length: 17 },
  { kind: 'leave', length: 15 },
];

export const RECORD_START: ISODate = '2026-07-15';

/** The record the correction writes, oldest first. */
export function correctedLog(): Period[] {
  const out: Period[] = [];
  let cursor = RECORD_START;
  for (const c of CHAIN) {
    const end = addDays(cursor, c.length - 1);
    out.push({ kind: c.kind, start: cursor, end, ...(c.name ? { name: c.name, nameFixed: true } : {}) });
    cursor = addDays(end, 1);
  }
  return out;
}

const samePeriods = (a: Period[], b: Period[]) =>
  a.length === b.length && a.every((p, i) => p.kind === b[i].kind && p.start === b[i].start && p.end === b[i].end);

/**
 * The data after the correction, or the very same object when there is nothing to do.
 * Deterministic: running it twice, or after a reinstall that restored the old file, lands on the
 * same record rather than on a longer one.
 */
export function migrateRecord(data: AppData, today: ISODate): AppData {
  if (!data.settings) return data;
  if ((data.recordV ?? 0) >= RECORD_VERSION) return data;
  const fixed = correctedLog();
  const alreadyRight = data.settings.startDate === RECORD_START && samePeriods(data.log, fixed);
  if (alreadyRight) return { ...data, recordV: RECORD_VERSION };
  // Anything that is not the record this was written for is his own work, and stays his.
  if (!KNOWN_STARTS.includes(data.settings.startDate)) return data;
  if (data.log.length !== 6) return data;
  return {
    ...data,
    settings: { ...data.settings, startDate: RECORD_START },
    log: fixed,
    recordV: RECORD_VERSION,
    recordBackup: { startDate: data.settings.startDate, log: data.log.map((p) => ({ ...p })), at: today },
  };
}

/** How many days the corrected chain covers, so a screen can say it without recomputing. */
export const correctedSpan = () => diffDays(RECORD_START, CHAIN.reduce((n, c) => n + c.length, 0) > 0 ? addDays(RECORD_START, CHAIN.reduce((n, c) => n + c.length, 0) - 1) : RECORD_START) + 1;

/** True when what is on screen is the corrected record rather than the old one. */
export function isCorrected(startDate: ISODate, log: Period[]): boolean {
  return startDate === RECORD_START && samePeriods(log, correctedLog());
}

/**
 * Put the correction back, for the row that flips after a restore. Deliberate: he tapped it and
 * confirmed it, so no guards here - but it leaves the kept copy of the old record alone, so the
 * door swings both ways as often as he likes.
 */
export function reapplyRecord(data: AppData): AppData {
  if (!data.settings) return data;
  return {
    ...data,
    settings: { ...data.settings, startDate: RECORD_START },
    log: correctedLog(),
    recordV: RECORD_VERSION,
  };
}
