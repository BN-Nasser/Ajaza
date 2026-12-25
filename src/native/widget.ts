import type { ISODate } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { Settings } from '../engine/cycle.ts';
import { homeSummary } from '../home.ts';
import { formatDate } from '../format.ts';
import { num } from '../num.ts';
import { t } from '../i18n/strings.ts';
import type { Lang, Numerals } from '../data/types.ts';

/** What the home screen widget draws. Kept flat and small: it crosses into Kotlin as JSON. */
export interface WidgetPayload {
  title: string;
  big: string;
  unit: string;
  sub: string;
  foot: string;
}

export interface CountdownPayload {
  title: string;
  body: string;
  /** Epoch ms the system counts down to. */
  targetAt: number;
}

/**
 * The widget shows the period he is in right now: how many days are left in it,
 * and what comes after it. Everything is computed here so the widget and the app
 * can never disagree.
 */
export function widgetPayload(plan: Plan, s: Settings, today: ISODate, lang: Lang, numerals: Numerals): WidgetPayload {
  const h = homeSummary(plan, s, today);
  const serviceLeft = `${t(lang, 'cardLeftLbl')} · ${num(h.daysLeft, numerals)} ${t(lang, 'daysUnit')}`;
  if (h.state.phase === 'before') {
    return {
      title: t(lang, 'appName'),
      big: num(h.state.startsIn, numerals),
      unit: t(lang, 'widgetUntilStart'),
      sub: formatDate(s.startDate, lang, false),
      foot: '',
    };
  }
  if (h.state.phase === 'after') {
    return {
      title: t(lang, 'appName'),
      big: num(0, numerals),
      unit: t(lang, 'daysUnit'),
      sub: t(lang, 'widgetDone'),
      foot: '',
    };
  }
  const st = h.state;
  const isLeave = st.kind === 'leave';
  const next = plan.periods.find((p) => p.start === st.changeOn);
  const sub =
    st.changeOn === null
      ? ''
      : next?.kind === 'leave'
        ? `${t(lang, 'widgetLeaveOn')} ${formatDate(st.changeOn, lang, false)}`
        : `${t(lang, 'widgetBackOn')} ${formatDate(st.changeOn, lang, false)}`;
  return {
    title: `${t(lang, isLeave ? 'leave' : 'stay')} · ${num(st.dayNo, numerals)}/${num(st.length, numerals)}`,
    big: num(st.periodDaysLeft, numerals),
    unit: t(lang, 'daysLeftUnit'),
    sub,
    foot: serviceLeft,
  };
}

/**
 * The live countdown: an ongoing notification that counts down to the moment the
 * current period ends, so the remaining time is on screen without opening the app.
 */
export function countdownPayload(plan: Plan, s: Settings, today: ISODate, lang: Lang, numerals: Numerals): CountdownPayload | null {
  const h = homeSummary(plan, s, today);
  if (h.state.phase !== 'in') return null;
  const st = h.state;
  const current = plan.periods.find((p) => today >= p.start && today <= p.end!);
  if (!current || !current.end) return null;
  const end = current.end;
  const [y, m, d] = end.split('-').map(Number);
  // Midnight after the last day: the countdown then reads the time left in this period.
  const target = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
  if (target.getTime() <= Date.now()) return null;
  const isLeave = st.kind === 'leave';
  return {
    title: `${t(lang, isLeave ? 'countdownLeave' : 'countdownStay')} · ${num(st.periodDaysLeft, numerals)} ${t(lang, 'daysUnit')}`,
    body: st.changeOn === null
      ? formatDate(end, lang, false)
      : `${t(lang, isLeave ? 'countdownBack' : 'countdownLeaveStart')} ${formatDate(st.changeOn, lang, false)}`,
    targetAt: target.getTime(),
  };
}
