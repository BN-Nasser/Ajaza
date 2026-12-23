import { type ISODate, addDays, diffDays } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { AppData, Lang } from '../data/types.ts';
import { formatDate } from '../format.ts';
import { t } from '../i18n/strings.ts';

export interface Reminder {
  key: string;
  date: ISODate;
  title: string;
  body: string;
}

/**
 * The reminders for the next couple of months: a leave starting, two days before it ends,
 * and its last day. The weekly ping is opt-in and off by default.
 */
export function planReminders(data: AppData, plan: Plan, today: ISODate, lang: Lang, horizon = 75): Reminder[] {
  const s = data.settings;
  if (!s) return [];
  const out: Reminder[] = [];
  const until = addDays(today, horizon);
  const push = (key: string, date: ISODate, title: string, body: string) => {
    if (date < today || date > until) return;
    out.push({ key, date, title, body });
  };

  plan.periods.forEach((p, i) => {
    if (p.kind !== 'leave') return;
    const last = p.end!;
    const back = formatDate(addDays(last, 1), lang);
    push(`l${i}s`, p.start, t(lang, 'notifyLeaveStartTitle'), `${t(lang, 'leave')} · ${formatDate(p.start, lang, false)} ${t(lang, 'toLbl')} ${formatDate(last, lang, false)}`);
    push(`l${i}e2`, addDays(last, -2), t(lang, 'notifyLeaveEnd2Title'), `${t(lang, 'notifyReturnOn')} ${back}`);
    push(`l${i}e`, last, t(lang, 'notifyLeaveEndTitle'), `${t(lang, 'notifyReturnOn')} ${back}`);
  });

  if (data.weeklyPing) {
    for (let d = today; d <= until; d = addDays(d, 7)) {
      const left = diffDays(d, s.endDate);
      if (left < 0) break;
      out.push({ key: `w${d}`, date: d, title: `${t(lang, 'notifyWeeklyTitle')} ${left} ${t(lang, 'daysUnit')}`, body: t(lang, 'appName') });
    }
  }
  return out.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}
