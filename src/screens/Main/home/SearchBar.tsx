import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA, F_MONT_ITALIC } from './homeConstants';
import { s } from './homeStyles';

const SLOGANS=['Buy Happiness','Wantiss','Sell Joy'],SLOGAN_PAD=[3,0,0],SLOGAN_W=211.6,SLOGAN_H=47,PAGE_H=SLOGAN_H,SLOTS=[0,1];

function SloganCarousel(){const{copy:h}=useHome();
  const slogans=[h.slogan_1,h.slogan_2,h.slogan_3];
  const[base,setBase]=useState(0);
  const a=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const id=setInterval(()=>{Animated.timing(a,{toValue:1,duration:800,easing:Easing.linear,useNativeDriver:true}).start(({finished})=>{if(finished){a.setValue(0);
  setBase(b=>b+1)}})},3800);
  return()=>clearInterval(id)},[a]);
  return <View style={{width:SLOGAN_W,height:SLOGAN_H,overflow:'hidden'}}>{SLOTS.map(d=>{const idx=(base+d)%3;
  return <Animated.View key={`${base}-${d}`} style={{position:'absolute',left:0,right:0,top:0,height:PAGE_H,justifyContent:'center',paddingLeft:SLOGAN_PAD[idx],transform:[{translateY:a.interpolate({inputRange:[0,1],outputRange:[d*PAGE_H,(d-1)*PAGE_H]})}]}}>
    <Text numberOfLines={1} style={{fontFamily:F_MONT_ITALIC,fontSize:14,color:'#000',letterSpacing:0}}>{slogans[idx]}
    </Text>
    </Animated.View>})}
    </View>}

export function SearchBar(){const{copy:h}=useHome();
  const[query,setQuery]=useState('');
  const showCarousel=query.length===0;
  return <View style={s.search}>
    <View style={{paddingLeft:3}}>
    <MaterialCommunityIcons name="line-scan" size={30} color={MAGENTA}/>
    </View>
    <View style={{paddingHorizontal:5}}>
    <View style={{width:1.8,height:30,backgroundColor:'rgba(204,204,204,0.8)'}}/>
    </View>
    <View style={{width:SLOGAN_W,height:SLOGAN_H,position:'relative'}}>{showCarousel&&<View style={StyleSheet.absoluteFill} pointerEvents="none">
    <SloganCarousel/>
    </View>}
    <TextInput value={query} onChangeText={setQuery} style={s.searchInput} selectionColor={MAGENTA} underlineColorAndroid="transparent" autoCorrect={false}/>
    </View>
    <View style={{paddingTop:4,paddingRight:4}}>
    <MaterialCommunityIcons name="camera-outline" size={25} color="rgba(136,136,142,0.635)"/>
    </View>
    <Pressable style={s.searchBtn}>
    <Text numberOfLines={1} style={s.searchBtnText}>{h.search_button}
    </Text>
    </Pressable>
    </View>}
