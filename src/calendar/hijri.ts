import { type ISODate, toDay, fromDay } from '../engine/dates.ts';

/**
 * Tabular Islamic calendar (civil epoch). It is rule-based: the real start of a month depends on
 * moon sighting and can differ by a day, so anything built on it is marked as approximate.
 */
export interface HijriDate {
  year: number;
  month: number; // 1..12
  day: number;
}

// Days since 1970-01-01 of 1 Muharram 1 AH (civil epoch, Friday 16 July 622 Julian).
const EPOCH = -492148;
const CYCLE_DAYS = 10631; // 30 years

const isLeap = (y: number) => (14 + 11 * y) % 30 < 11;
const monthLength = (y: number, m: number) => (m % 2 === 1 ? 30 : m === 12 && isLeap(y) ? 30 : 29);

function yearStart(y: number): number {
  // days from epoch to 1 Muharram of year y
  const full = y - 1;
  return full * 354 + Math.floor((14 + 11 * full) / 30);
}

export function toHijri(d: ISODate): HijriDate {
  const n = toDay(d) - EPOCH;
  let year = Math.floor((30 * n + 10646) / CYCLE_DAYS);
  while (yearStart(year + 1) <= n) year++;
  while (yearStart(year) > n) year--;
  let rem = n - yearStart(year);
  let month = 1;
  while (month < 12 && rem >= monthLength(year, month)) {
    rem -= monthLength(year, month);
    month++;
  }
  return { year, month, day: rem + 1 };
}

export function fromHijri(h: HijriDate): ISODate {
  let n = yearStart(h.year);
  for (let m = 1; m < h.month; m++) n += monthLength(h.year, m);
  return fromDay(n + h.day - 1 + EPOCH);
}

export const HIJRI_MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
export const HIJRI_MONTHS_EN = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qadah", 'Dhu al-Hijjah'];
