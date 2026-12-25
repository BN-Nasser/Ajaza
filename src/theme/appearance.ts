import { contrast, darken, inks, page, series, type Page, type PaletteName, type Series } from './palettes.ts';
import { ringTones, separatePeriod } from './rings.ts';

export type { PaletteName };

export type Mode = 'dark' | 'light';
export type Accent = 'paper' | 'amber' | 'teal' | 'blue';
export type Scale = 's' | 'm' | 'l';
/** How the service is drawn: the record band, a ring, a bare figure, an arc, a tally, a halo, a bezel or a sunburst. */
export type Shape = 'band' | 'ring' | 'figure' | 'arc' | 'tally' | 'halo' | 'bezel' | 'sunburst';

/** The three rings, when he wants them apart from the theme. Absent means the theme's own. */
export interface RingPicks {
  service?: string;
  stay?: string;
  leave?: string;
}

export interface Appearance {
  mode: Mode;
  accent: Accent;
  scale: Scale;
  shape: Shape;
  palette: PaletteName;
  /**
   * An accent chosen on top of one theme, kept per theme so switching away and back does not
   * lose it. Absent means the theme's own primary, which is what most themes should use.
   */
  overrides?: Partial<Record<PaletteName, Accent>>;
  /**
   * Colours for the three rings, kept once for the whole app rather than per theme: he is
   * choosing a colour for himself, and the page is the same black under every theme, so a
   * colour that reads on one theme reads the same on all of them.
   */
  rings?: RingPicks;
}

/** The palette a fresh install opens on. One line to change, and the tests follow it. */
export const SHIPPED_PALETTE: PaletteName = 'midnight';

export const DEFAULT_APPEARANCE: Appearance = { mode: 'dark', accent: 'paper', scale: 'm', shape: 'band', palette: SHIPPED_PALETTE };

/** A stored appearance from an older build has no shape or palette; fill them rather than crash. */
export function withDefaults(a: Partial<Appearance> | undefined): Appearance {
  return { ...DEFAULT_APPEARANCE, ...(a ?? {}) };
}

export const ACCENTS: Record<Accent, { accent: string; onAccent: string }> = {
  paper: { accent: '#F4F1E9', onAccent: '#0B0B0A' },
  amber: { accent: '#E8A33D', onAccent: '#0B0B0A' },
  teal: { accent: '#4FAFA0', onAccent: '#0B0B0A' },
  blue: { accent: '#7FA6D8', onAccent: '#0B0B0A' },
};

/**
 * The tunable palette: إقامة takes the accent he picked, and إجازة is chosen from the other
 * hues so the two are never close, whichever swatch is live.
 */
export function customPair(accent: Accent): { stay: string; leave: string } {
  const stay = ACCENTS[accent].accent;
  const options: Record<Accent, string> = {
    paper: '#4FBF9A',
    amber: '#4FBF9A',
    teal: '#E8A33D',
    blue: '#4FBF9A',
  };
  return { stay, leave: options[accent] };
}

export function seriesFor(app: Appearance): Series {
  if (app.palette === 'custom') {
    const pair = customPair(app.accent);
    return { ...series.current, stay: pair.stay, leave: pair.leave };
  }
  return series[app.palette] ?? series.current;
}

/** The accent he picked on top of this theme, or null when the theme's own primary is in charge. */
export function overrideFor(app: Appearance): string | null {
  const pick = app.overrides?.[app.palette];
  if (!pick) return null;
  return (ACCENTS[pick] ?? ACCENTS.paper).accent;
}

/** The swatches he may pick, with the ones that cannot hold their contrast on this ground left out. */
export function accentChoices(app: Appearance): { id: Accent; color: string; ink: string }[] {
  const ground = (inks[app.palette]?.[app.mode] ?? (app.mode === 'light' ? page.light : page.dark)).bg;
  return (Object.keys(ACCENTS) as Accent[])
    .map((id) => {
      const color = ACCENTS[id].accent;
      const ink = contrast(color, ground) >= contrast(ACCENTS[id].onAccent, ground) ? color : ACCENTS[id].onAccent;
      return { id, color, ink };
    })
    .filter((c) => contrast(c.color, ground) >= 3);
}

export function paletteFor(app: Appearance): Record<string, string> {
  const accent = ACCENTS[app.accent] ?? ACCENTS.paper;
  const s = seriesFor(app);
  const ground: Page = inks[app.palette]?.[app.mode] ?? (app.mode === 'light' ? page.light : page.dark);
  const k = app.mode === 'light' ? 0.62 : 1;
  const tint = (hex: string) => (k === 1 ? hex : darken(hex, k));
  // The three ring colours are independent: each one is the theme's own value, or his pick for
  // that slot, and never a function of the other two. Picking the service colour cannot move the
  // period colours, and picking one period colour cannot move the other one or the service.
  const themeStay = tint(s.stay);
  const themeLeave = tint(separatePeriod(ground.bg, themeStay, s.leave, ground.text));
  const stay = app.rings?.stay ? tint(app.rings.stay) : themeStay;
  const leave = app.rings?.leave ? tint(app.rings.leave) : themeLeave;
  return {
    ...ground,
    stay,
    leave,
    // The whole-service ring: his pick, or the page's ink measured apart from the theme's two
    // period colours so the three arcs never collapse into two.
    ringService: app.rings?.service
      ? tint(app.rings.service)
      : ringTones(ground.bg, ground.text, themeStay, themeLeave).service,
    ramadan: tint(s.ramadan),
    pass: tint(s.pass),
    // The theme decides the control colour now. The stored accent only still matters for the
    // custom pair, where it picks the primary; for every shipped theme the primary is the answer.
    accent: overrideFor(app) ?? (app.palette === 'custom' ? accent.accent : s.stay),
    onAccent: app.mode === 'light' ? '#FBF8F0' : accent.onAccent,
    danger: app.mode === 'light' ? '#9C1D1D' : '#E2604F',
  };
}

/** Text sizes scale around the middle step, and line heights follow so nothing collides. */
export function scaleFor(scale: Scale): number {
  return scale === 's' ? 0.92 : scale === 'l' ? 1.12 : 1;
}
