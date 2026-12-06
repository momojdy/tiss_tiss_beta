import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { goodiesDiscoveryRpc } from './goodiesDiscoveryRpc';
import { readStayzDiscovery, type StayzListingPage } from './homeStayzDiscovery';
import type { ListingEntry } from './homeListingContract';

type Options = {
  marketId?: string;
  enabled: boolean;
  scope?: string;
  query?: string;
  onOpen?: (id: string) => void;
};

export function useStayzDiscovery({ marketId, enabled, scope, query, onOpen }: Options) {
  const [active, setActive] = useState(AppState.currentState !== 'inactive' && AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  const identity = JSON.stringify([scope, marketId, query, enabled, active]);
  const [pagination, setPagination] = useState<{ identity: string; after?: string }>();
  const after = pagination?.identity === identity ? pagination.after : undefined;
  const key = JSON.stringify([identity, after]);
  const [value, setValue] = useState<{ key: string; page?: StayzListingPage }>();
  const [retry, setRetry] = useState(0);
  const [opening, setOpening] = useState(false);
  const [routeError, setRouteError] = useState(false);
  const pendingRoute = useRef<AbortController | null>(null);
  const currentKey = useRef(key);
  const surface = query === undefined ? 'discover' : 'search';

  useLayoutEffect(() => {
    currentKey.current = key;
    setOpening(false);
    setRouteError(false);
    return () => { pendingRoute.current?.abort(); pendingRoute.current = null; };
  }, [key]);

  useEffect(() => {
    if (!marketId || !scope || !enabled || !active) return;
    const controller = new AbortController();
    let renew: ReturnType<typeof setTimeout> | undefined;
    let expire: ReturnType<typeof setTimeout> | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      deadline = setTimeout(() => { controller.abort(); setValue({ key }); }, 8500);
      try {
        const page = await readStayzDiscovery(goodiesDiscoveryRpc, { marketId, surface, query, after }, controller.signal);
        if (controller.signal.aborted) return;
        clearTimeout(expire);
        setValue({ key, page });
        const remaining = page.until - performance.now();
        if (page.entries.length || page.next) {
          expire = setTimeout(() => setValue({ key }), Math.max(0, remaining));
          renew = setTimeout(() => void load(), Math.max(200, remaining * 0.6));
        }
      } catch (error) {
        const code = error instanceof Error ? error.message
          : error && typeof error === 'object' && 'code' in error ? error.code : undefined;
        if (!controller.signal.aborted && (code === 'UNAVAILABLE' || code === 'CONTEXT_CHANGED' || code === 'FORBIDDEN' || code === 'AUTH_REQUIRED')) {
          clearTimeout(expire);
          setValue({ key });
        }
      } finally {
        clearTimeout(deadline);
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(renew);
      clearTimeout(expire);
      clearTimeout(deadline);
    };
  }, [marketId, scope, enabled, active, surface, query, after, key, retry]);

  const page = enabled && active && value?.key === key && value.page && value.page.until > performance.now() ? value.page : undefined;
  const open = async (entry: ListingEntry) => {
    if (currentKey.current !== key || !page || !marketId || !onOpen || page.until <= performance.now()
      || pendingRoute.current || !page.entries.includes(entry)) return;
    const controller = new AbortController();
    pendingRoute.current = controller;
    const timer = setTimeout(() => controller.abort(), 8500);
    setOpening(true);
    setRouteError(false);
    try {
      await readStayzDiscovery(goodiesDiscoveryRpc, { marketId, surface }, controller.signal, {
        id: entry.listing.ref.sourceId, sourceRevision: entry.listing.sourceRevision, contextRevision: page.contextRevision,
      });
      if (!controller.signal.aborted) onOpen(entry.listing.ref.sourceId);
    } catch {
      if (!controller.signal.aborted) {
        setValue({ key });
        setRouteError(true);
        setRetry(n => n + 1);
      }
    } finally {
      clearTimeout(timer);
      if (pendingRoute.current === controller) {
        pendingRoute.current = null;
        setOpening(false);
        if (controller.signal.aborted) setRouteError(true);
      }
    }
  };
  return {
    page, hasPrevious: !!after, opening, routeError, open,
    next: () => { if (page?.next) setPagination({ identity, after: page.next }); },
    first: () => setPagination(undefined),
  };
}
