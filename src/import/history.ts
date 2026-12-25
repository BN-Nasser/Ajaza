import { lineFor } from './parse.ts';
import type { ParsedPeriod } from './parse.ts';

/**
 * His service as he dictated it on 20 December 2026, and confirmed. It is only the starting text
 * of the import box: he reads it, fixes anything wrong, and confirms. Nothing is applied from here
 * on its own, and no screen reads these dates for anything else.
 */
export const HIS_PERIODS: ParsedPeriod[] = [
  { kind: 'stay', start: '2026-07-12', end: '2026-09-17', name: 'مركز التدريب' },
  { kind: 'leave', start: '2026-09-18', end: '2026-09-27', name: 'إجازة مركز التدريب' },
  { kind: 'stay', start: '2026-09-28', end: '2026-10-23', name: 'الترحيل والتأهيل في القاعدة' },
  { kind: 'leave', start: '2026-10-24', end: '2026-11-02' },
  { kind: 'stay', start: '2026-11-03', end: '2026-11-18' },
  { kind: 'leave', start: '2026-11-19', end: '2026-12-02' },
  { kind: 'stay', start: '2026-12-03', end: '2026-12-19' },
  { kind: 'leave', start: '2026-12-20', end: '2027-01-03' },
];

/** The service frame he gave with the history. The import sets both of these. */
export const HIS_SERVICE_START = '2026-07-12';
export const HIS_SERVICE_END = '2027-09-01';

/** The box opens with this in it, so his job is to read and confirm, not to type eight periods. */
export const HIS_HISTORY_TEXT = HIS_PERIODS.map((p) => lineFor(p.kind, p.start, p.end)).join('\n');
