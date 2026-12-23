/** Display numerals. The app is Arabic-first but Latin digits are the default; Arabic-Indic is a choice. */
export type Numerals = 'latin' | 'arabic';

const AR_DIGITS = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];

/** Render a number for display, in whichever numerals the user picked. */
export function num(v: number | string, numerals: Numerals = 'latin'): string {
  const s = String(v);
  if (numerals !== 'arabic') return s;
  return s.replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
}

/** A signed day count the way the adjustment chips show it: +3 / −2. */
export function signed(v: number, numerals: Numerals = 'latin'): string {
  return v > 0 ? `+${num(v, numerals)}` : `\u2212${num(-v, numerals)}`;
}
