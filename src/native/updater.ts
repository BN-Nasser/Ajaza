import { requireNativeModule, type EventSubscription } from 'expo-modules-core';

export interface NativeUpdateResult {
  ok: boolean;
  reason: string | null;
  reused: boolean;
  path: string | null;
}

interface ProgressEvent {
  phase: 'download' | 'verify' | 'install';
  bytes?: number;
  total?: number;
}

interface UpdaterApi {
  installUpdate(url: string, sha256: string, versionCode: number, fileName: string): Promise<NativeUpdateResult>;
  addListener(event: 'onUpdateProgress', listener: (e: ProgressEvent) => void): EventSubscription;
}

function load(): UpdaterApi | null {
  try {
    return requireNativeModule<UpdaterApi>('AjazaNative');
  } catch {
    return null;
  }
}

const api = load();

/** True when the native updater is in this build. An OTA that lands before the next APK is not. */
export function hasNativeUpdater(): boolean {
  return api !== null && typeof api.installUpdate === 'function';
}


/**
 * Download, verify and install through the Android side. The bytes never enter JavaScript:
 * the file streams to disk while the digest is updated, and the same thread checks the package,
 * the signing certificate and the version code before the installer opens.
 */
export async function installUpdateNative(
  url: string,
  sha256: string,
  versionCode: number,
  fileName: string,
  onProgress: (p: { phase: ProgressEvent['phase']; written: number; total: number }) => void,
): Promise<NativeUpdateResult> {
  if (!api) return { ok: false, reason: 'unavailable', reused: false, path: null };
  const sub = api.addListener('onUpdateProgress', (e) => {
    onProgress({ phase: e.phase, written: e.bytes ?? 0, total: e.total ?? 0 });
  });
  try {
    return await api.installUpdate(url, sha256, versionCode, fileName);
  } catch {
    return { ok: false, reason: 'download', reused: false, path: null };
  } finally {
    sub.remove();
  }
}
