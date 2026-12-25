/**
 * Whether the home screen should say a new version is out.
 *
 * Once per version: the moment he taps later, that build's code is remembered and the card does
 * not come back for it - but a newer one still does. It is the update screen's own check that
 * feeds this, so there is one path, not two.
 */
export function shouldOfferUpdate(state: string, publishedCode: number | null, seenCode: number | undefined): boolean {
  if (state !== 'available') return false;
  if (publishedCode === null || !Number.isInteger(publishedCode)) return false;
  return publishedCode > (seenCode ?? 0);
}
