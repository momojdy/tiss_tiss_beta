import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useHome } from './HomeContentContext';
import { BASE, MAGENTA } from './homeConstants';
import { s } from './homeStyles';

const WANTISS_LOGO=BASE+'WantisslogoOuterless.PNG',NAV_MUTED='#9A96A3',NOTIFICATION_FEATURE_COLORS:Record<string,string>={wallet:'#81C56C',flyz:'#4A67B0',goodies:'#FD802E','pumping goodies':'#FD802E',frenzies:'#B3DF4B',konsoliss:'#DDB52B',woulib:'#FEC509'};

function NavLabel({children,style}:{children:string;style?:object}){return <Text style={[s.navLabel,style]}>{children}
    </Text>}

function MessageBadge({count}:{count:number}){if(count<=0)return null;
  const label=count>99?'99+':String(count);
  return <View style={s.messageBadge}>
    <Text style={s.messageBadgeText}>{label}
    </Text>
    </View>}

export function BottomNav({onMePress,onMessagesPress,onShowcasePress,onCartPress,previewCartCount=0}:{onMePress?:()=>void;onMessagesPress?:()=>void;onShowcasePress?:()=>void;onCartPress?:()=>void;previewCartCount?:number}){const{copy:h,images:im}=useHome();
  const[unreadMessageCount,setUnreadMessageCount]=useState(0),[unreadFeatureColors,setUnreadFeatureColors]=useState<string[]>([]),[activeFeatureColor,setActiveFeatureColor]=useState(MAGENTA),notificationPulse=useRef(new Animated.Value(1)).current;
  useEffect(()=>{let channel:ReturnType<typeof supabase.channel>|undefined,alive=true;
  const load=async()=>{const{data:{user}}=await supabase.auth.getUser();
  if(!alive||!user){setUnreadFeatureColors([]);
  return}const{data:conversations}=await supabase.from('conversations').select('id').contains('participant_ids',[user.id]);
  if(conversations?.length){const{count}=await supabase.from('messages').select('id',{count:'exact',head:true}).in('conversation_id',conversations.map((c:any)=>c.id)).is('read_at',null).neq('sender_id',user.id);
  if(alive)setUnreadMessageCount(count||0)}
  else if(alive)setUnreadMessageCount(0);
  const{data,error}=await supabase.from('notifications').select('feature_name').eq('user_id',user.id).eq('read',false);
  if(error)return;
  const colors=Array.from(new Set((data||[]).map((n:any)=>NOTIFICATION_FEATURE_COLORS[String(n.feature_name||'').toLowerCase()]||MAGENTA)));
  if(alive)setUnreadFeatureColors(colors)};
  void load();
  channel=supabase.channel('home-nav-notifications').on('postgres_changes',{event:'*',schema:'public',table:'notifications'},()=>{void load()}).on('postgres_changes',{event:'*',schema:'public',table:'messages'},()=>{void load()}).on('postgres_changes',{event:'*',schema:'public',table:'conversations'},()=>{void load()}).subscribe();
  return()=>{alive=false;
  if(channel)void supabase.removeChannel(channel)}},[]);
  useEffect(()=>{if(!unreadFeatureColors.length){setActiveFeatureColor(MAGENTA);
  notificationPulse.setValue(1);
  return}let i=0;
  setActiveFeatureColor(unreadFeatureColors[0]);
  const timer=setInterval(()=>{i=(i+1)%unreadFeatureColors.length;
  setActiveFeatureColor(unreadFeatureColors[i])},850);
  const pulse=Animated.loop(Animated.sequence([Animated.timing(notificationPulse,{toValue:.25,duration:420,useNativeDriver:true}),Animated.timing(notificationPulse,{toValue:1,duration:420,useNativeDriver:true})]));pulse.start();
  return()=>{clearInterval(timer);pulse.stop();
  notificationPulse.setValue(1)}},[unreadFeatureColors,notificationPulse]);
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
    <MessageBadge count={unreadMessageCount}/>{unreadFeatureColors.length>0&&<Animated.View style={[s.notificationDot,{backgroundColor:activeFeatureColor,opacity:notificationPulse}]}/>}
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
