import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

/** Write text to the app cache and hand it to the share sheet. Returns false when sharing is unavailable. */
export async function shareTextFile(name: string, content: string, mimeType: string, dialogTitle: string): Promise<boolean> {
  const uri = `${FS.cacheDirectory}${name}`;
  await FS.writeAsStringAsync(uri, content, { encoding: FS.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType, dialogTitle, UTI: mimeType });
  return true;
}
