import { type ISODate, toDay } from '../engine/dates.ts';
import { VERSES } from './verses.ts';
import { SENTENCES } from './sentences.ts';

export type Quote = { kind: 'verse'; ref: string; text: string } | { kind: 'sentence'; text: string };

/** One quote per day, alternating between a verse and a sentence, stable for the whole day. */
export function quoteForDay(d: ISODate): Quote {
  const n = toDay(d);
  const slot = Math.floor(n / 2);
  if (n % 2 === 0) {
    const v = VERSES[slot % VERSES.length];
    return { kind: 'verse', ref: v.ref, text: v.text };
  }
  return { kind: 'sentence', text: SENTENCES[slot % SENTENCES.length] };
}
