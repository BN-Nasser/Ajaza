import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { EMPTY_DATA, type AppData, type Lang, type LeaveType, type Numerals, type Pass, type Settings } from '../data/types.ts';
import { store } from '../data/storage.ts';
import { applySettings, endRunningAndStartNext, initialLog, renamePeriod, setPeriodRange } from '../data/model.ts';
import { adjustPeriod } from '../engine/adjust.ts';
import { addPeriod, adjustAt, resetAt, deleteLast, endPeriodOn, extendPrevious, currentIndex, settle, resolveEndEdit, resolveStartEdit, setPeriodKind, type EditNoteResult, type KindNote } from '../engine/history.ts';
import type { Period } from '../engine/cycle.ts';
import { buildPlan, type Plan } from '../engine/cycle.ts';
import { computeStats, type Stats } from '../engine/stats.ts';
import { todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { validateSettings } from '../data/validate.ts';
import { useUpdater } from '../update/useUpdater.ts';
import { planReminders } from '../notify/reminders.ts';
import { syncReminders } from '../notify/schedule.ts';
import { t } from '../i18n/strings.ts';
import { applyAppearance } from '../theme/colors.ts';
import { applyScale } from '../theme/tokens.ts';
import { DEFAULT_APPEARANCE, type Accent, type Appearance, type Mode, type Scale } from '../theme/appearance.ts';

export type Tab = 'home' | 'log' | 'calendar' | 'stats' | 'settings';

/** A projected period the app rolled into a real one today, waiting for the user to confirm it. */
export interface Boundary {
  kind: 'stay' | 'leave';
  start: string;
  dayNo: number;
  length: number;
}

interface Ctx {
  ready: boolean;
  data: AppData;
  plan: Plan | null;
  stats: Stats | null;
  lang: Lang;
  numerals: Numerals;
  tab: Tab;
  setTab(t: Tab): void;
  setLang(l: Lang): void;
  setNumerals(n: Numerals): void;
  setNotify(on: boolean): void;
  setWeekly(on: boolean): void;
  saveSettings(s: Settings): void;
  adjust(index: number, delta: number): boolean;
  endRunning(): void;
  /** Index in the plan of the period that contains today, or -1. */
  current: number;
  adjustCurrent(delta: number): boolean;
  resetCurrent(): boolean;
  /** Put one logged period back to its default length, wherever it sits in the log. */
  resetPeriod(index: number): boolean;
  endToday(): boolean;
  /** Move the first day of the running period. Either it applies (with a note about what moved), or it offers choices. */
  setCurrentStart(day: string, opts?: { confirmDelete?: boolean }): EditNoteResult;
  /** Switch one period between stay and leave; the plan re-flows around it. */
  switchKind(index: number, kind: 'stay' | 'leave'): KindNote | null;
  appearance: Appearance;
  /** Changes when the appearance changes, so style sheets know to rebuild. */
  themeKey: string;
  setMode(mode: Mode): void;
  setAccent(accent: Accent): void;
  setScale(scale: Scale): void;
  setCurrentEnd(day: string): EditNoteResult;
  extendPrev(days: number): boolean;
  renamePeriodAt(index: number, name: string): boolean;
  setPeriodDates(index: number, start: string, end: string): boolean;
  setLeaveType(index: number, type: LeaveType): boolean;
  addPast(p: Period): boolean;
  removeLast(): boolean;
  addPass(p: Pass): boolean;
  removePass(index: number): boolean;
  replaceAll(d: AppData): void;
  /** Non-null when the plan moved on by itself and the user has not confirmed it. */
  boundary: Boundary | null;
  acceptBoundary(): void;
  dismissBoundary(): void;
  undo(): void;
  canUndo: boolean;
  /** Bumps on every change so the undo bar can time itself out per action. */
  undoAt: number;
  /** Record that a backup was just made. */
  touchBackup(): void;
  /** One app-level updater: the download keeps running when you switch screens. */
  updater: ReturnType<typeof useUpdater>;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<AppData>(EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(todayISO());
  const [tab, setTab] = useState<Tab>('home');
  const [dismissed, setDismissed] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [undoAt, setUndoAt] = useState(0);
  const rawRef = useRef(raw);
  rawRef.current = raw;
  const pastRef = useRef<AppData[]>([]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setToday(todayISO()));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    store.load().then((d) => {
      setRaw(d);
      setReady(true);
    });
  }, []);

  const updater = useUpdater(true);

  // Keep the phone's scheduled reminders in step with the plan.
  useEffect(() => {
    if (!ready || !raw.settings) return;
    const log = settle(raw.settings, raw.log, today);
    const plan = buildPlan(raw.settings, log);
    const reminders = planReminders(raw, plan, today, raw.lang);
    void syncReminders(reminders, raw.notify, t(raw.lang, 'notifyChannel'));
  }, [ready, raw, today]);

  const commit = useCallback((next: AppData, undoable = true) => {
    if (undoable) {
      pastRef.current = [...pastRef.current.slice(-9), rawRef.current];
      setCanUndo(true);
      setUndoAt(Date.now());
    }
    rawRef.current = next;
    setRaw(next);
    void store.save(next);
  }, []);

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    setCanUndo(pastRef.current.length > 0);
    if (!prev) return;
    rawRef.current = prev;
    setRaw(prev);
    void store.save(prev);
  }, []);

  // The palette and the text scale are applied before anything renders, so every screen draws
  // with the choice that is saved.
  const appearance: Appearance = raw.appearance ?? DEFAULT_APPEARANCE;
  applyAppearance(appearance);
  applyScale(appearance.scale);

  const value = useMemo<Ctx>(() => {
    const data: AppData = raw.settings ? { ...raw, log: settle(raw.settings, raw.log, today) } : raw;
    const rolled = data.log !== raw.log;
    const plan = data.settings ? buildPlan(data.settings, data.log) : null;
    const current = data.settings ? currentIndex(data.settings, data.log, today) : -1;
    const stats = data.settings ? computeStats(data.settings, data.log, data.passes, today) : null;
    const last = data.log[data.log.length - 1];
    const boundary: Boundary | null =
      rolled && last && last.end && !dismissed
        ? { kind: last.kind, start: last.start, dayNo: Math.max(1, Math.min(diff(last.start, today) + 1, 999)), length: diff(last.start, last.end) + 1 }
        : null;
    const apply = (log: Period[] | null) => {
      if (!log) return false;
      commit({ ...data, log });
      return true;
    };
    return {
      ready,
      data,
      current,
      plan,
      stats,
      lang: data.lang,
      numerals: data.numerals,
      tab,
      setTab,
      setLang: (lang) => commit({ ...data, lang }),
      setNumerals: (numerals) => commit({ ...data, numerals }, false),
      setNotify: (notify) => commit({ ...data, notify }, false),
      setWeekly: (weeklyPing) => commit({ ...data, weeklyPing }, false),
      saveSettings: (s) => commit({ ...data, settings: s, log: applySettings(data.settings, s, data.log) }),
      adjust: (index, delta) => {
        if (!data.settings) return false;
        const r = adjustPeriod(data.settings, data.log, index, delta);
        if (!r.ok) return false;
        commit({ ...data, log: r.log });
        return true;
      },
      endRunning: () => {
        const next = endRunningAndStartNext(data.log, todayISO());
        if (next) commit({ ...data, log: next });
      },
      adjustCurrent: (delta) => !!data.settings && current >= 0 && apply(adjustAt(data.settings, data.log, current, delta)),
      resetCurrent: () => !!data.settings && current >= 0 && apply(resetAt(data.settings, data.log, current)),
      resetPeriod: (index) => !!data.settings && apply(resetAt(data.settings, data.log, index)),
      endToday: () => !!data.settings && current >= 0 && apply(endPeriodOn(data.settings, data.log, current, today)),
      setCurrentEnd: (day) => {
        const st = data.settings;
        if (!st || current < 0) return { ok: false, reason: 'range' };
        const r = resolveEndEdit(st, data.log, current, day);
        if (!r.ok) return r;
        commit({ ...data, log: r.log });
        return { ok: true as const, note: r.note };
      },
      setCurrentStart: (day, opts) => {
        const st = data.settings;
        if (!st || current < 0) return { ok: false, reason: 'range' };
        const r = resolveStartEdit(st, data.log, current, day, opts);
        if (!r.ok) return r;
        if (current === 0) {
          // The first period carries the service start date, so the two move together.
          const delta = diffDays(data.log[0].start, day);
          const nextSettings = data.log[0].kind === 'stay' ? { ...st, startDate: addDays(st.startDate, delta) } : st;
          if (validateSettings(nextSettings).length) return { ok: false, reason: 'range' };
          commit({ ...data, settings: nextSettings, log: r.log });
          return { ok: true as const, note: r.note };
        }
        commit({ ...data, log: r.log });
        return { ok: true as const, note: r.note };
      },
      appearance,
      themeKey: `${appearance.mode}|${appearance.accent}|${appearance.scale}`,
      setMode: (mode) => commit({ ...data, appearance: { ...appearance, mode } }, false),
      setAccent: (accent) => commit({ ...data, appearance: { ...appearance, accent } }, false),
      setScale: (scale) => commit({ ...data, appearance: { ...appearance, scale } }, false),
      switchKind: (index, kind) => {
        if (!data.settings) return null;
        const r = setPeriodKind(data.settings, data.log, index, kind);
        if (!r.ok) return null;
        commit({ ...data, log: r.log });
        return r.note;
      },
      extendPrev: (days) => !!data.settings && current >= 1 && apply(extendPrevious(data.settings, data.log, current, days)),
      addPast: (p) => {
        if (!data.settings) return false;
        const r = addPeriod(data.settings, data.log, p);
        return r.ok && apply(r.log);
      },
      removeLast: () => apply(deleteLast(data.log)),
      renamePeriodAt: (index, name) => apply(renamePeriod(data.log, index, name)),
      setLeaveType: (index, leaveType) => {
        const p = data.log[index];
        if (!p || p.kind !== 'leave') return false;
        const log = data.log.map((q, i) => (i === index ? { ...q, leaveType } : q));
        commit({ ...data, log });
        return true;
      },
      setPeriodDates: (index, start, end) => {
        const st = data.settings;
        if (!st) return false;
        if (index === 0 && validateSettings({ ...st, startDate: start }).length) return false;
        const r = setPeriodRange(st, data.log, index, start, end);
        if (!r) return false;
        commit({ ...data, settings: r.s, log: r.log });
        return true;
      },
      addPass: (p) => {
        const passes = [...data.passes, p].sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0));
        commit({ ...data, passes });
        return true;
      },
      removePass: (index) => {
        if (index < 0 || index >= data.passes.length) return false;
        commit({ ...data, passes: data.passes.filter((_, i) => i !== index) });
        return true;
      },
      replaceAll: (d) => commit(d),
      boundary,
      acceptBoundary: () => commit({ ...data }),
      dismissBoundary: () => setDismissed(true),
      undo,
      canUndo,
      undoAt,
      touchBackup: () => commit({ ...data, backupAt: todayISO() }, false),
      updater,
    };
  }, [raw, today, ready, commit, undo, canUndo, undoAt, updater, tab, dismissed]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

function diff(a: string, b: string): number {
  const day = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number);
    return Math.round(Date.UTC(y, m - 1, dd) / 86400000);
  };
  return day(b) - day(a);
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('AppProvider missing');
  return c;
}

export { initialLog };
