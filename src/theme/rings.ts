import { contrast, mix } from './palettes.ts';

/**
 * The two rings have to be told apart at a glance, on every theme. His themes pair a colour with a
 * lighter version of the same colour, so the pair the palette hands us is never far enough apart to
 * carry two different meanings. The gap is measured here rather than eyeballed, and it is a number
 * the test holds every theme to.
 */
export const RING_PAIR_MIN = 2.2;
export const RING_PAGE_MIN = 2.6;

export interface RingTones {
  /** The whole service. */
  service: string;
  /** The period he is in, for each kind. */
  stay: string;
  leave: string;
  /** Which way round it was drawn, so the reason is inspectable rather than guessed. */
  arrangement: 'ink' | 'accent';
}

const clears = (pageColour: string, a: string, b: string) =>
  contrast(a, b) >= RING_PAIR_MIN && contrast(a, pageColour) >= RING_PAGE_MIN;

/** Walks a colour toward another until it clears both gaps, and gives up honestly if it cannot. */
function step(pageColour: string, outer: string, base: string, to: string): string | null {
  for (let t = 0; t <= 0.9; t += 0.05) {
    const c = mix(base, to, t);
    if (clears(pageColour, c, outer)) return c;
  }
  return null;
}

/**
 * The two tones the dial is drawn in.
 *
 * Preferred: the service ring is the page's own ink, so the accent on the dial means exactly one
 * thing - the period he is in - and the period ring keeps the kind's own colour, the same one the
 * dot beside his state name and the strip use.
 *
 * On the near-monochrome themes that cannot hold (the ink and the two accents sit too close on a
 * black page for three colours to stay apart), the accent keeps the big ring and the period ring
 * steps away from it instead, which is the arrangement that measures widest there.
 */
export function ringTones(pageColour: string, ink: string, stay: string, leave: string): RingTones {
  // The page's ink first, nudged toward white and then toward the page, because a theme whose two
  // accents sit either side of mid-grey only leaves room for a ring at one end or the other.
  for (const to of ['#FFFFFF', pageColour]) {
    for (let t = 0; t <= 0.9; t += 0.05) {
      const service = mix(ink, to, t);
      if (clears(pageColour, service, stay) && clears(pageColour, service, leave)) {
        return { service, stay, leave, arrangement: 'ink' };
      }
    }
  }
  for (let t = 0; t <= 0.9; t += 0.05) {
    const service = mix('#FFFFFF', pageColour, t);
    if (clears(pageColour, service, stay) && clears(pageColour, service, leave)) {
      return { service, stay, leave, arrangement: 'ink' };
    }
  }
  const stayTone = step(pageColour, stay, stay, '#FFFFFF') ?? step(pageColour, stay, stay, '#000000') ?? stay;
  const leaveTone = step(pageColour, stay, leave, '#FFFFFF') ?? step(pageColour, stay, leave, '#000000') ?? leave;
  return { service: stay, stay: stayTone, leave: leaveTone, arrangement: 'accent' };
}
