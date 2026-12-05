import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { BLACK87, LAVENDER, pick } from './homeConstants';
import { CyclingText } from './CyclingText';
import { s } from './homeStyles';

const CARD_COLORS=['#D8CFC0','#C9CEDD','#D9D9D9'],CARD_CAPTIONS=['$51.9 off','$10.5 off','$43.9 off'],NOTIFICATIONS=['new season styles, up to 20% off','free shipping on orders over $50','limited time: buy 1 get 1 half off'];

export function MainPromoBanner(){const{copy:h,images:im}=useHome();
  const indices=useRef(CARD_CAPTIONS.map(()=>pick(CARD_COLORS))).current,[msg,setMsg]=useState(0);
  useEffect(()=>{const id=setInterval(()=>setMsg(m=>(m+1)%NOTIFICATIONS.length),3000);
  return()=>clearInterval(id)},[]);
  return <View testID="home-promo-banner" style={s.banner}>
    <View style={{flexDirection:'row'}}>
    <Pressable style={[s.voucher,{marginRight:6}]}>
    <Text style={{fontSize:18,fontWeight:'bold',color:LAVENDER}}>{h.voucher_amount}
    </Text>
    <Text style={{fontSize:10,textAlign:'center',marginTop:2,color:BLACK87}}>{h.voucher_text.replace(' ','\n')}
    </Text>
    </Pressable>{CARD_CAPTIONS.map((cap,i)=>
    <Pressable key={cap} style={[s.imgCard,{marginRight:i<CARD_CAPTIONS.length-1?6:0}]}>{im['banner_image_'+(i+1)+'_asset_key']?<Image source={{uri:im['banner_image_'+(i+1)+'_asset_key']}} style={{flex:1}} resizeMode="cover"/>:<View style={{flex:1,backgroundColor:CARD_COLORS[indices[i]]}}/>}
    <Text numberOfLines={1} style={{fontSize:10,fontWeight:'600',paddingHorizontal:6,paddingVertical:4,color:BLACK87}}>{[h.banner_caption_1,h.banner_caption_2,h.banner_caption_3][i]}
    </Text>
    </Pressable>)}
    </View>
    <Pressable style={s.notif}>
    <MaterialIcons name="volume-up" size={16} color="#fff"/>
    <View style={{flex:1,marginLeft:8,marginRight:6}}>
    <CyclingText text={[h.notice_1,h.notice_2,h.notice_3][msg]} lineHeight={16} offset={1} duration={500} style={{color:'#fff',fontSize:12}}/>
    </View>
    <MaterialIcons name="chevron-right" size={16} color="#fff"/>
    </Pressable>
    </View>}
