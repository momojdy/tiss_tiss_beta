import * as Location from 'expo-location';

/**
 * Read a country hint once, using only already-granted foreground permission.
 * No permission prompt, address storage, background tracking or external IP lookup.
 * Native one-shot location requests cannot always be cancelled; ignore late results.
 */
export async function detectShoppingCountry(signal: AbortSignal, timeoutMs = 6000): Promise<string | undefined> {
  if (signal.aborted) return undefined;
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  const live = () => active && !signal.aborted;
  const cancelled = new Promise<undefined>(resolve => {
    abort = () => { active = false; resolve(undefined); };
    signal.addEventListener('abort', abort, { once: true });
    timer = setTimeout(abort, timeoutMs);
  });
  const locate = async (): Promise<string | undefined> => {
    try {
      const permission = await Location.getForegroundPermissionsAsync();
      if (!live() || permission.status !== 'granted') return undefined;
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest, mayShowUserSettingsDialog: false });
      if (!live()) return undefined;
      const { latitude, longitude } = position.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
      const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (!live()) return undefined;
      const country = addresses[0]?.isoCountryCode?.trim().toUpperCase();
      return country && /^[A-Z]{2}$/.test(country) ? country : undefined;
    } catch {
      return undefined;
    }
  };
  try {
    return await Promise.race([locate(), cancelled]);
  } finally {
    active = false;
    if (timer !== undefined) clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
