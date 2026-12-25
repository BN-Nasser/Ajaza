import { type ISODate, diffDays } from './engine/dates.ts';
import type { Plan, Settings } from './engine/cycle.ts';

export type HomeState =
  | { phase: 'before'; startsIn: number }
  | { phase: 'after' }
  | {
      phase: 'in';
      kind: 'stay' | 'leave';
      dayNo: number;
      length: number;
      /** 0..1 share of this period already behind you. */
      periodProgress: number;
      /** Whole days still ahead in this period, today not counted. */
      periodDaysLeft: number;
      /** Days until the other kind starts (next leave from a stay, return from a leave). Null when nothing follows. */
      changeIn: number | null;
      changeOn: ISODate | null;
      projected: boolean;
    };

export interface HomeSummary {
  daysLeft: number;
  /** 0..1 share of the service already served. */
  progress: number;
  state: HomeState;
}

export function homeSummary(plan: Plan, s: Settings, today: ISODate): HomeSummary {
  const total = diffDays(s.startDate, s.endDate) + 1;
  const served = Math.min(Math.max(diffDays(s.startDate, today) + 1, 0), total);
  const daysLeft = Math.max(diffDays(today, s.endDate), 0);
  const progress = total > 0 ? served / total : 0;
  if (diffDays(today, s.startDate) > 0) return { daysLeft, progress: 0, state: { phase: 'before', startsIn: diffDays(today, s.startDate) } };
  if (diffDays(s.endDate, today) > 0) return { daysLeft: 0, progress: 1, state: { phase: 'after' } };
  const i = plan.periods.findIndex((p) => today >= p.start && today <= p.end!);
  if (i < 0) return { daysLeft, progress, state: { phase: 'after' } };
  const p = plan.periods[i];
  const next = plan.periods[i + 1];
  const dayNo = diffDays(p.start, today) + 1;
  const length = diffDays(p.start, p.end!) + 1;
  // Going back to the unit happens on the leave's own last day, not the morning after it. From a
  // stay, what he is counting to is the leave starting, which is the next period's first day.
  const changeOn = p.kind === 'leave' ? p.end! : next ? next.start : null;
  const changeIn = changeOn ? diffDays(today, changeOn) : null;
  return {
    daysLeft,
    progress,
    state: {
      phase: 'in',
      kind: p.kind,
      dayNo,
      length,
      periodProgress: length > 0 ? dayNo / length : 0,
      periodDaysLeft: Math.max(length - dayNo, 0),
      changeIn,
      changeOn,
      projected: i >= plan.projectedFrom,
    },
  };
}
