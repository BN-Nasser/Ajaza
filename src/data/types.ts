import type { ISODate } from '../engine/dates.ts';
import type { Pass, Period, Settings } from '../engine/cycle.ts';
import type { Numerals } from '../num.ts';
import { DEFAULT_APPEARANCE, type Appearance } from '../theme/appearance.ts';
import type { Phrase } from '../quotes/pool.ts';

export type Lang = 'ar' | 'en';

export interface AppData {
  version: 1;
  lang: Lang;
  /** Null until the user enters the service dates on first run. */
  settings: Settings | null;
  /** Real, user-edited periods in date order. The last one may be running (no end). */
  log: Period[];
  /** Short passes that sit outside the rotation. */
  passes: Pass[];
  /** Digits used across the app. */
  numerals: Numerals;
  /** Reminders on or off. */
  notify: boolean;
  /** The optional weekly "days left" ping. Off unless the user asks for it. */
  weeklyPing: boolean;
  /** A pinned notification counting down to the last day of the current period. */
  countdown: boolean;
  /** Day of the last backup the user made, for the nudge. */
  backupAt?: ISODate;
  /** How the app is drawn: mode, accent and text size. */
  appearance: Appearance;
  /** Bumped when the shipped default changes, so an existing choice is moved once and then left alone. */
  appearanceV?: number;
  /** Lines he wrote himself. Kept from older files so nothing he wrote is lost on upgrade. */
  userQuotes?: string[];
  /** The pool of lines the app draws from: his own, and the ones it ships, each with an id. */
  phrases?: Phrase[];
  /** Which version of the shipped list he already has, so a new one is merged once. */
  phrasesSeeded?: number;
  /** The folder he picked for the weekly backup, as a SAF URI. */
  backupDir?: string;
  /** Which record corrections have been written, so none of them runs twice. */
  recordV?: number;
  /** The last published build he has been shown the update card for, so it appears once. */
  updateSeenV?: number;
  /** The record as it stood before the last correction, so he can go back to it. */
  recordBackup?: { startDate: ISODate; log: Period[]; at: ISODate };
  /** The settings tab he was last on, so settings opens where he left it. */
  settingsTab?: 'service' | 'look' | 'phrases' | 'notify' | 'data' | 'updates' | 'about';
}

export const EMPTY_DATA: AppData = {
  version: 1,
  lang: 'ar',
  settings: null,
  log: [],
  passes: [],
  numerals: 'latin',
  notify: true,
  weeklyPing: false,
  countdown: true,
  appearance: DEFAULT_APPEARANCE,
};

export type { ISODate, Numerals, Pass, Period, Settings };
export type { Appearance };
export type { Phrase };
