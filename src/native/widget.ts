import { addDays } from '../engine/dates.ts';
import type { ISODate } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { Settings } from '../engine/cycle.ts';
import { homeSummary } from '../home.ts';
import { formatDate, ltr } from '../format.ts';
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
  const sub =
    st.changeOn === null
      ? ''
      : isLeave
        ? `${t(lang, 'widgetBackOn')} ${formatDate(st.changeOn, lang, false)}`
        : `${t(lang, 'widgetLeaveOn')} ${formatDate(st.changeOn, lang, false)}`;
  return {
    title: `${t(lang, isLeave ? 'leave' : 'stay')} · ${ltr(`${num(st.dayNo, numerals)}/${num(st.length, numerals)}`)}`,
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

/** How many days the widget can draw on its own, without the app running again. */
export const WIDGET_HORIZON = 45;

/**
 * What the native side keeps so it can draw the right day on its own.
 *
 * The launcher redraws the widget, not the app, and the widget cannot compute a plan. So the
 * app hands it one finished payload per day for the next six weeks, and the widget only looks
 * up the day it is drawing. That way the number is right on any redraw, whether or not the app
 * has been opened since the schedule was written.
 */
export interface WidgetSchedule {
  v: 2;
  /** The day this schedule was written, for the native side to notice it is old. */
  takenOn: ISODate;
  /** One payload per day, keyed by the day it is for. */
  days: Record<string, WidgetPayload>;
}

export function widgetSchedule(
  plan: Plan,
  s: Settings,
  today: ISODate,
  lang: Lang,
  numerals: Numerals,
  horizon = WIDGET_HORIZON,
): WidgetSchedule {
  const days: Record<string, WidgetPayload> = {};
  for (let i = 0; i < horizon; i++) {
    const day = addDays(today, i);
    days[day] = widgetPayload(plan, s, day, lang, numerals);
  }
  return { v: 2, takenOn: today, days };
}
