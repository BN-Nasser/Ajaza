import * as FS from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import type { UpdatePlatform } from './apk.ts';

/** A download that can be held and picked up again, with byte counts for the progress screen. */
export interface ResumableDownload {
  promise: Promise<string>;
  pause(): Promise<void>;
  resume(): Promise<void>;
}

export async function startApkDownload(
  url: string,
  name: string,
  onBytes: (written: number, total: number) => void,
): Promise<ResumableDownload> {
  const dest = `${FS.cacheDirectory}${name}`;
  await FS.deleteAsync(dest, { idempotent: true });
  const task = FS.createDownloadResumable(url, dest, {}, (d) => onBytes(d.totalBytesWritten, d.totalBytesExpectedToWrite));
  const promise = task.downloadAsync().then((res) => {
    if (!res || res.status !== 200) throw new Error('download');
    return res.uri;
  });
  return {
    promise,
    pause: async () => {
      await task.pauseAsync();
    },
    resume: async () => {
      await task.resumeAsync();
    },
  };
}

/** Android implementation. NOT RUN on a phone yet: needs the bisect to confirm these two modules install cleanly. */
export const androidPlatform: UpdatePlatform = {
  async download(url, name, onProgress) {
    const dest = `${FS.cacheDirectory}${name}`;
    await FS.deleteAsync(dest, { idempotent: true });
    const task = FS.createDownloadResumable(url, dest, {}, (d) => {
      if (d.totalBytesExpectedToWrite > 0) onProgress(d.totalBytesWritten / d.totalBytesExpectedToWrite);
    });
    const res = await task.downloadAsync();
    if (!res || res.status !== 200) throw new Error('download');
    return res.uri;
  },
  readBytes: (uri) => new File(uri).bytes(),
  remove: (uri) => FS.deleteAsync(uri, { idempotent: true }),
  async cached(name) {
    const info = await FS.getInfoAsync(`${FS.cacheDirectory}${name}`);
    return info.exists ? info.uri : null;
  },
  async install(uri) {
    const data = await FS.getContentUriAsync(uri);
    await IntentLauncher.startActivityAsync('android.intent.action.INSTALL_PACKAGE', {
      data,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      extra: { 'android.intent.extra.NOT_UNKNOWN_SOURCE': true },
    });
  },
  async installView(uri) {
    const data = await FS.getContentUriAsync(uri);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data,
      type: 'application/vnd.android.package-archive',
      flags: 1,
    });
  },
  async openInstallSettings() {
    await IntentLauncher.startActivityAsync('android.settings.MANAGE_UNKNOWN_APP_SOURCES', {
      data: 'package:com.bnnasser.ajaza',
    });
  },
};
