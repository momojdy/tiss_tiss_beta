import {useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../lib/supabase';
import {wantissLanguageStore} from '../../lib/wantissLanguage';
import {wantissLocale} from '../../lib/locales';
import {fetchPublishedWantissContent} from '../../lib/wantissCms';
import {KONSOLISS_COPY_DEFAULTS,konsolissLocaleDefaults,type KonsolissCopy} from './cms/catalog';
import {resolveHomepage} from './cms/model';
export {KONSOLISS_CONTENT_KEY,KONSOLISS_COPY_DEFAULTS,type KonsolissCopy} from './cms/catalog';

// RealtimeClient reuses an existing channel by topic. Each effect owns its own
// unique topic, including rapid remounts before asynchronous unsubscribe completes.
const copyChannelNamespace=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let copyChannelSequence=0;

export function useKonsolissHomepageContent(){
 const [state,setState]=useState({copy:{...KONSOLISS_COPY_DEFAULTS},images:{} as Record<string,string>,accountId:null as string|null,locale:'en',status:'loading' as 'loading'|'ready'|'unavailable'});
 const generation=useRef(0);
 useEffect(()=>{
  let hydratedLocale:string|null=null;let active=true;let owner:string|null|undefined;let scheduled:ReturnType<typeof setTimeout>|undefined;
  let inflight:AbortController|undefined;
  const load=async()=>{
   if(!active)return;
   inflight?.abort();
   const controller=new AbortController();
   inflight=controller;
   const {signal}=controller;
   const request=++generation.current;
   try{
    const auth=await supabase.auth.getUser();if(auth.error)throw auth.error;
    if(!active||request!==generation.current)return;
    owner=auth.data.user?.id??null;
    let locale='en';
    if(owner){const settings=await supabase.from('user_settings').select('language').eq('user_id',owner).maybeSingle();if(settings.error)throw settings.error;locale=wantissLocale(settings.data?.language);}
    if(!active||request!==generation.current)return;
    if(hydratedLocale!==locale){
     hydratedLocale=locale;
     if(active&&request===generation.current)setState({copy:konsolissLocaleDefaults(locale),images:{},accountId:owner,locale,status:'loading'});
     try{const stored=await AsyncStorage.getItem('konsoliss.copy.'+locale);if(stored&&active&&request===generation.current){const cached=JSON.parse(stored);const resolved=resolveHomepage([{content_key:'konsoliss.content',locale,version:0,payload:{v:1,labels:cached.copy}}],locale);const images=Object.fromEntries(Object.entries(cached.images??{}).filter(([,url])=>typeof url==='string'&&/^https:\/\//.test(url)));setState({copy:resolved.copy,images:images as Record<string,string>,accountId:owner,locale,status:'loading'});}}catch{/* Invalid public cache is ignored. */}
    }
    if(!active||request!==generation.current)return;
    const localized=fetchPublishedWantissContent(locale,signal);
    const [result,english]=await Promise.all([localized,locale==='en'?localized:fetchPublishedWantissContent('en',signal)]);
    if(!active||request!==generation.current)return;
    const resolved=resolveHomepage(locale==='en'?result.content:[...english.content,...result.content],locale);
    const assets=new Map([...english.assets,...result.assets].map(asset=>[asset.asset_key,asset.url]));
    const images=Object.fromEntries(Object.entries(resolved.images).flatMap(([slot,key])=>{const url=assets.get(key);return url&&/^https:\/\//.test(url)?[[slot,url]]:[];}));
    setState({copy:resolved.copy,images,accountId:owner,locale,status:'ready'});
    // Public copy only, keyed by locale. Never cache customer measurements here.
    void AsyncStorage.setItem('konsoliss.copy.'+locale,JSON.stringify({copy:resolved.copy,images})).catch(()=>{});
   }catch{
    if(active&&request===generation.current)setState(previous=>({...previous,status:'unavailable'}));
   }
  };
  const auth=supabase.auth.onAuthStateChange((_event,session)=>{
   const next=session?.user.id??null;if(next===owner)return;inflight?.abort();owner=next;hydratedLocale=null;generation.current++;
   setState({copy:{...KONSOLISS_COPY_DEFAULTS},images:{},accountId:next,locale:'en',status:'loading'});
   clearTimeout(scheduled);scheduled=setTimeout(()=>{if(active)void load();},0);
  });
  const app=AppState.addEventListener('change',next=>{if(next==='active')void load();});
  // A publish can archive an old row and activate a new one together.
  // Collapse the resulting events and leave foreground recovery immediate.
  const invalidate=()=>{
   if(!active)return;
   clearTimeout(scheduled);scheduled=setTimeout(()=>{void load()},100);
  };
  const stopLanguage=wantissLanguageStore.subscribe(()=>{
   const current=wantissLanguageStore.getSnapshot();
   if(current.ready&&!current.saving&&current.owner===owner&&current.locale!==hydratedLocale)invalidate();
  });
  const revisionChanged=(event:{new:unknown})=>{
   const locale=(event?.new as {locale?:string}|undefined)?.locale;
   if(!locale||locale==='en'||locale===hydratedLocale)invalidate();
  };
  const channel=supabase.channel('konsoliss-home-copy-'+copyChannelNamespace+'-'+(++copyChannelSequence))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'konsoliss_public_copy_revisions'},revisionChanged)
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'konsoliss_public_copy_revisions'},revisionChanged)
   .subscribe();
  const interval=setInterval(()=>{if(AppState.currentState==='active')void load();},30000);
  void load();
  return()=>{active=false;stopLanguage();inflight?.abort();clearTimeout(scheduled);clearInterval(interval);auth.data.subscription.unsubscribe();app.remove();void supabase.removeChannel(channel);};
 },[]);
 return state;
}
export function useKonsolissCopy():KonsolissCopy{return useKonsolissHomepageContent().copy;}
