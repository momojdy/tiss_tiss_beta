import {useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {supabase} from '../../lib/supabase';
import {loadMessageUnreadCounts,subscribeInboxCursorRefresh} from '../../services/inboxReadState';
import {collectPages,createRequestGate,EMPTY_UNREAD,type UnreadSummary} from './unread';

import {featureOrigin,type Feature} from '../featurePalette/contract';
import {useInboxPalette} from './useInboxPalette';
import {MAIN_NOTIFICATION_FILTER} from './notificationFilter';
import {loadKonsolissPreviewNotices} from './konsolissWarehouseNotices';

type Snapshot = UnreadSummary & {status:'loading'|'ready'|'unavailable';userId:string|null};
let snapshot:Snapshot={...EMPTY_UNREAD,status:'loading',userId:null};
const listeners=new Set<()=>void>();
const gate=createRequestGate();
let stop:(()=>void)|undefined;
let retryUnread=()=>{};
const emit=(value:Snapshot)=>{snapshot=value;listeners.forEach(listener=>listener());};

async function readSummary(userId:string):Promise<UnreadSummary> {
  const [notices,conversations,previewNotices]=await Promise.all([
    collectPages<{id:string;feature_name:string|null}>(async after=>{
      let query=supabase.from('notifications').select('id,feature_name').eq('user_id',userId).eq('read',false)
        .or(MAIN_NOTIFICATION_FILTER)
        .order('id').limit(250);
      if(after)query=query.gt('id',after);
      return await query;
    }),
    collectPages<{id:string;feature:string|null;business_id:string|null;customer_id:string|null}>(async after=>{
      let query=supabase.from('conversations').select('id,feature,business_id,customer_id')
        .contains('participant_ids',[userId]).order('id').limit(250);
      if(after)query=query.gt('id',after);
      return await query;
    }),
    loadKonsolissPreviewNotices(userId).catch(()=>[]),
  ]);
  const personal = conversations.length>0
    ? await loadMessageUnreadCounts(userId)
    : new Map<string,number>();
  let messages=0;
  const messageOrigins:(Feature | undefined)[]=[];
  // Use the same scoped server receipt count as the main inbox and dock.
  // Business counters may lag the message receipt state.
  for(const conversation of conversations){
    if(conversation.business_id && conversation.customer_id!==userId)continue;
    const count=personal.get(conversation.id)??0;
    if(!Number.isSafeInteger(count)||count<0)throw new Error('Invalid unread counter');
    messages+=count;
    if(count>0)messageOrigins.push(featureOrigin(conversation.feature));
  }
  const allUnread=[...notices,...previewNotices.filter(row=>!row.read)];
  return {notifications:allUnread.length,messages,
    notificationOrigins:[...new Set(allUnread.map(row=>featureOrigin(row.feature_name)))],
    messageOrigins:[...new Set(messageOrigins)]};
}

function start(){
  let active=true;
  let identity:string|null=null;
  let retry:ReturnType<typeof setTimeout>|undefined;
  let attempts=0;
  let cursorOwner:string|null=null;
  let unsubscribeCursor:(()=>void)|undefined;
  const refresh=async()=>{
    const request=gate.begin();
    try{
      const {data,error}=await supabase.auth.getUser();
      if(!active||!gate.current(request))return;
      if(error)throw error;
      identity=data.user?.id??null;
      if(identity!==cursorOwner){
        unsubscribeCursor?.();
        cursorOwner=identity;
        const owner=identity;
        unsubscribeCursor=owner?subscribeInboxCursorRefresh(owner,()=>{
          if(active&&identity===owner)void refresh();
        }):undefined;
      }
      if(!identity){emit({...EMPTY_UNREAD,status:'ready',userId:null});return;}
      const result=await readSummary(identity);
      if(active&&gate.current(request)){attempts=0;emit({...result,status:'ready',userId:identity});}
    }catch{
      if(active&&gate.current(request)){
        emit({...EMPTY_UNREAD,status:'unavailable',userId:identity});
        clearTimeout(retry);
        if(attempts<3)retry=setTimeout(()=>{void refresh();},1000*2**attempts++);
      }
    }
  };
  retryUnread=()=>{attempts=0;void refresh();};
  const auth=supabase.auth.onAuthStateChange((_event,session)=>{
    const next=session?.user.id??null;
    if(next!==identity){
      identity=next;gate.invalidate();clearTimeout(retry);attempts=0;
      const closePrevious=unsubscribeCursor;
      unsubscribeCursor=undefined;
      cursorOwner=null;
      if(closePrevious)setTimeout(closePrevious,0);
      emit({...EMPTY_UNREAD,status:next?'loading':'ready',userId:next});
      // Never await another auth operation inside the Supabase auth callback.
      retry=setTimeout(()=>{void refresh();},0);
    }
  });
  const channel=supabase.channel('shared-customer-unread')
    .on('postgres_changes',{event:'*',schema:'public',table:'notifications'},()=>{void refresh();})
    .on('postgres_changes',{event:'*',schema:'public',table:'conversations'},()=>{void refresh();})
    .on('postgres_changes',{event:'*',schema:'public',table:'messages'},()=>{void refresh();})
    .subscribe(status=>{if(status==='SUBSCRIBED')void refresh();});
  const foreground=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
  const interval=setInterval(()=>{if(AppState.currentState==='active')void refresh();},30000);
  void refresh();
  return ()=>{active=false;retryUnread=()=>{};gate.invalidate();clearTimeout(retry);clearInterval(interval);unsubscribeCursor?.();auth.data.subscription.unsubscribe();foreground.remove();void supabase.removeChannel(channel);snapshot={...EMPTY_UNREAD,status:'loading',userId:null};};
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  if(!stop)stop=start();
  return ()=>{listeners.delete(listener);if(!listeners.size){stop?.();stop=undefined;}};
}
export function useUnreadSummary(dark?: boolean){
  const value=useSyncExternalStore(subscribe,()=>snapshot,()=>snapshot);
  return useInboxPalette({...value,retry:()=>retryUnread()}, dark);
}
