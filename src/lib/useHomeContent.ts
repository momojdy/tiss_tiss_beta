import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchPublishedWantissContent, type PublishedWantissContent } from './wantissCms';
import { buildMarketHomeContent, type HomeContent } from './wantissHomeContent';

type Snapshot = { scope: string; marketId?: string; published: PublishedWantissContent };
/** Public presentation only; cancel old scope reads and bound freshness failures. */
export function useHomeContent(scope = '', marketId?: string): HomeContent {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    let active = true;
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let pending: { cancel: () => void } | undefined;
    const refresh = () => {
      if (!active || !foreground) return;
      pending?.cancel();
      const controller = new AbortController();
      const task = { cancel: () => {
        clearTimeout(timer);
        controller.abort();
        if (pending === task) pending = undefined;
      } };
      const finish = (published?: PublishedWantissContent) => {
        if (!active || pending !== task) return;
        clearTimeout(timer);
        pending = undefined;
        setSnapshot(published ? { scope, marketId, published } : null);
      };
      pending = task;
      // A stalled public endpoint must not keep old promotional claims indefinitely.
      const timer = setTimeout(() => { finish(); controller.abort(); }, 10000);
      void fetchPublishedWantissContent('en', controller.signal).then(finish, () => finish());
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      if (foreground) refresh();
      else pending?.cancel();
    });
    const timer = setInterval(refresh, 60000);
    return () => { active = false; subscription.remove(); clearInterval(timer); pending?.cancel(); };
  }, [scope, marketId]);
  const published = snapshot?.scope === scope && snapshot.marketId === marketId ? snapshot.published : undefined;
  return buildMarketHomeContent(published?.content ?? [], published?.assets ?? [], marketId);
}
