import { type ISODate } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { AppData, Lang } from '../data/types.ts';
import { formatDate, formatDateFull } from '../format.ts';
import { monthsDays } from '../engine/span.ts';
import { homeSummary } from '../home.ts';
import { t } from '../i18n/strings.ts';

/** The plan as a plain message he can drop into WhatsApp. */
export function planSummary(data: AppData, plan: Plan, today: ISODate, lang: Lang): string {
  const s = data.settings;
  if (!s) return '';
  const h = homeSummary(plan, s, today);
  const lines: string[] = [];
  lines.push(`${t(lang, 'appName')} · ${t(lang, 'sharePlanTitle')}`);
  lines.push(`${t(lang, 'serviceStart')}: ${formatDate(s.startDate, lang)}`);
  lines.push(`${t(lang, 'serviceEnd')}: ${formatDate(s.endDate, lang)}`);

  const span = monthsDays(today, s.endDate);
  const spanText =
    span.months > 0
      ? ` (${span.months} ${t(lang, span.months === 1 ? 'monthUnit' : 'monthsUnit')} ${t(lang, 'andWord')} ${span.days} ${t(lang, 'daysUnit')})`
      : '';
  lines.push(`${t(lang, 'svcLeft')}: ${h.daysLeft} ${t(lang, 'daysUnit')}${spanText}`);

  if (h.state.phase === 'in') {
    lines.push(`${t(lang, 'todayIs')} ${t(lang, h.state.kind)} · ${t(lang, 'dayOf')} ${h.state.dayNo} ${t(lang, 'ofN')} ${h.state.length}`);
    if (h.state.changeOn && h.state.changeIn !== null) {
      const head = h.state.kind === 'stay' ? t(lang, 'nextLeaveIn') : t(lang, 'returnIn');
      lines.push(`${head} ${h.state.changeIn} ${t(lang, 'daysUnit')} · ${formatDateFull(h.state.changeOn, lang)}`);
    }
  }

  const upcoming = plan.periods.filter((p) => p.kind === 'leave' && p.end! >= today).slice(0, 3);
  if (upcoming.length) {
    lines.push('');
    lines.push(`${t(lang, 'upcomingLbl')}:`);
    for (const p of upcoming) {
      lines.push(`• ${formatDate(p.start, lang)} ${t(lang, 'toLbl')} ${formatDate(p.end!, lang)}`);
    }
  }
  lines.push('');
  lines.push(`${t(lang, 'leavesLeft')}: ${plan.leavesRemaining}`);
  return lines.join('\n');
}
