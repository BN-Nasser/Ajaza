import type { Kind, Period } from './cycle.ts';
import type { Lang } from '../data/types.ts';
import { t } from '../i18n/strings.ts';
import { num, type Numerals } from '../num.ts';

/**
 * Every period carries its own name from the moment it exists, so no screen has to invent one
 * while drawing: إقامة ١، إجازة ١، إقامة ٢ … A name he typed himself is his and is never replaced.
 */
export function defaultName(kind: Kind, ordinal: number, lang: Lang, numerals: Numerals): string {
  return `${t(lang, kind)} ${num(ordinal, numerals)}`;
}

/**
 * Put the default name on every period that does not carry his own, counting each kind from the
 * start of the log. Runs on every write to the log, so a period that changes kind, an imported
 * history, a merge after a delete and a change of numerals all end up named correctly.
 */
export function nameLog(log: Period[], lang: Lang, numerals: Numerals): Period[] {
  const seen: Record<Kind, number> = { stay: 0, leave: 0 };
  return log.map((p) => {
    seen[p.kind] += 1;
    const name = defaultName(p.kind, seen[p.kind], lang, numerals);
    if (p.nameFixed && p.name) return { ...p };
    return { ...p, name };
  });
}
