import { requireNativeModule } from 'expo-modules-core';
import type { WidgetSchedule, CountdownPayload } from './widget.ts';

export interface PlacedWidget {
  id: number;
  design: string;
  /** The period colour he set for this widget, or null for the theme's. */
  colour?: string | null;
  /** The service colour he set for this widget, or null for the theme's. */
  serviceColour?: string | null;
  /** How much background it keeps: 0 solid, 4 none at all. */
  alpha?: number;
}

interface AjazaNativeApi {
  setWidget(payload: string): boolean;
  clearWidget(): boolean;
  showCountdown(title: string, body: string, targetAt: number): boolean;
  hideCountdown(): boolean;
  /** Ask the launcher to place one of the widgets. Returns false when it cannot be asked. */
  pinWidget(provider: string): boolean;
  openWidgetPicker(): boolean;
  pinResultAt(): number;
  /** The widgets actually on his home screen, with the colour he set for each. */
  listWidgets(): string;
  /** Set or clear the accent colour of one placed widget, by its id. */
  setWidgetColour(id: number, slot: string, colour: string): boolean;
  setWidgetAlpha(id: number, step: number): boolean;
}

/**
 * The native side (home screen widget and the live countdown). It is absent in
 * Expo Go, on the web and in tests, and everything here quietly does nothing then.
 */
function load(): AjazaNativeApi | null {
  try {
    return requireNativeModule<AjazaNativeApi>('AjazaNative');
  } catch {
    return null;
  }
}

const api = load();

export function hasNative(): boolean {
  return api !== null;
}

export function pushWidget(schedule: WidgetSchedule): void {
  try {
    api?.setWidget(JSON.stringify(schedule));
  } catch {
    // A widget that cannot be drawn is not worth a crash.
  }
}

export function pushCountdown(payload: CountdownPayload | null): void {
  try {
    if (payload) api?.showCountdown(payload.title, payload.body, payload.targetAt);
    else api?.hideCountdown();
  } catch {
    // Same here: the countdown is a nicety, the app is the product.
  }
}

export function pinWidget(provider: string): boolean {
  try {
    return api?.pinWidget(provider) ?? false;
  } catch {
    return false;
  }
}

export function openWidgetPicker(): boolean {
  try {
    return api?.openWidgetPicker() ?? false;
  } catch {
    return false;
  }
}

export function listWidgets(): PlacedWidget[] {
  try {
    const raw = api?.listWidgets();
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlacedWidget[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setWidgetColour(id: number, slot: 'period' | 'service', colour: string | null): void {
  try {
    api?.setWidgetColour(id, slot, colour ?? '');
  } catch {
    // A widget that cannot be recoloured is not worth a crash.
  }
}

export function setWidgetAlpha(id: number, step: number): void {
  try {
    api?.setWidgetAlpha(id, step);
  } catch {
    // Same here: a widget that cannot be faded is not worth a crash.
  }
}

/** When the launcher last confirmed a pin, in epoch ms, or 0 if it never did. */
export function pinResultAt(): number {
  try {
    return api?.pinResultAt() ?? 0;
  } catch {
    return 0;
  }
}
