/**
 * Which path an update should take. The native one needs the module and a published hash;
 * without either, the JavaScript path still works, slowly, which is better than not updating.
 * Kept apart from the module wrapper so it can be tested without a phone.
 */
export function shouldUseNative(hasModule: boolean, sha256: string | undefined): boolean {
  return hasModule && typeof sha256 === 'string' && /^[0-9a-f]{64}$/i.test(sha256);
}
