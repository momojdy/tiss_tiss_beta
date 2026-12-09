import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View, useColorScheme } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useHome } from './HomeContentContext';
import { BASE, MAGENTA } from './homeConstants';
import {aggregateIndicator, contrastInk, featureOrigin, originIndicator, originColors, additionalOriginColors, type Feature} from '../../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../../shared/featurePalette/useFeaturePalette';
import {UnreadDot, useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import { s } from './homeStyles';

const WANTISS_LOGO=BASE+'WantisslogoOuterless.PNG',NAV_MUTED='#9A96A3';

function NavLabel({children,style}:{children:string;style?:object}){return <Text style={[s.navLabel,style]}>{children}
    </Text>}

function MessageBadge({count,color}:{count:number;color?:string}){if(count<=0)return null;
  const label=count>99?'99+':String(count);
  return <View style={[s.messageBadge,color?{backgroundColor:color}:null]}>
    <Text style={[s.messageBadgeText,color?{color:contrastInk(color)}:null]}>{label}
    </Text>
    </View>}

export function BottomNav({onMePress,onMessagesPress,onShowcasePress,onCartPress,previewCartCount=0}:{onMePress?:()=>void;onMessagesPress?:()=>void;onShowcasePress?:()=>void;onCartPress?:()=>void;previewCartCount?:number}){const{copy:h,images:im}=useHome();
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
  return <View style={{paddingHorizontal:14}}>
    <View style={s.nav}>
    <View style={s.homeButton}>
    <View style={s.homeCircle}>
    <Image source={{uri:im.logo_asset_key||WANTISS_LOGO}} style={s.homeLogo} resizeMode="contain"/>
    </View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={h.nav_showcase} onPress={onShowcasePress} style={s.navButton}>
    <MaterialCommunityIcons name="television-play" size={25} color={NAV_MUTED}/>
    <NavLabel>{h.nav_showcase}
    </NavLabel>
    </Pressable>
    <Pressable onPress={onMessagesPress} style={s.navButton}>
    <View style={s.messageIconWrap}>
    <MaterialCommunityIcons name="message-text-outline" size={25} color={NAV_MUTED}/>
    <MessageBadge count={messages.count} color={messageColor}/>{notices.length>0&&<UnreadDot style={s.notificationDot} color={notificationColor} blink label="Unread notifications"/>}
    </View>
    <NavLabel>{h.nav_messages}
    </NavLabel>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={h.nav_cart} onPress={onCartPress} style={s.navButton}>
    {previewCartCount>0?<View style={s.messageIconWrap}>
    <MaterialCommunityIcons name="cart-outline" size={25} color={NAV_MUTED}/>
    <MessageBadge count={previewCartCount}/>
    </View>:<MaterialCommunityIcons name="cart-outline" size={25} color={NAV_MUTED}/>}
    <NavLabel>{h.nav_cart}
    </NavLabel>
    </Pressable>
    <Pressable onPress={onMePress} style={s.navButton}>
    <MaterialCommunityIcons name="emoticon-happy-outline" size={25} color={NAV_MUTED}/>
    <NavLabel>{h.nav_me}
    </NavLabel>
    </Pressable>
    </View>
    </View>}
