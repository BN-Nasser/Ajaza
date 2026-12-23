// Day arithmetic on calendar dates (YYYY-MM-DD), timezone safe via UTC.
export type ISODate = string;

const MS = 86400000;

export function toDay(d: ISODate): number {
  const [y, m, dd] = d.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, dd) / MS);
}

export function fromDay(n: number): ISODate {
  const d = new Date(n * MS);
  return d.toISOString().slice(0, 10);
}

export const addDays = (d: ISODate, n: number): ISODate => fromDay(toDay(d) + n);
export const diffDays = (a: ISODate, b: ISODate): number => toDay(b) - toDay(a);
