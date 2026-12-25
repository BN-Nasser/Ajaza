import { SENTENCES } from './sentences.ts';

/** A line the app can show under the day's number: his own, or one it ships. */
export interface Phrase {
  id: string;
  text: string;
  /** He asked for this one more often than the rest. */
  more?: boolean;
  origin: 'user' | 'builtin';
}

/** The id a shipped line carries for ever, so an edit or a deletion can be remembered against it. */
export const builtinId = (i: number) => `builtin:${i}`;

/**
 * The pool the app ships. His own lines join this list; a shipped line keeps its id across
 * updates, so editing or deleting one is remembered rather than resurrected on the next build.
 */
export function shippedPhrases(): Phrase[] {
  return SENTENCES.map((text, i) => ({ id: builtinId(i), text, origin: 'builtin' as const }));
}

/**
 * The pool as it should be today: what he has, plus any shipped line that is new in this build
 * and was never deleted by him. `seeded` is the version of the shipped list he already has.
 */
export function mergeShipped(stored: Phrase[] | undefined, seeded: number | undefined, shippedVersion: number): Phrase[] {
  const base = stored && stored.length ? stored : [];
  if (!base.length) return shippedPhrases();
  if ((seeded ?? 0) >= shippedVersion) return base;
  const have = new Set(base.map((p) => p.id));
  const added = shippedPhrases().filter((p) => !have.has(p.id));
  return [...base, ...added];
}

/** The pool in the order it is drawn: his own first, then the shipped ones. */
export function orderForList(pool: Phrase[]): Phrase[] {
  return [...pool.filter((p) => p.origin === 'user'), ...pool.filter((p) => p.origin !== 'user')];
}

/**
 * The lines a day can land on, with the ones he asked for more often repeated in the cycle.
 * Deterministic: the same day gives the same line on any phone.
 */
export function weightedPool(pool: Phrase[]): string[] {
  const out: string[] = [];
  for (const p of pool) {
    const text = p.text.trim();
    if (!text) continue;
    out.push(text);
    if (p.more) out.push(text, text);
  }
  return out.length ? out : SENTENCES.slice(0, 1);
}

/** A new line of his own, with an identity that survives every later edit. */
export function newPhrase(text: string): Phrase {
  const id = `user:${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
  return { id, text: text.trim().slice(0, 200), origin: 'user' };
}
