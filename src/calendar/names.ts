import type { HolidayId } from './holidays.ts';
import type { Lang } from '../data/types.ts';

export const HOLIDAY_NAMES: Record<HolidayId, { ar: string; en: string }> = {
  ramadan: { ar: 'رمضان', en: 'Ramadan' },
  eidFitr: { ar: 'عيد الفطر', en: 'Eid al-Fitr' },
  arafat: { ar: 'يوم عرفة', en: 'Arafat Day' },
  eidAdha: { ar: 'عيد الأضحى', en: 'Eid al-Adha' },
  hijriNewYear: { ar: 'رأس السنة الهجرية', en: 'Hijri New Year' },
  mawlid: { ar: 'المولد النبوي', en: 'Mawlid' },
  copticChristmas: { ar: 'عيد الميلاد المجيد', en: 'Coptic Christmas' },
  jan25: { ar: 'عيد الثورة وعيد الشرطة', en: 'Revolution and Police Day' },
  shamElNessim: { ar: 'شم النسيم', en: 'Sham El-Nessim' },
  sinai: { ar: 'عيد تحرير سيناء', en: 'Sinai Liberation Day' },
  labor: { ar: 'عيد العمال', en: 'Labour Day' },
  jun30: { ar: 'ثورة 30 يونيو', en: '30 June Revolution' },
  jul23: { ar: 'ثورة 23 يوليو', en: '23 July Revolution' },
  oct6: { ar: 'عيد القوات المسلحة', en: 'Armed Forces Day' },
};
export const holidayName = (id: HolidayId, lang: Lang) => HOLIDAY_NAMES[id][lang];

export const GREG_MONTHS = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
// Saturday first.
export const WEEKDAYS = {
  ar: ['\u0627\u0644\u0633\u0628\u062a', '\u0627\u0644\u0623\u062d\u062f', '\u0627\u0644\u0627\u062b\u0646\u064a\u0646', '\u0627\u0644\u062b\u0644\u0627\u062b\u0627\u0621', '\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621', '\u0627\u0644\u062e\u0645\u064a\u0633', '\u0627\u0644\u062c\u0645\u0639\u0629'],
  en: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
};
