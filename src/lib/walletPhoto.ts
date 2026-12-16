// The Wallet can suppress the current shared photo without changing the profile
// or its storage object. A replacement shared photo has a new URL.
export function walletPhotoUrl(sharedPhoto: string | null | undefined, hiddenPhoto: unknown): string | null {
  const current = sharedPhoto?.trim() || null;
  return current && typeof hiddenPhoto === 'string' && current === hiddenPhoto.trim() ? null : current;
}
