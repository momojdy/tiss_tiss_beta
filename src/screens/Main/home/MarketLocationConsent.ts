import * as Location from 'expo-location';
import { detectShoppingCountry } from './MarketDeviceCountry';
import type { MarketLocationResult } from './MarketEntryNotice';

let permissionPending = false;
/** Called only by the explicit selector action. Login still never prompts. */
export async function requestShoppingCountry(signal: AbortSignal, timeoutMs = 20000): Promise<MarketLocationResult> {
  const unavailable = {status:'unavailable'} as const;
  if (signal.aborted || permissionPending) return unavailable;
  let active = true;
  let cancel!: () => void;
  const cancelled = new Promise<MarketLocationResult>(resolve => { cancel = () => { active = false; resolve(unavailable); }; });
  const timer = setTimeout(cancel, timeoutMs);
  signal.addEventListener('abort', cancel, {once:true});
  const local = new AbortController();
  const work = async (): Promise<MarketLocationResult> => {
    permissionPending = true;
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!active || signal.aborted) return unavailable;
      if (permission.status !== 'granted' && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
      if (!active || signal.aborted) return unavailable;
      if (permission.status !== 'granted') return {status:'denied'};
    } catch { return unavailable; }
    finally { permissionPending = false; }
    if (!active || signal.aborted) return unavailable;
    const countryCode = await detectShoppingCountry(local.signal);
    return countryCode && active && !signal.aborted ? {status:'found',countryCode} : unavailable;
  };
  try { return await Promise.race([work(),cancelled]); }
  finally { active = false; local.abort(); clearTimeout(timer); signal.removeEventListener('abort',cancel); }
}
