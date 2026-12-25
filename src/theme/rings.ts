import { contrast, mix } from './palettes.ts';
import { deltaE, RING_COLOURS } from './ringPalette.ts';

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
  // No neutral clears both period colours here: the page is too dark for a grey and the ink is
  // too close to the lighter period colour. Rather than hand back the stay colour as the service
  // tone - which draws two arcs the same colour and puts two identical squares in the key - take
  // the ring colour that stands clearest of the two.
  let best: { c: string; gap: number } | null = null;
  for (const c of RING_COLOURS) {
    if (contrast(c, pageColour) < RING_PAGE_MIN) continue;
    const gap = Math.min(contrast(c, stay), contrast(c, leave));
    if (gap < RING_PAIR_MIN) continue;
    if (!best || gap > best.gap) best = { c, gap };
  }
  if (best) return { service: best.c, stay, leave, arrangement: 'accent' };
  const stayTone = step(pageColour, stay, stay, '#FFFFFF') ?? step(pageColour, stay, stay, '#000000') ?? stay;
  const leaveTone = step(pageColour, stay, leave, '#FFFFFF') ?? step(pageColour, stay, leave, '#000000') ?? leave;
  return { service: stay, stay: stayTone, leave: leaveTone, arrangement: 'accent' };
}

/**
 * The two period colours, told apart before he touches anything.
 *
 * A theme's own pair is a colour and a lighter version of it, which is fine for a strip and
 * useless for two squares side by side: at 1.4 apart on Midnight, and on the rose theme two pinks,
 * they read as one colour. The leave colour is measured against the stay colour the way the eye
 * measures - CIEDE2000, plus a hue angle - and if it fails it is replaced by the nearest colour
 * from the ring set that passes. His own picks are never touched: this only settles the default a
 * theme hands over.
 */
export const PERIOD_PAIR_MIN = 14;
/** Degrees of hue apart, or the two are the same family however far apart their lightness is. */
export const PERIOD_HUE_MIN = 40;

function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const Y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.08883;
  const Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

function hueGap(a: string, b: string): number {
  const [, a1, b1] = lab(a);
  const [, a2, b2] = lab(b);
  const h1 = Math.atan2(b1, a1);
  const h2 = Math.atan2(b2, a2);
  const d = (Math.abs(h1 - h2) * 180) / Math.PI;
  return d > 180 ? 360 - d : d;
}

/** Two colours that read as two, not as two shades of one. */
export function periodsApart(a: string, b: string): boolean {
  if (deltaE(a, b) < PERIOD_PAIR_MIN) return false;
  return hueGap(a, b) >= PERIOD_HUE_MIN;
}

export function separatePeriod(pageColour: string, stay: string, leave: string, ink?: string): string {
  // A candidate also has to leave room for the third tone: on the ring and the halo the service
  // arc is drawn in the page's ink, and if the leave colour sits as light as the ink the two
  // collapse and the key shows the same colour twice.
  const usable = (c: string) =>
    contrast(c, pageColour) >= RING_PAGE_MIN && (!ink || contrast(c, ink) >= RING_PAIR_MIN);
  if (usable(leave) && periodsApart(stay, leave)) return leave;
  // The nearest colour in the ring set that is legible on the page and clearly not the stay
  // colour: nearest, so the theme keeps as much of its own character as the rule allows.
  let best: { c: string; d: number } | null = null;
  for (const c of RING_COLOURS) {
    if (!usable(c) || !periodsApart(stay, c)) continue;
    const d = deltaE(leave, c);
    if (!best || d < best.d) best = { c, d };
  }
  return best ? best.c : leave;
}

/** Two period squares have to be told apart at eight pixels; 2.0 is the measured floor for that. */
export const RING_PAIR_PERIOD = 2;
