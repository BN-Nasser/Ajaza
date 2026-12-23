import { palettes } from './palettes.ts';

export type Mode = 'dark' | 'light';
export type Accent = 'amber' | 'teal' | 'brass' | 'blue';
export type Scale = 's' | 'm' | 'l';

export interface Appearance {
  mode: Mode;
  accent: Accent;
  scale: Scale;
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'dark', accent: 'amber', scale: 'm' };

/** Accent choices: the colour of a stay, and the colour that marks a leave. */
export const ACCENTS: Record<Accent, { stay: string; leave: string; onAccent: string }> = {
  amber: { stay: '#F0A63C', leave: '#58C8B0', onAccent: '#0B0C0D' },
  teal: { stay: '#58C8B0', leave: '#8FB3F0', onAccent: '#0B0C0D' },
  brass: { stay: '#C8A15A', leave: '#8E9E86', onAccent: '#0B0C0D' },
  blue: { stay: '#7AA7E8', leave: '#E8A87A', onAccent: '#0B0C0D' },
};

/** The light side is its own set of greys, not an inverted dark one. */
const light = {
  bg: '#F1EFE9', surface: '#FFFFFF', surfaceAlt: '#E3DFD5', surfaceHi: '#D3CEC2',
  border: '#CDC8BC', borderHi: '#ABA595', text: '#141618', textDim: '#343A3F', muted: '#5A6167',
  ramadan: '#544B85', pass: '#2A557F', danger: '#9C1D1D',
};

export function paletteFor(app: Appearance): Record<string, string> {
  const accent = ACCENTS[app.accent];
  if (app.mode === 'light') {
    return {
      ...light,
      stay: accent.stay,
      leave: accent.leave,
      onAccent: '#FFFFFF',
      danger: light.danger,
    };
  }
  return {
    ...palettes.board,
    stay: accent.stay,
    leave: accent.leave,
    onAccent: accent.onAccent,
  };
}

/** Text sizes scale around the middle step, and line heights follow so nothing collides. */
export function scaleFor(scale: Scale): number {
  return scale === 's' ? 0.92 : scale === 'l' ? 1.12 : 1;
}
