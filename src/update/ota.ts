import * as Updates from 'expo-updates';

/**
 * The over-the-air side of updates, which only exists in a build that was compiled with
 * expo-updates in it. A build without it (every release up to 0.3.2) answers `supported: false`
 * and the app falls back to the full APK path.
 */
export interface OtaStatus {
  supported: boolean;
  /** EAS Update channel baked into the build, e.g. "preview". */
  channel: string | null;
  /** Must match the runtimeVersion the update was published with, or it will not be taken. */
  runtime: string | null;
  /** True while running the bundle that shipped inside the APK. */
  embedded: boolean;
  updateId: string | null;
  createdAt: string | null;
}

type AnyUpdates = Record<string, unknown>;

const u = Updates as unknown as AnyUpdates;

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

export function otaStatus(): OtaStatus {
  const enabled = u.isEnabled === true;
  return {
    supported: enabled,
    channel: str(u.channel),
    runtime: str(u.runtimeVersion),
    embedded: u.isEmbeddedLaunch === true,
    updateId: str(u.updateId),
    createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : str(u.createdAt),
  };
}

export interface OtaCheck {
  available: boolean;
  id?: string;
  createdAt?: string;
}

/** Asks the update server whether a bundle exists for this channel and runtime. */
export async function otaCheck(): Promise<OtaCheck> {
  if (u.isEnabled !== true) return { available: false };
  try {
    const r = (await Updates.checkForUpdateAsync()) as { isAvailable?: boolean; manifest?: { id?: string; createdAt?: string } | null };
    if (!r?.isAvailable) return { available: false };
    return { available: true, id: r.manifest?.id, createdAt: r.manifest?.createdAt };
  } catch {
    return { available: false };
  }
}

/** Downloads the new bundle. It is applied on the next launch, or right away with otaApply. */
export async function otaFetch(): Promise<boolean> {
  if (u.isEnabled !== true) return false;
  try {
    const r = (await Updates.fetchUpdateAsync()) as { isNew?: boolean };
    return r?.isNew === true;
  } catch {
    return false;
  }
}

/** Restarts the app into the downloaded bundle. */
export async function otaApply(): Promise<void> {
  await Updates.reloadAsync();
}
