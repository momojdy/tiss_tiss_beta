import React, { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import {WantissBottomDock,type WantissDockTab} from '../../../shared/ui/WantissBottomDock';
import { supabase } from '../../../lib/supabase';
import { MAGENTA } from './homeConstants';
import {aggregateIndicator, featureOrigin, originIndicator, originColors, additionalOriginColors, type Feature} from '../../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../../shared/featurePalette/useFeaturePalette';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';

export function BottomNav({onHomePress,onMePress,onMessagesPress,onShowcasePress,onCartPress,previewCartCount=0,activeTab='home'}:{onHomePress?:()=>void;onMePress?:()=>void;onMessagesPress?:()=>void;onShowcasePress?:()=>void;onCartPress?:()=>void;previewCartCount?:number;activeTab?:WantissDockTab}){
  const [messages,setMessages]=useState<{count:number;origins:(Feature|undefined)[]}>({count:0,origins:[]});
  const [notices,setNotices]=useState<(Feature|undefined)[]>([]);
  const [noticeIndex,setNoticeIndex]=useState(0);
  const palette=usePaletteDocument(), mode=useColorScheme()==='dark'?'dark':'light';
  const reducedMotion=useReducedMotion();
  useEffect(()=>{
    let alive=true;
    let revision=0;
    let account:string|null=null;
    let authReload:ReturnType<typeof setTimeout>|undefined;
    const load=async()=>{
      const request=++revision;
      const {data:{user}}=await supabase.auth.getUser();
      if(!alive||request!==revision)return;
      const owner=user?.id??null;
      if(owner!==account){account=owner;setMessages({count:0,origins:[]});setNotices([]);}
      if(!user)return;
      const [conversations,notifications]=await Promise.all([
        supabase.from('conversations').select('id,feature').contains('participant_ids',[user.id]),
        supabase.from('notifications').select('feature_name').eq('user_id',user.id).eq('read',false),
      ]);
      if(!alive||request!==revision)return;
      if(!notifications.error)setNotices(previous=>{
        const next=[...new Set(notifications.data.map(row=>featureOrigin(row.feature_name)))];
        return previous.length===next.length&&previous.every((id,index)=>id===next[index])?previous:next;
      });
      if(conversations.error)return;
      const groups=new Map<Feature|undefined,string[]>();
      for(const row of conversations.data){
        const origin=featureOrigin(row.feature);
        const ids=groups.get(origin)??[];
        ids.push(row.id);
        groups.set(origin,ids);
      }
      const counts=await Promise.all([...groups].map(async ([origin,ids])=>{
        const result=await supabase.from('messages').select('id',{count:'exact',head:true})
          .in('conversation_id',ids).is('read_at',null).neq('sender_id',user.id);
        return {origin,count:result.count,error:result.error};
      }));
      if(alive&&request===revision&&!counts.some(row=>row.error||row.count===null)){
        setMessages({count:counts.reduce((sum,row)=>sum+(row.count??0),0),
          origins:counts.filter(row=>(row.count??0)>0).map(row=>row.origin)});
      }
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
  return <WantissBottomDock activeTab={activeTab} onHomePress={onHomePress} onMePress={onMePress} onMessagesPress={onMessagesPress} onShowcasePress={onShowcasePress} onCartPress={onCartPress} cartCount={previewCartCount} messageCount={messages.count} messageColor={messageColor} hasNotifications={notices.length>0} notificationColor={notificationColor}/>;
}
