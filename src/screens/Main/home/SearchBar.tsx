import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import { useHomeSloganStyle } from '../../../lib/useHomeSloganStyle';
import { s } from './homeStyles';
import { HomeSearchInput } from '../../../lib/HomeSearchInput';

const SLOGAN_PAD=[3,0,0],SLOGAN_H=47,PAGE_H=SLOGAN_H,SLOTS=[0,1];

function SloganCarousel(){const{copy:h}=useHome();
  const sloganStyle=useHomeSloganStyle();
  const slogans=[h.slogan_1,h.slogan_2,h.slogan_3];
  const[base,setBase]=useState(0);
  const a=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const id=setInterval(()=>{Animated.timing(a,{toValue:1,duration:800,easing:Easing.linear,useNativeDriver:true}).start(({finished})=>{if(finished){a.setValue(0);
  setBase(b=>b+1)}})},3800);
  return()=>{clearInterval(id);a.stopAnimation();}},[a]);
  return <View style={{width:'100%',height:SLOGAN_H,overflow:'hidden'}}>{SLOTS.map(d=>{const idx=(base+d)%3;
  return <Animated.View key={`${base}-${d}`} style={{position:'absolute',left:0,right:0,top:0,height:PAGE_H,justifyContent:'center',paddingLeft:SLOGAN_PAD[idx],transform:[{translateY:a.interpolate({inputRange:[0,1],outputRange:[d*PAGE_H,(d-1)*PAGE_H]})}]}}>
    <Text numberOfLines={1} style={sloganStyle}>{slogans[idx]}
    </Text>
    </Animated.View>})}
    </View>}

export function SearchBar(){const{copy:h}=useHome();
  return <HomeSearchInput copy={h} slogan={<SloganCarousel/>}
    scan={<MaterialCommunityIcons name="line-scan" size={30} color={MAGENTA}/>}
    camera={<MaterialCommunityIcons name="camera-outline" size={25} color="rgba(136,136,142,0.635)"/>}
    barStyle={s.search} inputStyle={[s.searchInput,{fontStyle:'normal'}]} buttonStyle={s.searchBtn} buttonTextStyle={s.searchBtnText}/>;
}
