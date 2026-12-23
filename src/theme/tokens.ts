import { scaleFor, type Scale } from './appearance.ts';

/**
 * The one place the app's sizes live. Screens use these names instead of raw numbers so a
 * screen can never quietly invent its own scale. The numbers are mutable because the text
 * size setting scales the whole scale at once.
 */

const BASE_FONT = {
  display: 46,
  title: 22,
  heading: 17,
  value: 16,
  body: 14,
  label: 13,
  small: 12,
  tiny: 11,
  number: 28,
};

const BASE_LEADING = {
  display: 54,
  title: 30,
  heading: 26,
  value: 24,
  body: 22,
  label: 20,
  small: 18,
  tiny: 16,
  number: 34,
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

/** Spacing scale: 4 to 24, then 32. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** Corner radii. Nothing rounder than a card except pills. */
export const radius = { xs: 8, sm: 10, md: 14, lg: 18, xl: 22, pill: 999 } as const;

/** Shared geometry so every card, chip and button is the same object. */
export const geo = {
  cardPad: space.lg,
  cardGap: space.md,
  cardRadius: radius.xl,
  chipH: 36,
  chipPadH: space.md,
  barH: 10,
  icon: 20,
  iconStroke: 1.8,
  touch: 44,
} as const;

/** Motion: one speed per kind of change, so nothing feels ad hoc. */
export const motion = { fast: 160, base: 220, slow: 320 } as const;
