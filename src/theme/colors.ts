import { DEFAULT_APPEARANCE, paletteFor, scaleFor, type Appearance } from './appearance.ts';

/**
 * The live palette. It is a plain mutable object so anything that reads a colour while
 * rendering (a chip's tone, an icon's stroke) picks up a change immediately; style sheets
 * are rebuilt by useStyles when the appearance key changes.
 */
export const colors: Record<string, string> = { ...paletteFor(DEFAULT_APPEARANCE) };

export function applyAppearance(app: Appearance): void {
  Object.assign(colors, paletteFor(app));
  void scaleFor(app.scale);
}
