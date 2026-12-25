import { type AppData, EMPTY_DATA } from './types.ts';
import type { Period } from '../engine/cycle.ts';
import { isISODate, validateLog, validatePasses, validateSettings } from './validate.ts';
import type { Pass } from '../engine/cycle.ts';
import type { ISODate } from '../engine/dates.ts';

export function exportBackup(data: AppData): string {
  return JSON.stringify({ app: 'ajaza', ...data }, null, 2);
}

/**
 * A period as the app now knows it. Older files carry fields the app has since dropped - the
 * leave type among them - and they are simply not carried over, so nothing stale can come back
 * through a restore or a stored state.
 */
function cleanPeriod(p: Period): Period {
  const out: Period = { kind: p.kind, start: p.start };
  if (p.end !== undefined) out.end = p.end;
  if (typeof p.name === 'string') out.name = p.name;
  if (p.nameFixed === true) out.nameFixed = true;
  if (typeof p.note === 'string' && p.note.length) out.note = p.note;
  return out;
}

export type ParseResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['json'] };
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, errors: ['shape'] };
  const r = raw as Record<string, unknown>;
  if (r.app !== 'ajaza') return { ok: false, errors: ['app'] };
  if (r.version !== 1) return { ok: false, errors: ['version'] };
  const lang = r.lang === 'en' ? 'en' : 'ar';
  const settings = (r.settings ?? null) as AppData['settings'];
  const log = Array.isArray(r.log) ? (r.log as AppData['log']).map(cleanPeriod) : [];
  const passes = Array.isArray(r.passes) ? (r.passes as Pass[]) : [];
  const errors = [...(settings ? validateSettings(settings) : []), ...validateLog(log), ...validatePasses(passes)];
  if (errors.length) return { ok: false, errors };
  // Files written before these fields existed simply get the defaults.
  const numerals = r.numerals === 'arabic' ? 'arabic' : 'latin';
  const notify = r.notify === false ? false : true;
  const weeklyPing = r.weeklyPing === true;
  // Files written before the countdown existed get it on, which is what he asked for.
  const countdown = r.countdown === false ? false : true;
  const backupAt = typeof r.backupAt === 'string' && isISODate(r.backupAt) ? r.backupAt : undefined;
  const appearance = (r.appearance && typeof r.appearance === 'object' ? r.appearance : EMPTY_DATA.appearance) as AppData['appearance'];
  const appearanceV = Number.isInteger(r.appearanceV) ? (r.appearanceV as number) : undefined;
  const userQuotes = Array.isArray(r.userQuotes)
    ? (r.userQuotes as unknown[])
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .map((q) => q.trim().slice(0, 200))
        .slice(0, 200)
    : [];
  const data: AppData = { ...EMPTY_DATA, lang, settings, log, passes, numerals, notify, weeklyPing, countdown, appearance };
  if (userQuotes.length) data.userQuotes = userQuotes;
  if (typeof r.backupDir === 'string' && r.backupDir.startsWith('content://')) data.backupDir = r.backupDir;
  if (backupAt) data.backupAt = backupAt;
  if (appearanceV !== undefined) data.appearanceV = appearanceV;
  if (Number.isInteger(r.recordV)) data.recordV = r.recordV as number;
  if (Number.isInteger(r.updateSeenV)) data.updateSeenV = r.updateSeenV as number;
  const rb = r.recordBackup as Record<string, unknown> | undefined;
  if (rb && typeof rb === 'object' && typeof rb.startDate === 'string' && isISODate(rb.startDate) && Array.isArray(rb.log)) {
    const oldLog = validateLog(rb.log as Period[]).length ? null : (rb.log as Period[]);
    if (oldLog) {
      data.recordBackup = { startDate: rb.startDate as ISODate, log: oldLog.map((p) => ({ ...p })), at: isISODate(rb.at) ? (rb.at as ISODate) : (data.log[data.log.length - 1]?.start ?? (rb.startDate as ISODate)) };
    }
  }
  if (Array.isArray(r.phrases)) {
    const phrases = (r.phrases as unknown[])
      .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
      .map((p) => ({
        id: typeof p.id === 'string' ? p.id : '',
        text: typeof p.text === 'string' ? p.text.trim().slice(0, 200) : '',
        more: p.more === true,
        origin: p.origin === 'builtin' ? ('builtin' as const) : ('user' as const),
      }))
      .filter((p) => p.id && p.text);
    if (phrases.length) data.phrases = phrases;
  }
  if (Number.isInteger(r.phrasesSeeded)) data.phrasesSeeded = r.phrasesSeeded as number;
  const tab = r.settingsTab;
  if (tab === 'service' || tab === 'look' || tab === 'phrases' || tab === 'notify' || tab === 'data' || tab === 'updates' || tab === 'about') {
    data.settingsTab = tab;
  }
  return { ok: true, data };
}
