import { sha256Hex } from './sha256.ts';
import type { UpdateInfo } from './check.ts';

/** The phone side of an update, kept behind an interface so the flow can be tested without a phone. */
export interface UpdatePlatform {
  /** Download to the app cache; report 0..1 while it runs. Returns the local file URI. */
  download(url: string, name: string, onProgress: (p: number) => void): Promise<string>;
  readBytes(uri: string): Promise<Uint8Array>;
  remove(uri: string): Promise<void>;
  /** Hand the file to Android's package installer. */
  install(uri: string): Promise<void>;
  /** Path of an earlier download of the same file, when it is still in the cache. */
  cached?(name: string): Promise<string | null>;
  /** Second-chance install through ACTION_VIEW for devices that refuse INSTALL_PACKAGE. */
  installView?(uri: string): Promise<void>;
  /** Open the system screen where the user allows this app to install APKs. */
  openInstallSettings?(): Promise<void>;
}

export type ApplyResult =
  | { ok: true }
  | { ok: false; reason: 'download' | 'size' | 'checksum' | 'noChecksum' | 'install' };

/** Download, verify, then open the installer. A file that fails any check is deleted and never installed. */
export async function applyUpdate(
  info: UpdateInfo,
  p: UpdatePlatform,
  onProgress: (v: number) => void,
  onVerifying: () => void = () => {},
): Promise<ApplyResult> {
  if (!info.sha256) return { ok: false, reason: 'noChecksum' };
  const name = `ajaza-${info.versionName}.apk`;
  let uri: string | null = p.cached ? await p.cached(name).catch(() => null) : null;
  if (!uri) {
    try {
      uri = await p.download(info.apkUrl, name, onProgress);
    } catch {
      return { ok: false, reason: 'download' };
    }
  } else {
    onProgress(1);
  }
  return verifyAndInstall(info, uri, p, onVerifying);
}

/**
 * Check a downloaded file against the manifest, then hand it to the installer.
 * Split out so the update screen can drive the download itself (pause, resume) and still
 * get the same checks at the end. A file that fails a check is deleted and never installed.
 */
export async function verifyAndInstall(
  info: UpdateInfo,
  uri: string,
  p: UpdatePlatform,
  onVerifying: () => void = () => {},
): Promise<ApplyResult> {
  if (!info.sha256) return { ok: false, reason: 'noChecksum' };
  try {
    onVerifying();
    const bytes = await p.readBytes(uri);
    if (info.size && bytes.length !== info.size) throw Object.assign(new Error('size'), { code: 'size' });
    if (sha256Hex(bytes) !== info.sha256) throw Object.assign(new Error('sum'), { code: 'checksum' });
  } catch (e) {
    await p.remove(uri).catch(() => {});
    const code = (e as { code?: string }).code;
    return { ok: false, reason: code === 'size' ? 'size' : code === 'checksum' ? 'checksum' : 'download' };
  }
  try {
    await p.install(uri);
    return { ok: true };
  } catch {
    if (p.installView) {
      try {
        await p.installView(uri);
        return { ok: true };
      } catch {
        /* fall through */
      }
    }
    return { ok: false, reason: 'install' };
  }
}
