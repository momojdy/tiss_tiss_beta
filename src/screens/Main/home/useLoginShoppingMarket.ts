import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../../../lib/supabase';
import { readMarketCountries, startMarketRead } from './MarketCatalogue';
import { detectShoppingCountry } from './MarketDeviceCountry';
import { readPreferredMarket, savePreferredMarket } from './MarketPreference';
import { resolveDefaultMarket, type LoginMarketContext } from './MarketSelection';

const LOADING: LoginMarketContext = { status: 'loading' };
type OwnedMarket = { owner: string; userId: string; context: LoginMarketContext };

/** Account manual preference wins; physical country/Haïti initialize unsaved accounts only. */
export function useLoginShoppingMarket(owner: string | null, buyer: boolean, userId?: string) {
  const current = useRef<OwnedMarket | null>(null);
  const saving = useRef<{ owner: string } | null>(null);
  const [record, setRecord] = useState<OwnedMarket | null>(null);
  const [attempt, setAttempt] = useState(0);
  const publish = useCallback((next: OwnedMarket | null) => {
    current.current = next;
    setRecord(next);
  }, []);
  useEffect(() => {
    if (!owner || !userId) { publish(null); return; }
    if (!buyer) return;
    if (current.current?.owner === owner && current.current.context.status === 'ready') return;
    publish({ owner, userId, context: { status: 'loading', scope: owner } });
    let detectedCountryCode: string | undefined;
    let saved: string | undefined;
    const deadline = Date.now() + 10000;
    return startMarketRead(async signal => {
      const [data, preference] = await Promise.all([
        readMarketCountries(supabase, signal),
        readPreferredMarket(supabase, userId, signal),
      ]);
      saved = preference;
      if (!saved && !signal.aborted) {
        // Slow account reads must not let location exhaust startup and turn an
        // unavailable physical hint into a preference-load failure.
        const budget = Math.min(6000, Math.max(0, deadline - Date.now() - 100));
        if (budget > 0) detectedCountryCode = await detectShoppingCountry(signal, budget);
      }
      return data;
    }, data => {
      if (data.status === 'loading' || current.current?.owner !== owner) return;
      if (data.status !== 'ready') {
        publish({ owner, userId, context: { status: 'error', scope: owner } });
        return;
      }
      // A delisted saved preference requires a new explicit choice, never a silent fallback.
      const market = saved ? data.countries.find(country => country.marketId === saved) : resolveDefaultMarket(data.countries, detectedCountryCode);
      publish({ owner, userId, context: { status: 'ready', scope: owner, detectedCountryCode, marketId: market?.marketId, confirmedMarketId: saved } });
    });
  }, [owner, userId, buyer, publish, attempt]);

  // Reconcile active sessions with the authoritative account row. Polling also
  // recovers after reconnect without requiring a Realtime publication change.
  useEffect(() => {
    if (!owner || !userId || !buyer) return;
    let active = true;
    let pending: AbortController | undefined;
    const refresh = async () => {
      const entry = current.current;
      if (!active || pending || saving.current || entry?.owner !== owner ||
          entry.userId !== userId || entry.context.status !== 'ready') return;
      const controller = new AbortController();
      pending = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const [data, saved] = await Promise.all([
          readMarketCountries(supabase, controller.signal),
          readPreferredMarket(supabase, userId, controller.signal),
        ]);
        if (!active || controller.signal.aborted || saving.current ||
            current.current !== entry || data.status !== 'ready') return;
        const market = saved ? data.countries.find(country => country.marketId === saved)
          : resolveDefaultMarket(data.countries, entry.context.detectedCountryCode);
        if (saved !== entry.context.confirmedMarketId || market?.marketId !== entry.context.marketId) {
          publish({ ...entry, context: { ...entry.context, confirmedMarketId: saved, marketId: market?.marketId } });
        }
      } catch { /* Retain acknowledged state; next refresh retries. */ }
      finally { clearTimeout(timeout); if (pending === controller) pending = undefined; }
    };
    const timer = setInterval(() => { void refresh(); }, 5000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); pending?.abort(); };
  }, [owner, userId, buyer, publish]);

  const confirm = useCallback(async (marketId: string, signal: AbortSignal) => {
    const entry = current.current;
    if (!owner || !buyer || !userId || entry?.owner !== owner || entry.userId !== userId || entry.context.status !== 'ready' || saving.current?.owner === owner || signal.aborted) throw new Error('Shopping country unavailable');
    const operation = { owner };
    saving.current = operation;
    try {
      await savePreferredMarket(supabase, userId, marketId, signal);
      if (signal.aborted || current.current?.owner !== owner) throw new Error('Shopping country unavailable');
      publish({ ...entry, context: { ...entry.context, marketId, confirmedMarketId: marketId } });
    } finally {
      if (saving.current === operation) saving.current = null;
    }
  }, [owner, userId, buyer, publish]);
  const retry = useCallback(() => {
    if (current.current?.owner === owner && current.current.context.status === 'error') setAttempt(value => value + 1);
  }, [owner]);

  // Never expose another login's selection, including the render before effect cleanup.
  const market = owner && record?.owner === owner ? record.context : LOADING;
  return { market, confirm, retry };
}
