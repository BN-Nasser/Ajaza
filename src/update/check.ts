export interface UpdateInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes?: string;
  /** Lowercase hex SHA-256 of the APK. The installer refuses a download that does not match. */
  sha256?: string;
  size?: number;
}

/** Validates the manifest published in Ajaza. Returns null for anything unexpected. */
export function parseManifest(raw: unknown): UpdateInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Number.isInteger(r.versionCode) || (r.versionCode as number) < 1) return null;
  if (typeof r.versionName !== 'string' || typeof r.apkUrl !== 'string') return null;
  // Only the project's own releases are accepted as a download source.
  if (!r.apkUrl.startsWith('https://github.com/BN-Nasser/Ajaza/releases/download/')) return null;
  return {
    versionCode: r.versionCode as number,
    versionName: r.versionName,
    apkUrl: r.apkUrl,
    notes: typeof r.notes === 'string' ? r.notes : undefined,
    sha256: typeof r.sha256 === 'string' && /^[0-9a-f]{64}$/.test(r.sha256.toLowerCase()) ? r.sha256.toLowerCase() : undefined,
    size: Number.isInteger(r.size) && (r.size as number) > 0 ? (r.size as number) : undefined,
  };
}

export const isNewer = (info: UpdateInfo, current: number) => info.versionCode > current;

export async function fetchUpdate(
  url: string,
  current: number,
  fetcher: (u: string) => Promise<{ ok: boolean; json(): Promise<unknown> }> = fetch as never,
): Promise<UpdateInfo | null> {
  try {
    const res = await fetcher(url);
    if (!res.ok) return null;
    const info = parseManifest(await res.json());
    return info && isNewer(info, current) ? info : null;
  } catch {
    return null;
  }
}

/** Latest published version, newer or not. Null when it cannot be read. */
/**
 * The manifest URL with a stamp that makes it a different URL every time. raw.githubusercontent
 * serves it with a five-minute cache, so without this an app can be told about a release that has
 * already been superseded - and, worse, can be offered a build older than the one installed.
 */
export function freshManifestUrl(url: string, stamp: number = Date.now()): string {
  return `${url}${url.includes('?') ? '&' : '?'}t=${stamp}`;
}

const noStore = { cache: 'no-store' as const, headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } };

export async function fetchLatest(
  url: string,
  fetcher: (u: string) => Promise<{ ok: boolean; json(): Promise<unknown> }> = ((u: string) => fetch(u, noStore)) as never,
): Promise<UpdateInfo | null> {
  try {
    const res = await fetcher(freshManifestUrl(url));
    return res.ok ? parseManifest(await res.json()) : null;
  } catch {
    return null;
  }
}
