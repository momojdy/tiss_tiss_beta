import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {parseChannelError,pendingChannel,type ChannelResource,type ChannelPage} from './homeChannelContract';
import {channelClock,makeChannelCacheEntry,channelRemaining,type ChannelCacheEntry} from './homeChannelCache';
import {readGoodiesContext,readGoodiesPage,mergeGoodiesPage,makeGoodiesIntent,discoveryFailure,type GoodiesContext,type GoodiesDiscoveryIntent} from './homeGoodiesDiscovery';
import {goodiesDiscoveryRpc} from './goodiesDiscoveryRpc';
import type {ListingEntry} from './homeListingContract';
type Resource=ChannelResource<ListingEntry>;
type State={key:string;resource:Resource;context?:GoodiesContext;cache?:ChannelCacheEntry<ListingEntry>};
type Command='refresh'|'more';
/** Only active online buyer homepage; no persisted catalogue or expired cards. */
export function useGoodiesDiscovery(scope:string|undefined,marketId:string|undefined,enabled:boolean,onOpen?: (intent:GoodiesDiscoveryIntent)=>void){
 const [active,setActive]=useState(AppState.currentState!=='inactive'&&AppState.currentState!=='background');
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>setActive(s==='active'));return()=>sub.remove();},[]);
 const key=enabled&&active&&scope&&marketId?JSON.stringify([scope,marketId]):'';
 const [state,setState]=useState<State|null>(null),[serial,setSerial]=useState(0),[opening,setOpening]=useState(false);
 const [,wake]=useState(0);
 const committed=useRef(''),request=useRef<AbortController|null>(null),command=useRef<{key:string;kind:Command;previous?:State}|null>(null),tap=useRef(false);
 useLayoutEffect(()=>{committed.current=key;return()=>{committed.current='';request.current?.abort();request.current=null;tap.current=false;};},[key]);
 useEffect(()=>{
  if(!key||!marketId){setState(null);setOpening(false);return;}
  const controller=new AbortController(),chosen=command.current?.key===key?command.current:undefined;
  command.current=null;request.current=controller;tap.current=false;setOpening(false);
  const prev=chosen?.kind==='more'?chosen.previous:undefined;
  const start=channelClock(),current=()=>!controller.signal.aborted&&committed.current===key&&request.current===controller;
  // Enforce a UI deadline independently of whether the RPC honors AbortSignal.
  // Release this exact request before aborting so a late result cannot replace
  // the error state or clear a newer retry's controller.
  const timeout=setTimeout(()=>{
   if(!current())return;
   request.current=null;
   controller.abort();
   setState({key,resource:{channel:'forYou',contextRevision:prev?.context?.contextRevision??'unavailable',status:'errorEmpty',error:discoveryFailure()}});
  },10000);
  setState({key,resource:prev&&prev.context&&'page' in prev.resource?{channel:'forYou',contextRevision:prev.context.contextRevision,status:'loadingMore',page:prev.resource.page}:{channel:'forYou',contextRevision:'loading',status:'initialLoading'},context:prev?.context,cache:prev?.cache});
  void (async()=>{
   try{
    const context=prev?.context??await readGoodiesContext(goodiesDiscoveryRpc,marketId,controller.signal);
    if(!current())return;
    const next=await readGoodiesPage(goodiesDiscoveryRpc,context,controller.signal,prev&&'page' in prev.resource?prev.resource.page:undefined);
    const page=prev&&'page' in prev.resource?mergeGoodiesPage(prev.resource.page,next):next;
    if(!page)throw discoveryFailure('CURSOR_EXPIRED',false);
    const resource:Extract<Resource,{page:unknown}>={channel:'forYou',contextRevision:context.contextRevision,status:page.coverage==='partial'?'partial':page.entries.length===0?'empty':'ready',page};
    const cache=makeChannelCacheEntry(resource,start);
    if(!cache)throw discoveryFailure();
    if(current())setState({key,resource,context,cache});
   }catch(error){
    if(!current())return;
    const e=parseChannelError(error)??discoveryFailure();
    setState({key,resource:{channel:'forYou',contextRevision:prev?.context?.contextRevision??'unavailable',status:['AUTH_REQUIRED','FORBIDDEN','MARKET_UNAVAILABLE','CONTEXT_CHANGED','UNAVAILABLE','UPGRADE_REQUIRED'].includes(e.code)?'unavailable':'errorEmpty',error:e}});
   }finally{clearTimeout(timeout);if(request.current===controller)request.current=null;}
  })();
  return()=>{clearTimeout(timeout);controller.abort();if(request.current===controller)request.current=null;};
 },[key,serial,marketId]);
 const snapshot=state?.key===key&&key?state:null;
 useEffect(()=>{
  if(!snapshot?.cache)return;
  const timer=setTimeout(()=>wake(n=>n+1),Math.max(1,Math.ceil(channelRemaining(snapshot.cache))));
  return()=>clearTimeout(timer);
 },[snapshot]);
 const expired=!!snapshot?.cache&&channelRemaining(snapshot.cache)<=0;
 const pending:Resource=key?{channel:'forYou',contextRevision:'loading',status:'initialLoading'}:pendingChannel('forYou');
 const resource=snapshot?.resource??pending;
 // Preserve the actual stale visual state via validUntil; also hide on a
 // monotonic expiry even if the wall clock was moved backwards.
 const safeResource:Resource=expired&&'page' in resource?{channel:'forYou',contextRevision:resource.contextRevision,status:'errorEmpty',error:discoveryFailure('CURSOR_EXPIRED',false)}:resource;
 const busy=resource.status==='initialLoading'||resource.status==='loadingMore'||opening;
 const schedule=(kind:Command)=>{
  if(!key||committed.current!==key||request.current||tap.current||command.current)return;
  if(kind==='more'&&(!snapshot?.cache||expired||!('page' in resource)||!resource.page.nextCursor||resource.page.entries.length>=80))return;
  command.current={key,kind,previous:kind==='more'?snapshot??undefined:undefined};setSerial(n=>n+1);
 };
 // Tap never navigates from stale client cache; original Goodies screen
 // revalidates again after its normal catalogue hydration.
 const open=async(entry:ListingEntry)=>{
  if(!onOpen||!snapshot?.context||expired||!snapshot.cache||channelRemaining(snapshot.cache)<=0||!key||committed.current!==key||request.current||tap.current||!('page' in resource)||!resource.page.entries.some(x=>x.entryId===entry.entryId))return;
  const intent=makeGoodiesIntent(entry,marketId!,snapshot.context.contextRevision);if(!intent)return;
  tap.current=true;setOpening(true);try{onOpen(intent);}finally{tap.current=false;setOpening(false);}
 };
 return {resource:safeResource,retry:()=>schedule('refresh'),refresh:()=>schedule('refresh'),retryBlocked:busy,loadMore:!expired&&'page' in resource&&resource.page.hasMore&&resource.page.entries.length<80?()=>schedule('more'):undefined,open,onOpening:opening};
}
