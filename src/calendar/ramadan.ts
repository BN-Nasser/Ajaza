import { type ISODate, addDays, diffDays } from '../engine/dates.ts';
import { fromHijri, toHijri } from './hijri.ts';

export interface RamadanRange {
  start: ISODate;
  end: ISODate;
}

/** Ramadan for one Hijri year, from the tabular calendar. Real dates can shift a day with the sighting. */
export function ramadanOf(hijriYear: number): RamadanRange {
  const start = fromHijri({ year: hijriYear, month: 9, day: 1 });
  const next = fromHijri({ year: hijriYear, month: 10, day: 1 });
  return { start, end: addDays(next, -1) };
}

export const isRamadanDay = (d: ISODate): boolean => toHijri(d).month === 9;

export interface RamadanState {
  range: RamadanRange;
  /** in: today is inside Ramadan. before: the next Ramadan is still coming. */
  state: 'in' | 'before';
  /** Days left in Ramadan, or days until it starts. */
  days: number;
  /** Day number inside Ramadan, 0 when it has not started. */
  dayNo: number;
  length: number;
}

/** The Ramadan that contains today, or the next one if today is outside it. */
export function ramadanAround(today: ISODate): RamadanState {
  const h = toHijri(today);
  if (h.month === 9) {
    const range = ramadanOf(h.year);
    return { range, state: 'in', days: diffDays(today, range.end) + 1, dayNo: h.day, length: diffDays(range.start, range.end) + 1 };
  }
  const year = h.month > 9 ? h.year + 1 : h.year;
  const range = ramadanOf(year);
  return { range, state: 'before', days: diffDays(today, range.start), dayNo: 0, length: diffDays(range.start, range.end) + 1 };
}
