import { requireNativeModule } from 'expo-modules-core';
import type { WidgetSchedule, CountdownPayload } from './widget.ts';

interface AjazaNativeApi {
  setWidget(payload: string): boolean;
  clearWidget(): boolean;
  showCountdown(title: string, body: string, targetAt: number): boolean;
  hideCountdown(): boolean;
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
