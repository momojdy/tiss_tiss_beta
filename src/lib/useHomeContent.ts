import {useWantissLanguage} from './wantissLanguage';
import {DEFAULT_HOME_COPY,HOME_CONTENT_KEY} from './wantissHomeContent';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchPublishedWantissContent, type PublishedWantissContent } from './wantissCms';
import { buildMarketHomeContent, DEFAULT_CHANNEL_ORDER, type HomeContent } from './wantissHomeContent';

type PresentationStatus='loading'|'ready'|'error'|'refreshing';
type Snapshot = { locale:string; scope: string; marketId?: string; published?: PublishedWantissContent; status:PresentationStatus };
export type HomePresentation=HomeContent & {presentationStatus:PresentationStatus;retryPresentation:()=>void};
/** Public presentation only; cancel old scope reads and bound freshness failures. */
export function useHomeContent(scope = '', marketId?: string, offline=false): HomePresentation {
  const {locale,t}=useWantissLanguage();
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
      setSnapshot(previous=>previous?.locale===locale&&previous.scope===scope&&previous.marketId===marketId&&previous.published?{...previous,status:'refreshing'}:{locale,scope,marketId,status:'loading'});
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
        setSnapshot({ locale, scope, marketId, published, status:published?'ready':'error' });
      };
      pending = task;
      // A stalled public endpoint must not keep old promotional claims indefinitely.
      const timer = setTimeout(() => { finish(); controller.abort(); }, 10000);
      // English remains the authoritative source for market targeting and assets.
      // Localized CMS records may override interface copy only, never eligibility or routing.
      void fetchPublishedWantissContent('en',controller.signal).then(async english=>{
        if(locale==='en')return finish(english);
        const translated=await fetchPublishedWantissContent(locale,controller.signal).catch(()=>undefined);
        const source=translated?.content.filter(row=>row.content_key===HOME_CONTENT_KEY&&row.locale===locale).sort((a,b)=>b.version-a.version)[0];
        if(!source)return finish(english);
        const target=english.content.filter(row=>row.content_key===HOME_CONTENT_KEY).sort((a,b)=>b.version-a.version)[0];
        if(!target)return finish(english);
        const payload={...target.payload};
        for(const key of Object.keys(DEFAULT_HOME_COPY)){
          if(!/^(tab_|nav_|market_(title|loading|error|unavailable|empty|cancel|close|confirm|saving|save_error|preference_error|retry)$|search_|categories_label$|home_state_|home_discovery_)/.test(key))continue;
          const value=source.payload[key];
          if(typeof value==='string'&&value.trim())payload[key]=value;
        }
        finish({...english,content:english.content.map(row=>row===target?{...row,payload}:row)});
      },()=>finish());
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      if (foreground) refresh();
      else pending?.cancel();
    });
    const timer = setInterval(refresh, 60000);
    return () => { active = false; subscription.remove(); clearInterval(timer); pending?.cancel(); };
  }, [scope, marketId, offline, revision, locale]);
  const current = !offline&&snapshot?.locale===locale&&snapshot.scope === scope && snapshot.marketId === marketId ? snapshot : undefined;
  const published=current?.published;
  const content=buildMarketHomeContent(published?.content ?? [], published?.assets ?? [], marketId);
  const copy={...content.copy};
  for(const key of Object.keys(copy))if(/^(tab_|nav_|market_|search_|categories_label$|home_state_|home_discovery_)/.test(key)&&copy[key]===DEFAULT_HOME_COPY[key])copy[key]=t(copy[key]);
  return {...content,copy:{...copy,channel_order:published?content.copy.channel_order:lastChannelOrder},presentationStatus:current?.status??'loading',retryPresentation:()=>setRevision(v=>v+1)};
}
