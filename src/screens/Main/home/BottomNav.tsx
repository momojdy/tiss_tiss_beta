import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import Svg,{Path,Circle} from 'react-native-svg';
import { supabase } from '../../../lib/supabase';
import { useHome } from './HomeContentContext';
import { BASE, MAGENTA } from './homeConstants';
import {aggregateIndicator, contrastInk, featureOrigin, originIndicator, originColors, additionalOriginColors, type Feature} from '../../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../../shared/featurePalette/useFeaturePalette';
import {UnreadDot, useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import { s } from './homeStyles';

const WANTISS_LOGO=BASE+'WantisslogoOuterless.PNG',NAV_MUTED='#9A96A3';

/** Preserve the same icon concepts, footprint and color; thin rounded Wantiss stroke. */
function HomeNavIcon({name}:{name:'television-play'|'message-text-outline'|'cart-outline'|'emoticon-happy-outline'}){
 return <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={NAV_MUTED} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  {name==='television-play'?<Path d="M3 5h18v14H3zM8 2l4 3 4-3M10 9l5 3-5 3z"/>:name==='message-text-outline'?<Path d="M3 4h18v13H9l-6 4zM7 9h10M7 12h8"/>:name==='cart-outline'?<><Path d="M2 4h3l3 12h12l2-9H6"/><Circle cx={9} cy={20} r={1.25}/><Circle cx={19} cy={20} r={1.25}/></>:<><Circle cx={12} cy={12} r={9.5}/><Circle cx={8.5} cy={9} r={.65} fill={NAV_MUTED} stroke="none"/><Circle cx={15.5} cy={9} r={.65} fill={NAV_MUTED} stroke="none"/><Path d="M7 13h10a5 5 0 0 1-10 0z"/></>}
 </Svg>;
}

/** Only the Following preview can change the existing Home control's role.
 * Preserve the logo footprint and all other dock controls. */
function FollowingHomeGlyph({source,returnToTop,reducedMotion}:{source:string;returnToTop:boolean;reducedMotion:boolean}){
 const progress=useRef(new Animated.Value(returnToTop?1:0)).current;
 useEffect(()=>{if(reducedMotion){progress.setValue(returnToTop?1:0);return;}const animation=Animated.timing(progress,{toValue:returnToTop?1:0,duration:200,useNativeDriver:true});animation.start();return()=>animation.stop();},[progress,returnToTop,reducedMotion]);
 return <View style={s.homeCircle}>
  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{alignItems:'center',justifyContent:'center',opacity:progress.interpolate({inputRange:[0,1],outputRange:[1,0]})}]}><Image source={{uri:source}} style={s.homeLogo} resizeMode="contain"/></Animated.View>
  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{alignItems:'center',justifyContent:'center',opacity:progress}]}>
   <Svg width={29} height={29} viewBox="0 0 24 24" fill="none" stroke={MAGENTA} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M12 3c3 2.5 4.6 6 4.6 10.4L12 17.8l-4.6-4.4C7.4 9 9 5.5 12 3zM7.5 11 4 14.5v3l5-1.5m7.5-5 3.5 3.5v3l-5-1.5M10 19l-1 3m3-3v3m2-3 1 3"/><Circle cx={12} cy={10} r={1.7}/>
   </Svg>
  </Animated.View>
 </View>;
}

function NavLabel({children,style}:{children:string;style?:object}){return <Text style={[s.navLabel,style]}>{children}
    </Text>}

function MessageBadge({count,color}:{count:number;color?:string}){if(count<=0)return null;
  const label=count>99?'99+':String(count);
  return <View style={[s.messageBadge,color?{backgroundColor:color}:null]}>
    <Text style={[s.messageBadgeText,color?{color:contrastInk(color)}:null]}>{label}
    </Text>
    </View>}

export function BottomNav({onMePress,onMessagesPress,onShowcasePress,onCartPress,previewCartCount=0,onHomePress,homeReturnToTop=false}:{onMePress?:()=>void;onMessagesPress?:()=>void;onShowcasePress?:()=>void;onCartPress?:()=>void;previewCartCount?:number;onHomePress?:()=>void;homeReturnToTop?:boolean}){const{copy:h,images:im}=useHome();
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
    {onHomePress?<Pressable testID="following-home-dock" accessibilityRole="button" accessibilityLabel={homeReturnToTop?'Back to top':'Home, top of Following'} onPress={onHomePress} style={s.homeButton}>
    <FollowingHomeGlyph source={im.logo_asset_key||WANTISS_LOGO} returnToTop={homeReturnToTop} reducedMotion={reducedMotion}/>
    </Pressable>:<View style={s.homeButton}>
    <View style={s.homeCircle}>
    <Image source={{uri:im.logo_asset_key||WANTISS_LOGO}} style={s.homeLogo} resizeMode="contain"/>
    </View>
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel={h.nav_showcase} onPress={onShowcasePress} style={s.navButton}>
    <HomeNavIcon name="television-play"/>
    <NavLabel>{h.nav_showcase}
    </NavLabel>
    </Pressable>
    <Pressable onPress={onMessagesPress} style={s.navButton}>
    <View style={s.messageIconWrap}>
    <HomeNavIcon name="message-text-outline"/>
    <MessageBadge count={messages.count} color={messageColor}/>{notices.length>0&&<UnreadDot style={s.notificationDot} color={notificationColor} blink label="Unread notifications"/>}
    </View>
    <NavLabel>{h.nav_messages}
    </NavLabel>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={h.nav_cart} onPress={onCartPress} style={s.navButton}>
    {previewCartCount>0?<View style={s.messageIconWrap}>
    <HomeNavIcon name="cart-outline"/>
    <MessageBadge count={previewCartCount}/>
    </View>:<HomeNavIcon name="cart-outline"/>}
    <NavLabel>{h.nav_cart}
    </NavLabel>
    </Pressable>
    <Pressable onPress={onMePress} style={s.navButton}>
    <HomeNavIcon name="emoticon-happy-outline"/>
    <NavLabel>{h.nav_me}
    </NavLabel>
    </Pressable>
    </View>
    </View>}
