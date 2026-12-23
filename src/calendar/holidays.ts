import { type ISODate, addDays } from '../engine/dates.ts';
import { toHijri } from './hijri.ts';

export type HolidayId =
  | 'ramadan'
  | 'eidFitr'
  | 'arafat'
  | 'eidAdha'
  | 'hijriNewYear'
  | 'mawlid'
  | 'copticChristmas'
  | 'jan25'
  | 'shamElNessim'
  | 'sinai'
  | 'labor'
  | 'jun30'
  | 'jul23'
  | 'oct6';

export interface DayEvent {
  id: HolidayId;
  /** rule: the date follows a fixed rule. sighting: the real date depends on moon sighting or an official decision and may move by a day or more. */
  basis: 'rule' | 'sighting';
  /** True for days that are public holidays, false for markers such as Ramadan. */
  holiday: boolean;
}

/** Orthodox Easter (Gregorian date), Meeus Julian algorithm. */
export function orthodoxEaster(year: number): ISODate {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  // Julian to Gregorian: +13 days in 1900-2099
  const julian = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return addDays(julian, 13);
}

const FIXED: Record<string, HolidayId> = {
  '01-07': 'copticChristmas',
  '01-25': 'jan25',
  '04-25': 'sinai',
  '05-01': 'labor',
  '06-30': 'jun30',
  '07-23': 'jul23',
  '10-06': 'oct6',
};

export function eventsOn(d: ISODate): DayEvent[] {
  const out: DayEvent[] = [];
  const fixed = FIXED[d.slice(5)];
  if (fixed) out.push({ id: fixed, basis: 'rule', holiday: true });
  if (addDays(orthodoxEaster(Number(d.slice(0, 4))), 1) === d) out.push({ id: 'shamElNessim', basis: 'rule', holiday: true });

  const h = toHijri(d);
  if (h.month === 9) out.push({ id: 'ramadan', basis: 'sighting', holiday: false });
  if (h.month === 10 && h.day <= 3) out.push({ id: 'eidFitr', basis: 'sighting', holiday: true });
  if (h.month === 12 && h.day === 9) out.push({ id: 'arafat', basis: 'sighting', holiday: true });
  if (h.month === 12 && h.day >= 10 && h.day <= 13) out.push({ id: 'eidAdha', basis: 'sighting', holiday: true });
  if (h.month === 1 && h.day === 1) out.push({ id: 'hijriNewYear', basis: 'sighting', holiday: true });
  if (h.month === 3 && h.day === 12) out.push({ id: 'mawlid', basis: 'sighting', holiday: true });
  return out;
}

/** Saturday is the first day of the week, Friday the weekend day. Index 0 = Saturday. */
export function weekdayIndex(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  const js = new Date(Date.UTC(y, m - 1, day)).getUTCDay(); // 0 = Sunday
  return (js + 1) % 7;
}

export const isFriday = (d: ISODate) => weekdayIndex(d) === 6;
