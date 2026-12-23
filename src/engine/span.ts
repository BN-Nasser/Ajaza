import { type ISODate, diffDays } from './dates.ts';

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Move a date by whole months, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m, day] = d.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${pad(nm)}-${pad(Math.min(day, daysIn(ny, nm)))}`;
}

export interface Span {
  months: number;
  days: number;
}

/** Whole calendar months between two dates, plus the leftover days. */
export function monthsDays(from: ISODate, to: ISODate): Span {
  if (diffDays(from, to) <= 0) return { months: 0, days: 0 };
  let months = 0;
  let cur = from;
  while (months < 1200 && diffDays(addMonths(cur, 1), to) >= 0) {
    cur = addMonths(cur, 1);
    months++;
  }
  return { months, days: diffDays(cur, to) };
}
