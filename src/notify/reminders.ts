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
    if (p.kind === 'stay') {
      // He loses track of the day a leave ends and the unit takes him back, so the stay that
      // follows a leave reminds him twice: two days before, and on the morning itself.
      if (i === 0) return;
      const prev = plan.periods[i - 1];
      if (!prev || prev.kind !== 'leave') return;
      // Two days before the return, which is the leave's last day rather than the stay's first.
      // No separate "two days before you go back" here: with the return on the leave's last day,
      // that would land on the same morning as the leave's own two-days-left reminder and say the
      // same thing twice. The leave carries it, with the right date.
      push(`s${i}d`, p.start, t(lang, 'notifyStayStartTitle'), `${t(lang, 'stay')} · ${formatDate(p.start, lang, false)}`);
      return;
    }
    const last = p.end!;
    const back = formatDate(last, lang);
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
