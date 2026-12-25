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
  | 'current'
  | 'ink'
  | 'cool'
  | 'warm'
  | 'signature'
  | 'indigo'
  | 'clay'
  | 'sand'
  | 'slate'
  | 'olive'
  | 'plum'
  | 'coast'
  | 'ember',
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
  /** Signature: brass on a deep olive-black, jade for leave. The app's own colour. */
  signature: { stay: '#C8A45C', leave: '#6FA98B', ramadan: '#A98FD6', pass: '#8E7F62' },
  /** Indigo: parchment gold on midnight blue, sea green. */
  indigo: { stay: '#D9C9A3', leave: '#5FA8A0', ramadan: '#9C8CD6', pass: '#7C86A8' },
  /** Clay: terracotta on warm charcoal, sage. */
  clay: { stay: '#D08A5A', leave: '#86A87A', ramadan: '#C99BB4', pass: '#9A8271' },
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


/** A whole page: the ground and the ink that sits on it. */
export interface Page {
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceHi: string;
  border: string;
  borderHi: string;
  text: string;
  textDim: string;
  muted: string;
}

/**
 * Each palette carries its own page as well as its own colours. A sand theme with pure white
 * type reads as a mistake, and a paper theme with ink from another palette reads as a different
 * app, so the ground and the ink belong to the palette the same way the four meanings do.
 */
export const inks: Record<string, { dark: Page; light: Page }> = {
  current: {
    dark: { bg: '#0B0B0A', surface: '#151513', surfaceAlt: '#1C1C19', surfaceHi: '#25251F', border: '#26261F', borderHi: '#3A3A31', text: '#F4F1E9', textDim: '#CFC9BB', muted: '#8E8879' },
    light: { bg: '#F4F1E8', surface: '#FBF8F0', surfaceAlt: '#EAE5D8', surfaceHi: '#DDD7C7', border: '#D8D2C2', borderHi: '#BDB5A2', text: '#16150F', textDim: '#3A372D', muted: '#6B6558' },
  },
  ink: {
    dark: { bg: '#0B0B0A', surface: '#151513', surfaceAlt: '#1C1C19', surfaceHi: '#25251F', border: '#26261F', borderHi: '#3A3A31', text: '#F4F1E9', textDim: '#CFC9BB', muted: '#8E8879' },
    light: { bg: '#F4F1E8', surface: '#FBF8F0', surfaceAlt: '#EAE5D8', surfaceHi: '#DDD7C7', border: '#D8D2C2', borderHi: '#BDB5A2', text: '#16150F', textDim: '#3A372D', muted: '#6B6558' },
  },
  cool: {
    dark: { bg: '#080B10', surface: '#111721', surfaceAlt: '#17202B', surfaceHi: '#1F2A37', border: '#1E2937', borderHi: '#33445A', text: '#EAF1F8', textDim: '#C3D0DD', muted: '#8496A8' },
    light: { bg: '#EDF1F5', surface: '#F6F9FC', surfaceAlt: '#E1E7EE', surfaceHi: '#D2DAE4', border: '#C9D2DC', borderHi: '#ABB7C5', text: '#0E1319', textDim: '#2C3540', muted: '#5C6773' },
  },
  warm: {
    dark: { bg: '#0C0A08', surface: '#171310', surfaceAlt: '#1F1915', surfaceHi: '#29211B', border: '#2A211A', borderHi: '#40332A', text: '#F6EFE4', textDim: '#D8CBB8', muted: '#9A8B79' },
    light: { bg: '#F6F1E6', surface: '#FCF8EF', surfaceAlt: '#EFE6D6', surfaceHi: '#E2D7C3', border: '#DCD0BB', borderHi: '#C1B296', text: '#17130C', textDim: '#3A3226', muted: '#6B6152' },
  },
  signature: {
    dark: { bg: '#080A09', surface: '#111513', surfaceAlt: '#181E1A', surfaceHi: '#212822', border: '#1F2721', borderHi: '#354034', text: '#EFE7D6', textDim: '#D2C9B4', muted: '#8F8A76' },
    light: { bg: '#F3EEE1', surface: '#FBF6EA', surfaceAlt: '#E9E1CE', surfaceHi: '#DBD1B8', border: '#D6CBB1', borderHi: '#B9AC8D', text: '#12140F', textDim: '#33362B', muted: '#615C4C' },
  },
  indigo: {
    dark: { bg: '#080912', surface: '#0F1120', surfaceAlt: '#15182B', surfaceHi: '#1D2136', border: '#1B1F33', borderHi: '#2F3550', text: '#E9E6F2', textDim: '#C4C1D4', muted: '#878AA0' },
    light: { bg: '#EEEFF5', surface: '#F7F8FC', surfaceAlt: '#E3E5EF', surfaceHi: '#D5D8E6', border: '#CDD0E0', borderHi: '#AFB4CA', text: '#0E1018', textDim: '#2C2F3E', muted: '#5B5F72' },
  },
  clay: {
    dark: { bg: '#0C0907', surface: '#16110D', surfaceAlt: '#1E1712', surfaceHi: '#271E17', border: '#2A1F17', borderHi: '#403024', text: '#F2E9DD', textDim: '#D8C9B6', muted: '#9C8A76' },
    light: { bg: '#F5EEE5', surface: '#FCF6ED', surfaceAlt: '#EFE2D5', surfaceHi: '#E2D2C1', border: '#DBCAB8', borderHi: '#C1AB95', text: '#171009', textDim: '#3A2B20', muted: '#6B5848' },
  },
  sand: {
    dark: { bg: '#0C0B07', surface: '#16140E', surfaceAlt: '#1E1B13', surfaceHi: '#27231A', border: '#292418', borderHi: '#3E3726', text: '#F3EAD6', textDim: '#D6CAB0', muted: '#9C9077' },
    light: { bg: '#F6F1E4', surface: '#FCF8EE', surfaceAlt: '#EEE6D4', surfaceHi: '#E2D8C2', border: '#DCD2BC', borderHi: '#C2B79C', text: '#17140D', textDim: '#3C362A', muted: '#6E6656' },
  },
  slate: {
    dark: { bg: '#080A0D', surface: '#10141A', surfaceAlt: '#171C24', surfaceHi: '#1F2530', border: '#1E2530', borderHi: '#33404F', text: '#E9EEF4', textDim: '#C2CBD6', muted: '#8290A0' },
    light: { bg: '#EEF1F5', surface: '#F7F9FB', surfaceAlt: '#E2E7ED', surfaceHi: '#D3DAE2', border: '#CBD3DC', borderHi: '#AEB9C6', text: '#10151B', textDim: '#2E3742', muted: '#5F6B78' },
  },
  olive: {
    dark: { bg: '#090B07', surface: '#12150E', surfaceAlt: '#191D14', surfaceHi: '#21261B', border: '#212718', borderHi: '#374027', text: '#EEF0DE', textDim: '#CCD1B6', muted: '#8E9578' },
    light: { bg: '#F1F2E7', surface: '#F9FAF1', surfaceAlt: '#E5E8D5', surfaceHi: '#D7DBC4', border: '#D0D4BE', borderHi: '#B2B79E', text: '#14160D', textDim: '#343827', muted: '#656A53' },
  },
  plum: {
    dark: { bg: '#0A080D', surface: '#130F18', surfaceAlt: '#1A1520', surfaceHi: '#221B2A', border: '#241C2C', borderHi: '#3A2E45', text: '#F0E9F6', textDim: '#D2C6DE', muted: '#94869F' },
    light: { bg: '#F2EDF6', surface: '#FAF7FC', surfaceAlt: '#E7DFEE', surfaceHi: '#DAD0E4', border: '#D3C9DE', borderHi: '#B8AAC7', text: '#150F1A', textDim: '#372D40', muted: '#66596F' },
  },
  coast: {
    dark: { bg: '#070B10', surface: '#0F151C', surfaceAlt: '#151D26', surfaceHi: '#1C2631', border: '#1B2632', borderHi: '#2F4152', text: '#E8F0F7', textDim: '#BFCDDA', muted: '#7F92A2' },
    light: { bg: '#EDF2F6', surface: '#F7FAFC', surfaceAlt: '#E1E9EF', surfaceHi: '#D2DDE5', border: '#CAD6DF', borderHi: '#ADBDC9', text: '#0D141A', textDim: '#2B3742', muted: '#5D6B77' },
  },
  ember: {
    dark: { bg: '#0C0907', surface: '#16110D', surfaceAlt: '#1E1712', surfaceHi: '#271E17', border: '#291E17', borderHi: '#3F2E22', text: '#F5EBE1', textDim: '#D9C7B7', muted: '#9C8877' },
    light: { bg: '#F6EFE8', surface: '#FCF7F1', surfaceAlt: '#EFE3D8', surfaceHi: '#E3D3C5', border: '#DCCBBC', borderHi: '#C2AC99', text: '#180F0A', textDim: '#3B2A20', muted: '#6B5748' },
  },
};

/** How readable one colour is on another: WCAG relative luminance, 1 to 21. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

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
