import { type ISODate } from '../engine/dates.ts';
import type { Period } from '../engine/cycle.ts';
import { nameLog } from '../engine/names.ts';
import type { Lang } from './types.ts';
import type { Numerals } from '../num.ts';

/**
 * The three periods he named himself, matched by the day each one starts so the seed lands on the
 * record he already imported. Everything after them keeps the default إقامة N / إجازة N, and a
 * name he typed is never replaced.
 */
export const SEED_NAMES: { start: ISODate; name: string }[] = [
  { start: '2026-07-12', name: 'مركز التدريب' },
  { start: '2026-09-18', name: 'إجازة مركز التدريب' },
  { start: '2026-09-28', name: 'الترحيل والتأهيل في القاعدة' },
];

/**
 * Put those three names on his record once. A period whose name is already settled (his own, or
 * seeded before) is left exactly as it is, so running this twice changes nothing.
 */
export function seedNames(log: Period[], lang: Lang, numerals: Numerals): { log: Period[]; changed: boolean } {
  const named = nameLog(log, lang, numerals);
  let changed = false;
  const out = named.map((p) => {
    const seed = SEED_NAMES.find((s) => s.start === p.start);
    if (!seed || p.nameFixed || p.name === seed.name) return p;
    changed = true;
    return { ...p, name: seed.name, nameFixed: true };
  });
  return { log: out, changed };
}
