import { ltr } from '../format.ts';
import { type ISODate } from '../engine/dates.ts';
import type { Kind } from '../engine/cycle.ts';

/**
 * Reads his history the way he writes it: one period per line, the type in the line, two dates.
 * It understands Arabic month names, Latin month names, numbers, and Arabic-Indic digits, and it
 * accepts the type first or last. A line it cannot read is reported with its number and what was
 * expected, never dropped.
 */

export interface ParsedLine {
  /** 1-based line number in the pasted text. */
  line: number;
  raw: string;
  kind?: Kind;
  start?: ISODate;
  end?: ISODate;
  /** Plain Arabic, said to him, about this line only. */
  error?: string;
}

export interface ParsedPeriod {
  kind: Kind;
  start: ISODate;
  end: ISODate;
  /** The name he gave this period, when he gave one. */
  name?: string;
}

export interface ParseResult {
  lines: ParsedLine[];
  periods: ParsedPeriod[];
  /** Every line was understood. A break in the chain does not clear this. */
  understood: boolean;
}

const MONTH_NAMES: [string, number][] = [
  ['يناير', 1], ['فبراير', 2], ['مارس', 3], ['ابريل', 4], ['مايو', 5], ['يونيو', 6],
  ['يوليو', 7], ['يوليه', 7], ['اغسطس', 8], ['سبتمبر', 9], ['اكتوبر', 10], ['نوفمبر', 11], ['ديسمبر', 12],
  ['كانون الثاني', 1], ['شباط', 2], ['اذار', 3], ['نيسان', 4], ['ايار', 5], ['حزيران', 6],
  ['تموز', 7], ['اب', 8], ['ايلول', 9], ['تشرين الاول', 10], ['تشرين الثاني', 11], ['كانون الاول', 12],
  ['january', 1], ['february', 2], ['march', 3], ['april', 4], ['may', 5], ['june', 6],
  ['july', 7], ['august', 8], ['september', 9], ['october', 10], ['november', 11], ['december', 12],
  ['jan', 1], ['feb', 2], ['mar', 3], ['apr', 4], ['jun', 6], ['jul', 7], ['aug', 8], ['sep', 9],
  ['oct', 10], ['nov', 11], ['dec', 12],
];

const MONTHS = new Map(MONTH_NAMES);
/** Longest first, so "تشرين الثاني" is not read as "تشرين" plus a stray word. */
const MONTH_ALT = [...MONTHS.keys()].sort((a, b) => b.length - a.length).join('|');

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Letters he may type differently, folded to one spelling, so "إجازة" and "اجازه" both read. */
function fold(text: string): string {
  let out = '';
  for (const ch of text) {
    const ar = AR_DIGITS.indexOf(ch);
    const fa = FA_DIGITS.indexOf(ch);
    if (ar >= 0) out += String(ar);
    else if (fa >= 0) out += String(fa);
    else if ('أإآٱ'.includes(ch)) out += 'ا';
    else if (ch === 'ة') out += 'ه';
    else if (ch === 'ى') out += 'ي';
    else if (ch === 'ـ') continue;
    else if (/[\u064B-\u0652\u0670]/.test(ch)) continue;
    else out += ch;
  }
  return out.toLowerCase();
}

const KIND_WORDS: [string, Kind][] = [
  ['اقامه', 'stay'], ['استقرار', 'stay'], ['stay', 'stay'],
  ['اجازه', 'leave'], ['leave', 'leave'],
];

function findKind(line: string): Kind | undefined {
  for (const [word, kind] of KIND_WORDS) if (line.includes(word)) return kind;
  return undefined;
}

interface Token {
  at: number;
  day: number;
  month: number;
  year?: number;
}

const validDate = (y: number, m: number, d: number) => {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
};

/** Every date written on one line, in the order it appears. */
function readDates(line: string): Token[] {
  const found: Token[] = [];
  const taken: [number, number][] = [];
  const free = (at: number, len: number) => taken.every(([a, b]) => at + len <= a || at >= b);
  const add = (t: Token, len: number) => {
    if (!free(t.at, len)) return;
    taken.push([t.at, t.at + len]);
    found.push(t);
  };

  // 2026-07-12
  for (const m of line.matchAll(/(\d{4})-(\d{1,2})-(\d{1,2})/g)) {
    add({ at: m.index ?? 0, year: +m[1], month: +m[2], day: +m[3] }, m[0].length);
  }
  // 12 يوليو 2026
  const monthRe = new RegExp(`(\\d{1,2})\\s*(?:من\\s+)?(${MONTH_ALT})\\s*(\\d{4})?`, 'g');
  for (const m of line.matchAll(monthRe)) {
    add({ at: m.index ?? 0, day: +m[1], month: MONTHS.get(m[2]) ?? 0, ...(m[3] ? { year: +m[3] } : {}) }, m[0].length);
  }
  // 12/7 or 12/7/2026 or 12.7.2026
  for (const m of line.matchAll(/(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?/g)) {
    const rawYear = m[3] ? +m[3] : undefined;
    const year = rawYear !== undefined && rawYear < 100 ? 2000 + rawYear : rawYear;
    add({ at: m.index ?? 0, day: +m[1], month: +m[2], ...(year ? { year } : {}) }, m[0].length);
  }
  return found.sort((a, b) => a.at - b.at);
}

/** "18 - 27 سبتمبر" says the month once; both days belong to it. */
function spreadSharedMonth(line: string): string {
  const re = new RegExp(`(\\d{1,2})\\s*[-–—]\\s*(\\d{1,2})(\\s*)(${MONTH_ALT})`, 'g');
  return line.replace(re, (_m, a, b, sp, mo) => `${a}${sp}${mo} - ${b}${sp}${mo}`);
}

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export interface ParseOptions {
  /** Year given to a date that names none, when nothing before it does either. */
  startYear?: number;
}

export function parseHistory(text: string, opts: ParseOptions = {}): ParseResult {
  const startYear = opts.startYear ?? 2026;
  const lines: ParsedLine[] = [];
  const periods: ParsedPeriod[] = [];
  let last: ISODate | null = null;

  text.split(/\r?\n/).forEach((raw, i) => {
    const lineNo = i + 1;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const folded = spreadSharedMonth(fold(trimmed));
    const kind = findKind(folded);
    if (!kind) {
      lines.push({ line: lineNo, raw: trimmed, error: 'مش عارف دي إقامة ولا إجازة: اكتب "إقامة" أو "إجازة" في السطر.' });
      return;
    }
    const tokens = readDates(folded);
    if (tokens.length < 2) {
      lines.push({ line: lineNo, raw: trimmed, kind, error: 'محتاج تاريخين، يوم البداية ويوم النهاية. مثال: إقامة 12 يوليو - 17 سبتمبر' });
      return;
    }
    const resolved: ISODate[] = [];
    for (const t of tokens.slice(0, 2)) {
      const prev = resolved.length ? resolved[resolved.length - 1] : last;
      let year = t.year;
      if (year === undefined) {
        year = prev ? Number(prev.slice(0, 4)) : startYear;
        let guess = iso(year, t.month, t.day);
        while (prev && guess < prev) {
          year += 1;
          guess = iso(year, t.month, t.day);
        }
      }
      if (!validDate(year, t.month, t.day)) {
        lines.push({ line: lineNo, raw: trimmed, kind, error: `التاريخ ${ltr(`${t.day}/${t.month}`)} مش موجود في الشهر ده.` });
        return;
      }
      resolved.push(iso(year, t.month, t.day));
    }
    const [start, end] = resolved;
    if (end < start) {
      lines.push({ line: lineNo, raw: trimmed, kind, start, end, error: 'النهاية قبل البداية.' });
      return;
    }
    last = end;
    lines.push({ line: lineNo, raw: trimmed, kind, start, end });
    periods.push({ kind, start, end });
  });

  return { lines, periods, understood: lines.every((l) => !l.error) };
}

/** The canonical line for a period, so a date fixed in the preview reads back the same way. */
export function lineFor(kind: Kind, start: ISODate, end: ISODate): string {
  const ar = (d: ISODate) => {
    const [y, m, day] = d.split('-').map(Number);
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return `${day} ${months[m - 1]} ${y}`;
  };
  return `${kind === 'stay' ? 'إقامة' : 'إجازة'} ${ar(start)} - ${ar(end)}`;
}
