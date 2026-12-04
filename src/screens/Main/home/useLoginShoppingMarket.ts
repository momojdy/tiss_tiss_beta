import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { readMarketCountries, startMarketRead } from './MarketCatalogue';
import { detectShoppingCountry } from './MarketDeviceCountry';
import { resolveDefaultMarket, type LoginMarketContext } from './MarketSelection';
import type { MarketCountryData } from './MarketEntryNotice';

const LOADING: LoginMarketContext = { status: 'loading' };
type OwnedMarket = { owner: string; context: LoginMarketContext };

/** One login-scoped choice, kept in memory across Home navigation. No saved preference. */
export function useLoginShoppingMarket(owner: string | null, buyer: boolean) {
  const current = useRef<OwnedMarket | null>(null);
  const [record, setRecord] = useState<OwnedMarket | null>(null);
  const publish = useCallback((next: OwnedMarket | null) => {
    current.current = next;
    setRecord(next);
  }, []);
  useEffect(() => {
    if (!owner) {
      publish(null);
      return;
    }
    if (!buyer) return;
    if (current.current?.owner === owner && current.current.context.status === 'ready') return;
    publish({ owner, context: LOADING });
    let detectedCountryCode: string | undefined;
    return startMarketRead(async signal => {
      const [data] = await Promise.all([
        readMarketCountries(supabase, signal).catch((): MarketCountryData => ({ status: 'error' })),
        detectShoppingCountry(signal).then(code => { detectedCountryCode = code; }),
      ]);
      return data;
    }, data => {
      if (data.status === 'loading' || current.current?.owner !== owner) return;
      const market = data.status === 'ready' ? resolveDefaultMarket(data.countries, detectedCountryCode) : undefined;
      publish({ owner, context: { status: 'ready', detectedCountryCode, marketId: market?.marketId } });
    });
  }, [owner, buyer, publish]);

  const confirm = useCallback((marketId: string) => {
    const entry = current.current;
    if (!owner || !buyer || entry?.owner !== owner || entry.context.status !== 'ready') return;
    publish({ owner, context: { ...entry.context, marketId, confirmedMarketId: marketId } });
  }, [owner, buyer, publish]);

  // Never expose another login's selection, including the render before effect cleanup.
  const market = owner && record?.owner === owner ? record.context : LOADING;
  return { market, confirm };
}
