import { type ISODate, toDay } from '../engine/dates.ts';
import { VERSES } from './verses.ts';
import { SENTENCES } from './sentences.ts';
import { shippedPhrases, weightedPool, type Phrase } from './pool.ts';

export type Quote = { kind: 'verse'; ref: string; text: string } | { kind: 'sentence'; text: string };

/**
 * One quote per day, alternating between a verse and a sentence, stable for the whole day.
 * His own lines join the sentence pool, so they turn up without ever displacing a verse.
 */
export function quoteForDay(d: ISODate, phrases?: Phrase[]): Quote {
  const n = toDay(d);
  const slot = Math.floor(n / 2);
  if (n % 2 === 0) {
    const v = VERSES[slot % VERSES.length];
    return { kind: 'verse', ref: v.ref, text: v.text };
  }
  const pool = weightedPool(phrases && phrases.length ? phrases : shippedPhrases());
  return { kind: 'sentence', text: pool[slot % pool.length] };
}
