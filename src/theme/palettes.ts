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
  | 'midnight'
  | 'emerald'
  | 'galaxy'
  | 'teal'
  | 'rose'
  | 'graphite'
  | 'arctic'
  | 'gold'
  | 'indigo'
  | 'slate'
  | 'steel'
  | 'linen'
  | 'jewel'
  | 'mono'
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
  /** Midnight Blue - his default. */
  midnight: { stay: '#4F8CFF', leave: '#78A9FF', ramadan: '#A78BFA', pass: '#5F7391' },
  /** Emerald. */
  emerald: { stay: '#10B981', leave: '#34D399', ramadan: '#A78BFA', pass: '#4E7A6B' },
  /** Purple Galaxy. */
  galaxy: { stay: '#8B5CF6', leave: '#A78BFA', ramadan: '#2DD4BF', pass: '#5B5578' },
  /** Teal Ocean. */
  teal: { stay: '#0D9488', leave: '#2DD4BF', ramadan: '#A78BFA', pass: '#4F6F72' },
  /** Rose Wine. */
  rose: { stay: '#BE567B', leave: '#E879A0', ramadan: '#7FA6D8', pass: '#7C5A66' },
  /** Graphite Orange. */
  graphite: { stay: '#EA7A35', leave: '#FF9B54', ramadan: '#7FA6D8', pass: '#6E6A66' },
  /** Arctic Cyan. */
  arctic: { stay: '#0891B2', leave: '#38BDF8', ramadan: '#A78BFA', pass: '#4E6B7A' },
  /** Gold Luxury. */
  gold: { stay: '#B89645', leave: '#D9B765', ramadan: '#8E9AD6', pass: '#6E6650' },
  /** Indigo. */
  indigo: { stay: '#6366F1', leave: '#818CF8', ramadan: '#2DD4BF', pass: '#5A5E80' },
  /** Slate Minimal. */
  slate: { stay: '#94A3B8', leave: '#CBD5E1', ramadan: '#A78BFA', pass: '#5C6672' },
  /** Steel: cool. Blue-grey ground, steel and a quiet sea green. */
  steel: { stay: '#7FA0C4', leave: '#5FA394', ramadan: '#A98FD6', pass: '#7C8794' },
  /** Linen: warm neutral. Bone and muted brass on a warm near-black. */
  linen: { stay: '#C0A472', leave: '#8C9C7A', ramadan: '#A892B8', pass: '#6E7C8A' },
  /** Jewel: deep. Emerald and amethyst, both held back. */
  jewel: { stay: '#5E9C8C', leave: '#8E7BB5', ramadan: '#C0937A', pass: '#4F6B8A' },
  /** Mono: near-monochrome. Bone and stone, one accent when the state needs it. */
  mono: { stay: '#D6D0C2', leave: '#9A9488', ramadan: '#7E786D', pass: '#5F5A52' },
  /** Sand: brass, sage, dusty violet, clay. The desert at noon, read quietly. */
  sand: { stay: '#C9A227', leave: '#7C9A6B', ramadan: '#A98FD6', pass: '#A98A6B' },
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

/** Mix two colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

/**
 * A whole page derived from four numbers a theme actually declares: background, surface,
 * primary and secondary. Raised surfaces, hairlines and the three text weights are mixed from
 * those, so a new theme is four colours and never a pile of hand-picked greys.
 */
export function derivePage(bg: string, surface: string, primary: string, mode: 'dark' | 'light'): Page {
  if (mode === 'dark') {
    return {
      bg,
      surface,
      surfaceAlt: mix(surface, '#FFFFFF', 0.06),
      surfaceHi: mix(surface, '#FFFFFF', 0.12),
      border: mix(surface, '#FFFFFF', 0.1),
      borderHi: mix(surface, '#FFFFFF', 0.22),
      text: mix(primary, '#FFFFFF', 0.9),
      textDim: mix(primary, '#FFFFFF', 0.68),
      muted: mix(primary, '#FFFFFF', 0.44),
    };
  }
  // The light page keeps the theme's hue: paper mixed from the surface, ink from the primary.
  const paper = mix(surface, '#FFFFFF', 0.9);
  return {
    bg: paper,
    surface: mix(surface, '#FFFFFF', 0.95),
    surfaceAlt: mix(surface, '#FFFFFF', 0.84),
    surfaceHi: mix(surface, '#FFFFFF', 0.74),
    border: mix(surface, '#FFFFFF', 0.7),
    borderHi: mix(surface, '#FFFFFF', 0.56),
    text: mix(primary, '#0A0A0A', 0.86),
    textDim: mix(primary, '#0A0A0A', 0.6),
    muted: mix(primary, '#0A0A0A', 0.46),
  };
}

/** The page is black on every one of his themes; the theme lives in the cards and the colour. */
export const PAGE_BLACK = '#08090B';

/**
 * The page and every surface on it are neutral and identical on all of his themes: black page,
 * grey steps off it. The theme contributes its colour to the bar, the ring, the icons and the
 * selected states, and to nothing structural - which is what the older themes he likes do.
 */
export const NEUTRAL_PAGE: { dark: Page; light: Page } = {
  dark: {
    bg: '#08090B',
    surface: '#101114',
    surfaceAlt: '#16181C',
    surfaceHi: '#1E2126',
    border: '#1D2025',
    borderHi: '#2E333A',
    text: '#F2F3F5',
    textDim: '#C6C9CE',
    muted: '#8A8F97',
  },
  light: {
    bg: '#F4F5F7',
    surface: '#FBFCFD',
    surfaceAlt: '#E7E9ED',
    surfaceHi: '#D8DBE1',
    border: '#D2D5DB',
    borderHi: '#B4B9C1',
    text: '#101215',
    textDim: '#2E3238',
    muted: '#5D636B',
  },
};

/** Kept for the older themes that build a page from their own colours. */
export function themePage(primary: string, mode: 'dark' | 'light'): Page {
  if (mode === 'dark') {
    const surface = mix(PAGE_BLACK, primary, 0.12);
    return derivePage(PAGE_BLACK, surface, primary, 'dark');
  }
  // The light page keeps the same idea: a nearly white room, cards a shade lighter, hairlines
  // carrying the theme's own hue so they are visible without becoming a colour.
  const paper = mix('#FFFFFF', primary, 0.05);
  return {
    bg: paper,
    surface: mix('#FFFFFF', primary, 0.02),
    surfaceAlt: mix('#FFFFFF', primary, 0.09),
    surfaceHi: mix('#FFFFFF', primary, 0.15),
    border: mix(paper, primary, 0.38),
    borderHi: mix(paper, primary, 0.58),
    text: mix(primary, '#0A0A0A', 0.86),
    textDim: mix(primary, '#0A0A0A', 0.6),
    muted: mix(primary, '#0A0A0A', 0.46),
  };
}

/** The ten themes he specified: the two colours each one declares. */
export const THEMES = {
  midnight: { primary: '#4F8CFF', secondary: '#78A9FF', bg: '#0B1020', surface: '#151D32' },
  emerald: { primary: '#10B981', secondary: '#34D399', bg: '#0B1412', surface: '#14231E' },
  galaxy: { primary: '#8B5CF6', secondary: '#A78BFA', bg: '#100D1C', surface: '#1C1730' },
  teal: { primary: '#0D9488', secondary: '#2DD4BF', bg: '#081619', surface: '#10272B' },
  rose: { primary: '#BE567B', secondary: '#E879A0', bg: '#180E14', surface: '#291720' },
  graphite: { primary: '#EA7A35', secondary: '#FF9B54', bg: '#111315', surface: '#1C2024' },
  arctic: { primary: '#0891B2', secondary: '#38BDF8', bg: '#0A1118', surface: '#121F2B' },
  gold: { primary: '#B89645', secondary: '#D9B765', bg: '#12110D', surface: '#201E17' },
  indigo: { primary: '#6366F1', secondary: '#818CF8', bg: '#0E1020', surface: '#191D35' },
  slate: { primary: '#94A3B8', secondary: '#CBD5E1', bg: '#101418', surface: '#1B2229' },
} as const;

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
  midnight: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  emerald: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  galaxy: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  teal: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  rose: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  graphite: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  arctic: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  gold: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  indigo: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  slate: { dark: NEUTRAL_PAGE.dark, light: NEUTRAL_PAGE.light },
  steel: {
    dark: { bg: '#07090C', surface: '#0F1319', surfaceAlt: '#151A22', surfaceHi: '#1D232D', border: '#1A212B', borderHi: '#2C3745', text: '#E9E7E1', textDim: '#C5C2B9', muted: '#8A8C8F' },
    light: { bg: '#EEF0F3', surface: '#F7F8FA', surfaceAlt: '#E2E5EA', surfaceHi: '#D3D7DE', border: '#CBD0D7', borderHi: '#AEB4BE', text: '#0F1115', textDim: '#2E3238', muted: '#5F646B' },
  },
  linen: {
    dark: { bg: '#0B0A08', surface: '#15130F', surfaceAlt: '#1D1A15', surfaceHi: '#26221B', border: '#282219', borderHi: '#3D3527', text: '#F1ECDF', textDim: '#D3CCBC', muted: '#918976' },
    light: { bg: '#F5F1E7', surface: '#FCF9F1', surfaceAlt: '#EDE7D9', surfaceHi: '#DFD7C5', border: '#D8D0BE', borderHi: '#BCB29B', text: '#15130D', textDim: '#37332A', muted: '#68614F' },
  },
  jewel: {
    dark: { bg: '#070A09', surface: '#0E1413', surfaceAlt: '#141B19', surfaceHi: '#1C2422', border: '#19211F', borderHi: '#2B3734', text: '#E8EAE5', textDim: '#C2C7BF', muted: '#87908A' },
    light: { bg: '#EFF2EF', surface: '#F8FAF7', surfaceAlt: '#E3E8E2', surfaceHi: '#D4DAD3', border: '#CCD2CB', borderHi: '#AEB6AD', text: '#0E1211', textDim: '#2C3230', muted: '#5D6560' },
  },
  mono: {
    dark: { bg: '#0A0A0A', surface: '#131313', surfaceAlt: '#1A1A1A', surfaceHi: '#232323', border: '#242424', borderHi: '#363636', text: '#EDEAE3', textDim: '#C9C5BC', muted: '#8A8579' },
    light: { bg: '#F2F1ED', surface: '#FAF9F6', surfaceAlt: '#E7E5DF', surfaceHi: '#D8D5CD', border: '#D1CEC6', borderHi: '#B4B0A6', text: '#121211', textDim: '#33322F', muted: '#635F57' },
  },
  sand: {
    dark: { bg: '#0C0B07', surface: '#16140E', surfaceAlt: '#1E1B13', surfaceHi: '#27231A', border: '#292418', borderHi: '#3E3726', text: '#F3EAD6', textDim: '#D6CAB0', muted: '#9C9077' },
    light: { bg: '#F6F1E4', surface: '#FCF8EE', surfaceAlt: '#EEE6D4', surfaceHi: '#E2D8C2', border: '#DCD2BC', borderHi: '#C2B79C', text: '#17140D', textDim: '#3C362A', muted: '#6E6656' },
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
