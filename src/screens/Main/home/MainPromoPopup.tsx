import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useHome } from './HomeContentContext';
import { EASE_OUT_CUBIC, LAVENDER, MAGENTA } from './homeConstants';
import { CyclingText } from './CyclingText';
import { s } from './homeStyles';

const POPUP_MESSAGES=['spend $80, save $10 — claim now','free delivery on your next order','new members get 15% off today'],SUPPRESS_MS=8*60*60*1000,DISMISS_KEY='promoPopupDismissedAt';

export function MainPromoPopup(){const{copy:h}=useHome();
  const[visible,setVisible]=useState(false),[msg,setMsg]=useState(0),anim=useRef(new Animated.Value(0)).current;
  useEffect(()=>{let timer:ReturnType<typeof setTimeout>|undefined,alive=true;(async()=>{let show=true;try{const raw=await AsyncStorage.getItem(DISMISS_KEY);
  if(raw&&Date.now()-Number(raw)<SUPPRESS_MS)show=false}catch{}
  if(show&&alive){timer=setTimeout(()=>{if(!alive)return;
  setVisible(true);
  Animated.timing(anim,{toValue:1,duration:500,easing:EASE_OUT_CUBIC,useNativeDriver:true}).start()},600)}})();
  const id=setInterval(()=>setMsg(m=>(m+1)%POPUP_MESSAGES.length),3000);
  return()=>{alive=false;
  if(timer)clearTimeout(timer);
  clearInterval(id)}},[anim]);
  const dismiss=()=>{Animated.timing(anim,{toValue:0,duration:500,easing:EASE_OUT_CUBIC,useNativeDriver:true}).start(async()=>{setVisible(false);try{await AsyncStorage.setItem(DISMISS_KEY,String(Date.now()))}catch{}})};
  if(!visible||h.popup_enabled==='false')return null;
  return <Animated.View style={[s.popup,{opacity:anim,transform:[{translateY:anim.interpolate({inputRange:[0,1],outputRange:[40,0]})}]}]}>
    <View style={s.promoBadge}>
    <Text style={{color:'#fff',fontSize:11,fontWeight:'600'}}>{h.popup_badge}
    </Text>
    </View>
    <Pressable style={{flex:1,marginLeft:4,justifyContent:'center'}}>
    <CyclingText text={[h.popup_message_1,h.popup_message_2,h.popup_message_3][msg]} lineHeight={16} offset={.5} duration={400} style={{color:LAVENDER,fontSize:12,fontWeight:'500'}}/>
    </Pressable>
    <Pressable onPress={dismiss} style={{marginLeft:8}} hitSlop={10}>
    <MaterialIcons name="close" size={16} color={MAGENTA}/>
    </Pressable>
    </Animated.View>}
