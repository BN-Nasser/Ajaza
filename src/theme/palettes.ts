/**
 * The four meanings the app is allowed to colour, in every palette it can wear. A palette is a
 * whole set, not a pair with hope: إقامة and إجازة must never be confusable, and رمضان and
 * أذون must not land on either of them. `series.test.ts` fails if two of them come too close.
 */
export interface Series {
  stay: string;
  leave: string;
  ramadan: string;
  pass: string;
}

export const series: Record<
  'current' | 'ink' | 'cool' | 'warm' | 'sand' | 'slate' | 'olive' | 'plum' | 'coast' | 'ember',
  Series
> = {
  /** Amber and green, the pair he has been reading since the first build. */
  current: { stay: '#E8A33D', leave: '#4FBF9A', ramadan: '#9C8CD6', pass: '#6E9BD6' },
  /** Ink only: paper, warm grey, and two quieter greys for the rare marks. */
  ink: { stay: '#F4F1E9', leave: '#8E8879', ramadan: '#C9C2B2', pass: '#5E5A50' },
  /** Cool: steel, teal, violet, pale blue-grey. */
  cool: { stay: '#7FA6D8', leave: '#5FC2B0', ramadan: '#A98FD6', pass: '#D9DEE4' },
  /** Warm: amber, olive, rose, sand. */
  warm: { stay: '#E8A33D', leave: '#9BAE5A', ramadan: '#C98BB0', pass: '#D8CBB4' },
  /** Sand: brass, sage, dusty violet, clay. The desert at noon, read quietly. */
  sand: { stay: '#C9A227', leave: '#7C9A6B', ramadan: '#A98FD6', pass: '#A98A6B' },
  /** Slate: steel blue, sea green, periwinkle, graphite. Cold light on a grey page. */
  slate: { stay: '#8FA3B5', leave: '#5FB59A', ramadan: '#9C8CD6', pass: '#6E7B88' },
  /** Olive: brass-green, moss, rose, stone. A field kit, not a dashboard. */
  olive: { stay: '#B5A642', leave: '#5E8C4F', ramadan: '#C98BB0', pass: '#8A8F6B' },
  /** Plum: violet, jade, gold, mauve. Evening, with one warm mark. */
  plum: { stay: '#B48BD0', leave: '#5FB08A', ramadan: '#E0B15A', pass: '#8C7B9B' },
  /** Coast: sea blue, sand-gold, lilac, teal. Two brights, two quiets. */
  coast: { stay: '#6E9BD6', leave: '#E8C05A', ramadan: '#A98FD6', pass: '#5FA8A0' },
  /** Ember: terracotta, pine, brass, clay-grey. The warmest set that still keeps leave green. */
  ember: { stay: '#E07A4F', leave: '#6FB08A', ramadan: '#C9A227', pass: '#9B8577' },
};

export type PaletteName = keyof typeof series | 'custom';

/** The page itself, per mode. */
export const page = {
  dark: {
    bg: '#0B0B0A', surface: '#151513', surfaceAlt: '#1C1C19', surfaceHi: '#25251F',
    border: '#26261F', borderHi: '#3A3A31', text: '#F4F1E9', textDim: '#CFC9BB', muted: '#8E8879',
  },
  light: {
    bg: '#F4F1E8', surface: '#FBF8F0', surfaceAlt: '#EAE5D8', surfaceHi: '#DDD7C7',
    border: '#D8D2C2', borderHi: '#BDB5A2', text: '#16150F', textDim: '#3A372D', muted: '#6B6558',
  },
} as const;

/** The old name for the dark page, kept so nothing that reads `palettes.ink` breaks. */
export const palettes = {
  ink: page.dark,
  paper: page.light,
  board: page.dark,
  ticket: page.light,
  archive: page.dark,
} as const;

/** How far apart two colours are, 0 to 441. Used by the palette test and by the custom pair. */
export function distance(a: string, b: string): number {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  return Math.round(Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2));
}

/** Darkens a colour towards the ink of a paper page, for the light mode of a dark palette. */
export function darken(hex: string, k: number): string {
  const c = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}
