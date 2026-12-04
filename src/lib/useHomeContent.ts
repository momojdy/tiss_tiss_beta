import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchPublishedWantissContent, type PublishedWantissContent } from './wantissCms';
import { buildMarketHomeContent, type HomeContent } from './wantissHomeContent';

type Snapshot = { scope: string; marketId?: string; published: PublishedWantissContent };
/** Only public presentation is fetched. Never carry promotional eligibility across account/market changes. */
export function useHomeContent(scope = '', marketId?: string): HomeContent {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    let active = true, generation = 0;
    const refresh = async () => {
      const request = ++generation;
      try {
        const published = await fetchPublishedWantissContent('en');
        if (active && request === generation) setSnapshot({ scope, marketId, published });
      } catch {
        if (active && request === generation) setSnapshot(null);
      }
    };
    void refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 60000);
    return () => { active = false; subscription.remove(); clearInterval(timer); };
  }, [scope, marketId]);
  const published = snapshot?.scope === scope && snapshot.marketId === marketId ? snapshot.published : undefined;
  return buildMarketHomeContent(published?.content ?? [], published?.assets ?? [], marketId);
}
