import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { reapplyRecord } from '../data/recordMigration.ts';
import { exportBackup } from '../data/backup.ts';
import { EMPTY_DATA, type AppData, type Lang, type Numerals, type Pass, type Settings } from '../data/types.ts';
import { store } from '../data/storage.ts';
import { applySettings, endRunningAndStartNext, initialLog, renamePeriod, setPeriodNote, setPeriodRange } from '../data/model.ts';
import { adjustPeriod } from '../engine/adjust.ts';
import { addPeriod, adjustAt, resetAt, deleteLast, endPeriodOn, extendPrevious, currentIndex, settle, resolveEndEdit, resolveStartEdit, setPeriodKind, type EditNoteResult, type KindNote } from '../engine/history.ts';
import { previewRebuild, rebuildLog } from '../engine/rebuild.ts';
import type { Period } from '../engine/cycle.ts';
import { buildPlan, type Plan } from '../engine/cycle.ts';
import { nameLog } from '../engine/names.ts';
import { seedNames } from '../data/seedNames.ts';
import { mergeShipped, newPhrase, type Phrase } from '../quotes/pool.ts';

/** Bumped when a line is added to or removed from the shipped list. */
const PHRASES_VERSION = 1;
import { computeStats, type Stats } from '../engine/stats.ts';
import { todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { validateSettings } from '../data/validate.ts';
import { useUpdater } from '../update/useUpdater.ts';
import { planReminders } from '../notify/reminders.ts';
import { syncReminders } from '../notify/schedule.ts';
import { pushCountdown, pushWidget } from '../native/ajaza.ts';
import { countdownPayload, widgetSchedule } from '../native/widget.ts';
import { t } from '../i18n/strings.ts';
import { applyAppearance, colors } from '../theme/colors.ts';
import { applyScale } from '../theme/tokens.ts';
import { DEFAULT_APPEARANCE, withDefaults, type Accent, type Appearance, type Mode, type PaletteName, type Scale, type Shape } from '../theme/appearance.ts';

export type Tab = 'home' | 'log' | 'calendar' | 'stats' | 'widgets' | 'settings';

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
  setCountdown(on: boolean): void;
  /** Remember which settings tab he is on, so it survives a trip home and a cold start. */
  setSettingsTab(tab: 'service' | 'look' | 'phrases' | 'notify' | 'data' | 'updates' | 'about'): void;
  addPhrase(text: string): boolean;
  editPhrase(id: string, text: string): void;
  removePhrase(id: string): void;
  setPhraseMore(id: string, more: boolean): void;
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
  /** Put an accent on top of the current theme, or clear it with null. */
  setAccentOverride(accent: Accent | null): void;
  setScale(scale: Scale): void;
  setShape(shape: Shape): void;
  setPalette(palette: PaletteName): void;
  /** A ring colour of his own, or null to go back to the theme's. */
  setRing(slot: 'service' | 'stay' | 'leave', colour: string | null): void;
  /** Remember that he has seen the update card for this build. */
  dismissUpdate(code: number): void;
  /** Rewrite the chain from the lengths he typed, in one write. False when the log cannot be rebuilt. */
  applyRebuild(lengths: number[], firstKind: 'stay' | 'leave', names: (string | undefined)[]): boolean;
  /** Put back the record as it stood before the correction. */
  restoreRecord(): boolean;
  /** Put the correction back after a restore. */
  applyCorrection(): boolean;
  setCurrentEnd(day: string): EditNoteResult;
  extendPrev(days: number): boolean;
  renamePeriodAt(index: number, name: string): boolean;
  /** A free-text note on one period. */
  setPeriodNoteAt(index: number, note: string): boolean;
  /** His own lines, shown with the built-in verses and sentences. */
  addQuote(text: string): boolean;
  removeQuote(index: number): boolean;
  setPeriodDates(index: number, start: string, end: string): boolean;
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
  /** The folder he picked for the weekly backup (SAF URI), or null. */
  setBackupDir(uri: string | null): void;
  /** Write a backup into that folder right now. */
  backupNow(): Promise<boolean>;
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

  // The page has to turn by itself. A timer set for the next midnight would miss a clock change,
  // a timezone change or a manual date edit, so the date is simply re-read once a minute while the
  // app is in front: every percentage and day number moves on its own, and nothing redraws when
  // the date has not moved. Coming back to the app re-reads it at once rather than waiting.
  useEffect(() => {
    const reread = () => {
      const now = todayISO();
      setToday((prev) => (prev === now ? prev : now));
    };
    const sub = AppState.addEventListener('change', (st) => st === 'active' && reread());
    const id = setInterval(reread, 60 * 1000);
    reread();
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    store.load().then((d) => {
      // His three known periods get their names once, by their start day, so the seed lands on the
      // record already imported on his phone. A name he typed is left alone.
      const seeded = seedNames(d.log, d.lang, d.numerals);
      // His lines from an older build become phrases with stable ids, and any shipped line that
      // is new in this build joins the pool once.
      const carried: Phrase[] = (d.userQuotes ?? []).map((text, i) => ({ id: `user:carried-${i}`, text, origin: 'user' as const }));
      const pool = mergeShipped(d.phrases ?? (carried.length ? carried : undefined), d.phrasesSeeded, PHRASES_VERSION);
      const withPhrases = { ...d, phrases: pool, phrasesSeeded: PHRASES_VERSION };
      const next = seeded.changed ? { ...withPhrases, log: seeded.log } : withPhrases;
      setRaw(next);
      rawRef.current = next;
      if (seeded.changed || next.phrases !== d.phrases || next.phrasesSeeded !== d.phrasesSeeded) void store.save(next);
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

  // The home screen widget and the pinned countdown are drawn natively, so they get
  // the same numbers the app shows, pushed whenever the plan changes.
  useEffect(() => {
    if (!ready || !raw.settings) return;
    const log = settle(raw.settings, raw.log, today);
    const plan = buildPlan(raw.settings, log);
    pushWidget(
      widgetSchedule(plan, raw.settings, today, raw.lang, raw.numerals, {
        page: colors.bg,
        ink: colors.text,
        muted: colors.muted,
        stay: colors.stay,
        leave: colors.leave,
        service: colors.ringService,
      }),
    );
    pushCountdown(raw.countdown && raw.notify ? countdownPayload(plan, raw.settings, today, raw.lang, raw.numerals) : null);
  }, [ready, raw, today]);

  /** One dated backup file into the folder he picked. Returns false instead of throwing. */
  const writeBackup = useCallback(async (dir: string, snapshot: AppData, day: string): Promise<boolean> => {
    try {
      const saf = FS.StorageAccessFramework;
      const uri = await saf.createFileAsync(dir, `ajaza-${day}.json`, 'application/json');
      await FS.writeAsStringAsync(uri, exportBackup(snapshot));
      return true;
    } catch {
      // A folder that was moved or a permission that was withdrawn leaves the date stale on purpose.
      return false;
    }
  }, []);

  const commit = useCallback((next: AppData, undoable = true) => {
    if (undoable) {
      pastRef.current = [...pastRef.current.slice(-9), rawRef.current];
      setCanUndo(true);
      setUndoAt(Date.now());
    }
    // Every period carries its name; naming happens on the way in, never while drawing.
    const named: AppData = { ...next, log: nameLog(next.log, next.lang, next.numerals) };
    rawRef.current = named;
    setRaw(named);
    void store.save(named);
  }, []);

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    setCanUndo(pastRef.current.length > 0);
    if (!prev) return;
    rawRef.current = prev;
    setRaw(prev);
    void store.save(prev);
  }, []);

  // A backup lands in his folder once a week, whenever the app is open past the seventh day.
  useEffect(() => {
    if (!ready || !raw.backupDir || !raw.settings) return;
    const age = raw.backupAt ? diffDays(raw.backupAt, today) : null;
    if (age !== null && age < 7) return;
    void writeBackup(raw.backupDir, rawRef.current, today).then((ok) => {
      if (ok) commit({ ...rawRef.current, backupAt: today }, false);
    });
  }, [ready, raw.backupDir, raw.backupAt, raw.settings, today, commit, writeBackup]);

  // The countdown sits in the shade and is refreshed every time he opens the app.
  useEffect(() => {
    if (!ready || !raw.settings) return;
    const id = 'ajaza-countdown';
    void (async () => {
      try {
        if (!raw.notify) {
          await Notifications.cancelScheduledNotificationAsync(id);
          return;
        }
        const left = diffDays(today, raw.settings!.endDate);
        await Notifications.scheduleNotificationAsync({
          identifier: id,
          content: { title: t(raw.lang, 'appName'), body: `${left} ${t(raw.lang, 'daysUnit')} · ${t(raw.lang, 'cardLeftLbl')}`, sticky: true, autoDismiss: false },
          trigger: null,
        });
      } catch {
        // Without the notification permission Android refuses; Settings -> متقدم reports it.
      }
    })();
  }, [ready, raw.settings, raw.notify, raw.lang, today]);

  // The palette and the text scale are applied before anything renders, so every screen draws
  // with the choice that is saved.
  const appearance: Appearance = withDefaults(raw.appearance);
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
      setCountdown: (countdown) => commit({ ...data, countdown }, false),
      setSettingsTab: (settingsTab) => commit({ ...data, settingsTab }, false),
      addPhrase: (text) => {
        const clean = text.trim();
        if (!clean) return false;
        const phrases = [...(data.phrases ?? []), newPhrase(clean)];
        commit({ ...data, phrases });
        return true;
      },
      editPhrase: (id, text) => {
        const clean = text.trim().slice(0, 200);
        if (!clean) return;
        commit({ ...data, phrases: (data.phrases ?? []).map((p) => (p.id === id ? { ...p, text: clean } : p)) });
      },
      removePhrase: (id) => commit({ ...data, phrases: (data.phrases ?? []).filter((p) => p.id !== id) }),
      setPhraseMore: (id, more) =>
        commit({ ...data, phrases: (data.phrases ?? []).map((p) => (p.id === id ? { ...p, more } : p)) }, false),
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
      themeKey: `${appearance.mode}|${appearance.accent}|${appearance.scale}|${appearance.palette}|${appearance.rings?.service ?? ''}${appearance.rings?.stay ?? ''}${appearance.rings?.leave ?? ''}`,
      setMode: (mode) => commit({ ...data, appearance: { ...appearance, mode } }, false),
      setAccent: (accent) => commit({ ...data, appearance: { ...appearance, accent } }, false),
      setAccentOverride: (accent) => {
        const overrides = { ...(appearance.overrides ?? {}) };
        if (accent) overrides[appearance.palette] = accent;
        else delete overrides[appearance.palette];
        commit({ ...data, appearance: { ...appearance, overrides } }, false);
      },
      setScale: (scale) => commit({ ...data, appearance: { ...appearance, scale } }, false),
      setShape: (shape) => commit({ ...data, appearance: { ...appearance, shape } }, false),
      setPalette: (palette) => commit({ ...data, appearance: { ...appearance, palette } }, false),
      restoreRecord: () => {
        const b = data.recordBackup;
        if (!b || !data.settings) return false;
        // The kept copy stays, so the row can offer the correction again.
        commit({ ...data, settings: { ...data.settings, startDate: b.startDate }, log: b.log.map((p) => ({ ...p })) });
        return true;
      },
      applyCorrection: () => {
        if (!data.recordBackup) return false;
        commit(reapplyRecord(data));
        return true;
      },
      applyRebuild: (lengths, firstKind, names) => {
        const st = data.settings;
        if (!st) return false;
        const preview = previewRebuild(st, data.log, lengths, firstKind);
        if (!preview.ok) return false;
        const next = rebuildLog(preview.rows, data.log).map((p, i) => {
          const name = names[i]?.trim();
          return name ? { ...p, name, nameFixed: true } : p;
        });
        commit({ ...data, log: next });
        return true;
      },
      dismissUpdate: (code) => commit({ ...data, updateSeenV: code }, false),
      setRing: (slot, colour) => {
        const rings = { ...(appearance.rings ?? {}) };
        if (colour) rings[slot] = colour;
        else delete rings[slot];
        commit({ ...data, appearance: { ...appearance, rings } }, false);
      },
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
      setPeriodNoteAt: (index, note) => apply(setPeriodNote(data.log, index, note)),
      addQuote: (text) => {
        const line = text.trim().slice(0, 200);
        if (!line) return false;
        commit({ ...data, userQuotes: [...(data.userQuotes ?? []), line].slice(0, 200) });
        return true;
      },
      removeQuote: (index) => {
        const list = data.userQuotes ?? [];
        if (index < 0 || index >= list.length) return false;
        commit({ ...data, userQuotes: list.filter((_, i) => i !== index) });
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
      setBackupDir: (uri) => commit({ ...data, ...(uri ? { backupDir: uri } : { backupDir: undefined }) }, false),
      backupNow: async () => {
        const dir = data.backupDir;
        if (!dir) return false;
        const day = todayISO();
        const ok = await writeBackup(dir, data, day);
        if (ok) commit({ ...rawRef.current, backupAt: day }, false);
        return ok;
      },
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
