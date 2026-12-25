import { EMPTY_DATA, type AppData } from './types.ts';

/**
 * The state a fresh install starts with: his own data, exported from the phone on 2026-12-24
 * (six periods, 15/15 rotation, Arabic, latin digits, reminders on, the leave that started
 * 2026-12-20 still running). It only ever seeds an empty store: anything already on the device
 * wins, so an update or a restore never loses a period.
 */
export const DEFAULT_DATA: AppData = {
  version: 1,
  lang: 'ar',
  settings: { startDate: '2026-07-16', endDate: '2027-09-01', stayDays: 15, leaveDays: 15 },
  log: [
    { kind: 'stay', start: '2026-07-16', end: '2026-10-01' },
    { kind: 'leave', start: '2026-10-02', end: '2026-10-11' },
    { kind: 'stay', start: '2026-10-12', end: '2026-11-06' },
    { kind: 'leave', start: '2026-11-07', end: '2026-12-02' },
    { kind: 'stay', start: '2026-12-03', end: '2026-12-19' },
    { kind: 'leave', start: '2026-12-20' },
  ],
  passes: [],
  numerals: 'latin',
  notify: true,
  weeklyPing: false,
  countdown: true,
  backupAt: '2026-12-24',
  appearance: EMPTY_DATA.appearance,
};
