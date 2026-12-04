import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchPublishedWantissContent, type PublishedWantissContent } from './wantissCms';
import { buildMarketHomeContent, DEFAULT_CHANNEL_ORDER, type HomeContent } from './wantissHomeContent';

type PresentationStatus='loading'|'ready'|'error'|'refreshing';
type Snapshot = { scope: string; marketId?: string; published?: PublishedWantissContent; status:PresentationStatus };
export type HomePresentation=HomeContent & {presentationStatus:PresentationStatus;retryPresentation:()=>void};
/** Public presentation only; cancel old scope reads and bound freshness failures. */
export function useHomeContent(scope = '', marketId?: string, offline=false): HomePresentation {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // Public navigation preferences only; do not retain stale promotional payloads.
  const [lastChannelOrder,setLastChannelOrder]=useState(DEFAULT_CHANNEL_ORDER);
  const [revision,setRevision]=useState(0);
  useEffect(() => {
    if(offline){setSnapshot(null);return;}
    let active = true;
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let pending: { cancel: () => void } | undefined;
    const refresh = () => {
      if (!active || !foreground) return;
      pending?.cancel();
      setSnapshot(previous=>previous?.scope===scope&&previous.marketId===marketId&&previous.published?{...previous,status:'refreshing'}:{scope,marketId,status:'loading'});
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
        if(published)setLastChannelOrder(buildMarketHomeContent(published.content,published.assets,marketId).copy.channel_order);
        setSnapshot({ scope, marketId, published, status:published?'ready':'error' });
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
  }, [scope, marketId, offline, revision]);
  const current = !offline&&snapshot?.scope === scope && snapshot.marketId === marketId ? snapshot : undefined;
  const published=current?.published;
  const content=buildMarketHomeContent(published?.content ?? [], published?.assets ?? [], marketId);
  return {...content,copy:{...content.copy,channel_order:published?content.copy.channel_order:lastChannelOrder},presentationStatus:current?.status??'loading',retryPresentation:()=>setRevision(v=>v+1)};
}
