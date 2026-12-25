import type { Lang } from './data/types.ts';
import type { ISODate } from './engine/dates.ts';

const AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A run that must read left to right inside a right-to-left line: a number pair, a reference, a fraction. */
export const ltr = (s: string) => `\u202A${s}\u202C`;

/** A surah:ayah reference, kept left to right so its two numbers cannot swap in an Arabic line. */
export const refLabel = (ref: string) => ltr(ref);

export function formatDate(d: ISODate, lang: Lang, withYear = true): string {
  const [y, m, day] = d.split('-').map(Number);
  const month = (lang === 'ar' ? AR : EN)[m - 1];
  const base = `${day} ${month}`;
  return withYear ? `${base} ${y}` : base;
}

const AR_WD = ['\u0627\u0644\u0633\u0628\u062a', '\u0627\u0644\u0623\u062d\u062f', '\u0627\u0644\u0627\u062b\u0646\u064a\u0646', '\u0627\u0644\u062b\u0644\u0627\u062b\u0627\u0621', '\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621', '\u0627\u0644\u062e\u0645\u064a\u0633', '\u0627\u0644\u062c\u0645\u0639\u0629'];
const EN_WD = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export function formatWeekday(d: ISODate, lang: Lang): string {
  const [y, m, day] = d.split('-').map(Number);
  const sat0 = (new Date(y, m - 1, day).getDay() + 1) % 7;
  return (lang === 'ar' ? AR_WD : EN_WD)[sat0];
}

export function formatDateFull(d: ISODate, lang: Lang, withYear = true): string {
  return `${formatWeekday(d, lang)} ${formatDate(d, lang, withYear)}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
