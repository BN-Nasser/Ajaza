import type { Lang } from '../data/types.ts';
import type { EditNote, KindNote } from '../engine/history.ts';
import { t } from './strings.ts';

/**
 * One short line saying what a date edit did to the rest of the plan:
 * how many later periods moved and by how many days, the neighbour that had to shrink,
 * and the earliest day the edit could be pulled back to.
 * Returns null when the edit changed nothing worth mentioning.
 */
export function editNoteLine(
  note: EditNote,
  lang: Lang,
  num: (v: number) => string,
  day: (d: string) => string,
): string | null {
  const parts: string[] = [];
  const n = note.moved.count;
  if (n > 0 && note.moved.days !== 0) {
    // Arabic puts the number before a plural for 3-10 and before a singular for 11 and up.
    const noun = lang === 'ar' ? t(lang, n >= 2 && n <= 10 ? 'periodsWord' : 'periodWord') : t(lang, n === 1 ? 'periodWord' : 'periodsWord');
    const later = t(lang, 'laterWord');
    const tail = `${t(lang, 'byWord')} ${num(Math.abs(note.moved.days))} ${t(lang, 'daysPlural')}`;
    parts.push(lang === 'ar' ? `${t(lang, 'movedWord')} ${num(n)} ${noun} ${later} ${tail}` : `${t(lang, 'movedWord')} ${num(n)} ${later} ${noun} ${tail}`);
  }
  if (note.shrunk) parts.push(`${t(lang, 'shrunkWord')} ${day(note.shrunk.end)}`);
  if (note.clampedTo) parts.push(`${t(lang, 'clampWord')} ${day(note.clampedTo)}`);
  if (note.deleted) {
    const kindWord = lang === 'en' ? t(lang, note.deleted.kind).toLowerCase() : t(lang, note.deleted.kind);
    parts.push(`${t(lang, 'deletedWord')} ${kindWord} ${day(note.deleted.start)}`);
  }
  return parts.length ? parts.join(' \u00b7 ') : null;
}

/** One line for a type switch: what it is now, what it joined, and what else had to change. */
export function kindNoteLine(note: KindNote, lang: Lang, num: (v: number) => string): string {
  const kindWord = lang === 'en' ? t(lang, note.to).toLowerCase() : t(lang, note.to);
  const parts = [`${t(lang, 'becameLbl')} ${kindWord}`];
  if (note.merged) parts.push(t(lang, 'joinedBefore'));
  if (note.flipped > 0) {
    const noun =
      lang === 'ar'
        ? t(lang, note.flipped >= 2 && note.flipped <= 10 ? 'periodsWord' : 'periodWord')
        : t(lang, note.flipped === 1 ? 'periodWord' : 'periodsWord');
    parts.push(`${num(note.flipped)} ${noun} ${t(lang, 'changedTypeWord')}`);
  }
  return parts.join(' \u00b7 ');
}
