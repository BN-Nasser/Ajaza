import { scaleFor, type Scale } from './appearance.ts';

/**
 * The one place the app's sizes live. Screens use these names instead of raw numbers so a
 * screen can never quietly invent its own scale. The numbers are mutable because the text
 * size setting scales the whole scale at once.
 */

const BASE_FONT = {
  display: 54,
  number: 34,
  title: 21,
  heading: 17,
  value: 16,
  body: 14,
  label: 13,
  small: 12,
  tiny: 11,
};

const BASE_LEADING = {
  display: 62,
  number: 40,
  title: 30,
  heading: 26,
  value: 24,
  body: 22,
  label: 20,
  small: 18,
  tiny: 16,
};

export type FontName = keyof typeof BASE_FONT;

export const font: Record<FontName, number> = { ...BASE_FONT };
export const leading: Record<FontName, number> = { ...BASE_LEADING };

/** Applies the text size setting to every step at once, keeping the line heights in step. */
export function applyScale(scale: Scale): void {
  const k = scaleFor(scale);
  for (const name of Object.keys(BASE_FONT) as FontName[]) {
    font[name] = Math.round(BASE_FONT[name] * k);
    leading[name] = Math.round(BASE_LEADING[name] * k);
  }
}

/** Spacing scale: 4 to 32. Every gap on every screen is one of these. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** Corner radii. The record is cut paper, so almost nothing is round. */
export const radius = { xs: 3, sm: 4, md: 6, lg: 8, xl: 10, pill: 999 } as const;

/** Shared geometry: the page gutter, the height of a ruled entry, the thickness of a mark. */
export const geo = {
  gutter: 20,
  entry: 52,
  chipH: 34,
  chipPadH: 12,
  barH: 10,
  icon: 18,
  iconStroke: 1.7,
  touch: 44,
  mark: 7,
} as const;

/** Motion: one speed per kind of change, so nothing feels ad hoc. */
export const motion = { fast: 160, base: 220, slow: 320 } as const;
