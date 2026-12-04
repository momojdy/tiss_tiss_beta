import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { BLACK87, TEASER_H, pick } from './homeConstants';
import { s } from './homeStyles';

const FEATURED_COLORS=['#E8C7D8','#D8B7E0','#C9A8DE'],FEATURED_CAPTIONS=['from $9','from $15','from $6'],FLASH_COLORS=['#F0D9A0','#E8C888','#F2E2B8'],FLASH_CAPTIONS=['up to $10 off','up to $20 off','up to $5 off'];

function FadeSwap({color}:{color:string}){const[layers,setLayers]=useState<{prev:string|null;cur:string}>({prev:null,cur:color});
  const t=useRef(new Animated.Value(1)).current;
  useEffect(()=>{if(color===layers.cur)return;
  setLayers({prev:layers.cur,cur:color});
  t.setValue(0);
  Animated.timing(t,{toValue:1,duration:400,useNativeDriver:true}).start(({finished})=>{if(finished)setLayers(l=>({prev:null,cur:l.cur}))})},[color]);
  return <View style={{flex:1}}>{layers.prev&&<View style={[StyleSheet.absoluteFill,{backgroundColor:layers.prev}]}/>}
    <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:layers.cur,opacity:layers.prev?t:1}]}/>
    </View>}

function TeaserCard({label,icon,background,color,caption,onPressInner}:{label:string;icon:React.ReactNode;background:string;color:string;caption:string;onPressInner:()=>void}){return <View style={[s.teaserCard,{backgroundColor:background}]}>
    <View style={{flexDirection:'row',alignItems:'center'}}>{icon}
    <Text style={{fontSize:11,fontWeight:'600',marginLeft:4,color:BLACK87}}>{label}
    </Text>
    </View>
    <Pressable onPress={onPressInner} style={{flex:1,marginTop:6,marginBottom:4}}>
    <View style={{flex:1,borderRadius:8,overflow:'hidden'}}>
    <FadeSwap color={color}/>
    </View>
    </Pressable>
    <Text style={{fontSize:10,fontWeight:'500',color:BLACK87}}>{caption}
    </Text>
    </View>}

export function TeaserRow({p}:{p:Animated.Value}){const{copy:h}=useHome();
  const[featuredIndex,setFeaturedIndex]=useState(0),flashIndex=useRef(pick(FLASH_COLORS)).current,[on,setOn]=useState(true);
  useEffect(()=>{const id=setInterval(()=>setFeaturedIndex(i=>(i+1)%FEATURED_COLORS.length),2500),l=p.addListener(({value})=>setOn(value<=.85));
  return()=>{clearInterval(id);
  p.removeListener(l)}},[p]);
  const height=p.interpolate({inputRange:[0,1],outputRange:[TEASER_H,0]}),opacity=p.interpolate({inputRange:[0,1],outputRange:[1,0]});
  return <Animated.View pointerEvents={on?'auto':'none'} style={{height,opacity,overflow:'hidden'}}>
    <View style={{height:TEASER_H,flexDirection:'row'}}>
    <View style={{flex:1}}>
    <TeaserCard label={h.featured_label} icon={<MaterialIcons name="auto-awesome" size={14} color={BLACK87}/>} background="#FBEAF0" color={FEATURED_COLORS[featuredIndex]} caption={[h.featured_caption_1,h.featured_caption_2,h.featured_caption_3][featuredIndex]} onPressInner={()=>console.log('Tapped featured picks')}/>
    </View>
    <View style={{flex:1}}>
    <TeaserCard label={h.flash_label} icon={<MaterialCommunityIcons name="clock" size={14} color={BLACK87}/>} background="#FCEFD9" color={FLASH_COLORS[flashIndex]} caption={[h.flash_caption_1,h.flash_caption_2,h.flash_caption_3][flashIndex]} onPressInner={()=>console.log('Tapped flash deals')}/>
    </View>
    </View>
    </Animated.View>}
