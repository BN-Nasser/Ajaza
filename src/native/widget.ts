import { addDays } from '../engine/dates.ts';
import type { ISODate } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { Settings } from '../engine/cycle.ts';
import { homeSummary } from '../home.ts';
import { formatDate, ltr } from '../format.ts';
import { diffDays } from '../engine/dates.ts';
import { num } from '../num.ts';
import { t } from '../i18n/strings.ts';
import type { Lang, Numerals } from '../data/types.ts';

/**
 * What one widget draws on one day. Flat and small: it crosses into Kotlin as JSON, and every
 * design reads the same object - no design gets its own data path.
 */
export interface WidgetPayload {
  /** The period and where he is in it: "إجازة · 6/15". */
  title: string;
  /** Days left in this period, as text in his numerals. */
  big: string;
  unit: string;
  /** The next boundary, as a sentence: "الرجوع 3 يناير". */
  sub: string;
  /** The service, as a sentence: "باقي من الخدمة · 250 يوم". */
  foot: string;
  /** The service as a whole, 0 to 100. */
  pct: number;
  /** The same, written the way the app writes it: numerals and the percent sign. */
  pctText: string;
  periodPctText: string;
  /** The caption under the service figure, in his language. */
  serviceLbl: string;
  /** The period he is in, 0 to 100. */
  periodPct: number;
  leavesLeft: number;
  /** Today's place in the service: day 164 of 414. */
  dayOfService: number;
  serviceDays: number;
  /** The same two numbers in his own numerals, for the tile that says them in words. */
  dayOfServiceText: string;
  serviceDaysText: string;
  /** The next boundary on its own. */
  nextName: string;
  nextDate: string;
  nextIn: number;
  /** The next leave that has not started yet. */
  nextLeaveDate: string;
  nextLeaveIn: number;
  nextLeaveProjected: boolean;
  /** The plan's own first and last day, for the strip's two ends. */
  planStart: string;
  planEnd: string;
  /** Today, split for the date tile. */
  dateDay: string;
  dateMonth: string;
  dateYear: string;
  /** The period he is in, for the designs that name it alone. */
  kind: 'stay' | 'leave' | 'none';
  /** That period's name in his language, for the key: إقامة or إجازة. */
  kindLbl: string;
}

const pctLabel = (v: number, lang: Lang, numerals: Numerals) => `${num(v, numerals)}${lang === 'ar' ? '\u066A' : '%'}`;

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
  const pct = Math.round(h.progress * 100);
  const dayOfService = Math.min(Math.max(diffDays(s.startDate, today) + 1, 0), diffDays(s.startDate, s.endDate) + 1);
  const serviceDays = diffDays(s.startDate, s.endDate) + 1;
  const [dateDay, dateMonth, dateYear] = formatDate(today, lang).split(' ');
  const planStart = formatDate(s.startDate, lang);
  const planEnd = formatDate(s.endDate, lang);
  const nextLeave = plan.periods.find((p) => p.kind === 'leave' && p.start > today) ?? null;
  const nextLeaveIn = nextLeave ? diffDays(today, nextLeave.start) : 0;
  const nextLeaveProjected = nextLeave ? plan.periods.indexOf(nextLeave) >= plan.projectedFrom : false;

  if (h.state.phase === 'before') {
    return {
      title: t(lang, 'appName'),
      big: num(h.state.startsIn, numerals),
      unit: t(lang, 'widgetUntilStart'),
      sub: formatDate(s.startDate, lang, false),
      foot: '',
      pct: 0,
      pctText: pctLabel(0, lang, numerals),
      serviceLbl: t(lang, 'svcProgressLbl'),
      periodPctText: pctLabel(0, lang, numerals),
      periodPct: 0,
      leavesLeft: plan.leavesRemaining,
      dayOfService: 0,
      serviceDays,
      dayOfServiceText: num(0, numerals),
      serviceDaysText: num(serviceDays, numerals),
      nextName: t(lang, 'widgetStartName'),
      nextDate: formatDate(s.startDate, lang, false),
      nextIn: h.state.startsIn,
      nextLeaveDate: nextLeave ? formatDate(nextLeave.start, lang, false) : '',
      nextLeaveIn,
      nextLeaveProjected,
      planStart,
      planEnd,
      dateDay,
      dateMonth: dateMonth ?? '',
      dateYear: dateYear ?? today.slice(0, 4),
      kind: 'none',
      kindLbl: '',
    };
  }
  if (h.state.phase === 'after') {
    return {
      title: t(lang, 'appName'),
      big: num(0, numerals),
      unit: t(lang, 'daysUnit'),
      sub: t(lang, 'widgetDone'),
      foot: '',
      pct: 100,
      pctText: pctLabel(100, lang, numerals),
      serviceLbl: t(lang, 'svcProgressLbl'),
      periodPctText: pctLabel(100, lang, numerals),
      periodPct: 100,
      leavesLeft: 0,
      dayOfService,
      serviceDays,
      dayOfServiceText: num(dayOfService, numerals),
      serviceDaysText: num(serviceDays, numerals),
      nextName: t(lang, 'widgetDone'),
      nextDate: '',
      nextIn: 0,
      nextLeaveDate: '',
      nextLeaveIn: 0,
      nextLeaveProjected: false,
      planStart,
      planEnd,
      dateDay,
      dateMonth: dateMonth ?? '',
      dateYear: dateYear ?? today.slice(0, 4),
      kind: 'none',
      kindLbl: '',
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
    pct,
    pctText: pctLabel(pct, lang, numerals),
    serviceLbl: t(lang, 'svcProgressLbl'),
    periodPct: Math.round(st.periodProgress * 100),
    periodPctText: pctLabel(Math.round(st.periodProgress * 100), lang, numerals),
    leavesLeft: plan.leavesRemaining,
    dayOfService,
    serviceDays,
    dayOfServiceText: num(dayOfService, numerals),
    serviceDaysText: num(serviceDays, numerals),
    nextName: isLeave ? t(lang, 'widgetReturnName') : t(lang, 'widgetLeaveName'),
    nextDate: st.changeOn ? formatDate(st.changeOn, lang, false) : '',
    nextIn: st.changeIn ?? 0,
    nextLeaveDate: nextLeave ? formatDate(nextLeave.start, lang, false) : '',
    nextLeaveIn,
    nextLeaveProjected,
    planStart,
    planEnd,
    dateDay,
    dateMonth,
    dateYear,
    kind: st.kind,
    kindLbl: t(lang, st.kind),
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
export interface WidgetColours {
  /** The page, the ink and the quiet text, so a widget can be drawn in the app's own colours. */
  page: string;
  ink: string;
  muted: string;
  /** The two period colours, and the tone of the whole service. */
  stay: string;
  leave: string;
  service: string;
}

export interface WidgetSchedule {
  v: 3;
  /** The day this schedule was written, for the native side to notice it is old. */
  takenOn: ISODate;
  /** One payload per day, keyed by the day it is for. */
  days: Record<string, WidgetPayload>;
  /** The whole plan as [kind, days] pairs, oldest first: 0 is a stay, 1 is a leave. */
  strip: number[][];
  /** Today's place in the strip, so the strip design can mark it. */
  stripAt: number;
  /** How many days into the plan today is, for the tick that marks it. */
  stripToday: number;
  colours: WidgetColours;
}

export function widgetSchedule(
  plan: Plan,
  s: Settings,
  today: ISODate,
  lang: Lang,
  numerals: Numerals,
  colours: WidgetColours,
  horizon = WIDGET_HORIZON,
): WidgetSchedule {
  const days: Record<string, WidgetPayload> = {};
  for (let i = 0; i < horizon; i++) {
    const day = addDays(today, i);
    days[day] = widgetPayload(plan, s, day, lang, numerals);
  }
  const strip: number[][] = [];
  let stripAt = 0;
  let seen = 0;
  for (const p of plan.periods) {
    const len = Math.max(diffDays(p.start, p.end ?? p.start) + 1, 1);
    strip.push([p.kind === 'leave' ? 1 : 0, len]);
    if (today >= p.start && today <= (p.end ?? p.start)) stripAt = seen;
    seen += len;
  }
  const planStart = plan.periods[0]?.start;
  const stripToday = planStart ? Math.max(diffDays(planStart, today), 0) : 0;
  return { v: 3, takenOn: today, days, strip, stripAt, stripToday, colours };
}
