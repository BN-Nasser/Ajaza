/**
 * Palettes the app can be drawn with. "current" is what ships; the others exist so a whole
 * direction can be rendered from the same components before anything is committed to it.
 */
export const palettes = {
  current: {
    bg: '#0A0E13', surface: '#121A23', surfaceAlt: '#1A2531', surfaceHi: '#22303F',
    border: '#1D2836', borderHi: '#2C3B4B', text: '#EAF1F8', textDim: '#C3D0DC', muted: '#8798AB',
    stay: '#F5B84B', leave: '#2DD4BF', onAccent: '#04201C', ramadan: '#A78BFA', pass: '#60A5FA', danger: '#F87171',
  },
  /** Ops board: flat panels, one warm primary, cool accent, no shadows. */
  board: {
    bg: '#0B0C0D', surface: '#14161A', surfaceAlt: '#1D2026', surfaceHi: '#262A31',
    border: '#262A31', borderHi: '#343A43', text: '#F2F4F7', textDim: '#C7CDD6', muted: '#8B93A1',
    stay: '#F0A63C', leave: '#58C8B0', onAccent: '#0B0C0D', ramadan: '#9C8CD6', pass: '#7AA7E8', danger: '#FF5A52',
  },
  /** Ticket: paper, ink, hairline rules, burnt orange and deep green. */
  ticket: {
    bg: '#F2EDE3', surface: '#FBF7EF', surfaceAlt: '#E9E2D4', surfaceHi: '#DED5C4',
    border: '#D5CBB8', borderHi: '#BFB29A', text: '#1A1814', textDim: '#3B372F', muted: '#6D6759',
    stay: '#A84E1C', leave: '#1F6B58', onAccent: '#FFFFFF', ramadan: '#6B5AA6', pass: '#2F5F8F', danger: '#9B1F1F',
  },
  /** Archive: ink and brass, outlined sections, nothing filled. */
  archive: {
    bg: '#0E1113', surface: '#141A1C', surfaceAlt: '#1A2123', surfaceHi: '#212A2C',
    border: '#242C2E', borderHi: '#37423F', text: '#EAE7E0', textDim: '#C4C2BA', muted: '#8A908C',
    stay: '#C8A15A', leave: '#7E9B8F', onAccent: '#0E1113', ramadan: '#8E86A8', pass: '#6C8CA8', danger: '#C25A4A',
  },
} as const;

export type PaletteName = keyof typeof palettes;
