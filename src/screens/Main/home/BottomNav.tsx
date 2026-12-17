import React, { useEffect, useState } from 'react';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {WantissBottomDock,type WantissDockTab,type WantissDockActions,type WantissDockIndicators} from '../../../shared/ui/WantissBottomDock';
import { supabase } from '../../../lib/supabase';
import { loadMessageUnreadCounts, subscribeInboxCursorRefresh } from '../../../services/inboxReadState';
import { collectPages } from '../../../shared/inbox/unread';
import { MAGENTA } from './homeConstants';
import {aggregateIndicator, featureOrigin, originIndicator, originColors, additionalOriginColors, type Feature} from '../../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../../shared/featurePalette/useFeaturePalette';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';

// Share the Home unread indicators with Cart and Me.
export function useHomeDockIndicators():WantissDockIndicators{
  const [messages,setMessages]=useState<{count:number;origins:(Feature|undefined)[]}>({count:0,origins:[]});
  const [notices,setNotices]=useState<(Feature|undefined)[]>([]);
  const [noticeIndex,setNoticeIndex]=useState(0);
  const palette=usePaletteDocument(), mode=useMainAppearance().mode;
  const reducedMotion=useReducedMotion();
  useEffect(()=>{
    let alive=true;
    let revision=0;
    let account:string|null=null;
    let cursorOwner:string|null=null;
    let unsubscribeCursor:(()=>void)|undefined;
    let authReload:ReturnType<typeof setTimeout>|undefined;
    const load=async()=>{
      const request=++revision;
      const {data:{user}}=await supabase.auth.getUser();
      if(!alive||request!==revision)return;
      const owner=user?.id??null;
      if(owner!==account){account=owner;setMessages({count:0,origins:[]});setNotices([]);}
      if(owner!==cursorOwner){
        unsubscribeCursor?.();
        cursorOwner=owner;
        unsubscribeCursor=owner?subscribeInboxCursorRefresh(owner,()=>{
          if(alive&&account===owner)void load();
        }):undefined;
      }
      if(!user)return;
      const [conversations,notifications,counts]=await Promise.all([
        collectPages<{id:string;feature:string|null}>(async after=>{
          let read=supabase.from('conversations').select('id,feature').contains('participant_ids',[user.id]).order('id').limit(250);
          if(after)read=read.gt('id',after);
          return await read;
        }).catch(()=>null),
        supabase.from('notifications').select('feature_name').eq('user_id',user.id).eq('read',false),
        loadMessageUnreadCounts(user.id).catch(()=>null),
      ]);
      if(!alive||request!==revision)return;
      if(!notifications.error)setNotices(previous=>{
        const next=[...new Set(notifications.data.map(row=>featureOrigin(row.feature_name)))];
        return previous.length===next.length&&previous.every((id,index)=>id===next[index])?previous:next;
      });
      if(!conversations||!counts)return;
      let count=0;
      const origins=new Set<Feature|undefined>();
      for(const row of conversations){
        const unread=counts.get(row.id)??0;
        count+=unread;
        if(unread>0)origins.add(featureOrigin(row.feature));
      }
      setMessages({count,origins:[...origins]});
    };
    void load();
    const channel=supabase.channel('home-nav-notifications')
      .on('postgres_changes',{event:'*',schema:'public',table:'notifications'},()=>{void load();})
      .on('postgres_changes',{event:'*',schema:'public',table:'messages'},()=>{void load();})
      .on('postgres_changes',{event:'*',schema:'public',table:'conversations'},()=>{void load();}).subscribe();
    const auth=supabase.auth.onAuthStateChange((_event,session)=>{
      const next=session?.user?.id??null;
      if(next===account)return;
      account=next;
      revision++;
      setMessages({count:0,origins:[]});
      setNotices([]);
      clearTimeout(authReload);
      authReload=setTimeout(()=>{void load();},0);
    });
    return()=>{
      alive=false;
      clearTimeout(authReload);
      unsubscribeCursor?.();
      auth.data.subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  },[]);
  useEffect(()=>{
    setNoticeIndex(0);
    if(reducedMotion||notices.length<=1)return;
    const timer=setInterval(()=>setNoticeIndex(i=>(i+1)%notices.length),850);
    return()=>clearInterval(timer);
  },[notices,reducedMotion]);
  const notice=notices[reducedMotion?0:noticeIndex%notices.length];
  const notificationColor=originIndicator(palette,notice,mode,'unreadNotificationDot',notice?(originColors[notice]??additionalOriginColors[notice]??MAGENTA):MAGENTA);
  const messageColor=aggregateIndicator(palette,messages.origins,mode,'messageIndicator',MAGENTA);
  return {messageCount:messages.count,messageColor,hasNotifications:notices.length>0,notificationColor};
}
export function BottomNav({previewCartCount=0,activeTab='home',indicators,...actions}:WantissDockActions&{previewCartCount?:number;activeTab?:WantissDockTab;indicators?:WantissDockIndicators}){
  return <WantissBottomDock activeTab={activeTab} cartCount={previewCartCount} {...indicators} {...actions}/>;
}
