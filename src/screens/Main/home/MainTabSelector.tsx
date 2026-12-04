import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import { s } from './homeStyles';

const TABS=[{label:'Favs',field:'tab_favs',width:60},{label:'For you',field:'tab_for_you',width:65},{label:'Flash',field:'tab_flash',width:70},{label:'Locals',field:'tab_locals',width:60},{label:'New Arrivals',field:'tab_new_arrivals',width:80},{label:'Live',field:'tab_live',width:70}];

export function MainTabSelector({onLocationPress}:{onLocationPress:()=>void}){const{copy:h}=useHome();
  const[selected,setSelected]=useState('For you');
  return <View style={s.tabBar}>
    <Pressable onPress={onLocationPress} accessibilityRole="button" accessibilityLabel="Shopping country" style={{paddingLeft:12,paddingBottom:15,paddingRight:8}}>
    <MaterialIcons name="location-on" size={26} color={MAGENTA}/>
    </Pressable>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1}} contentContainerStyle={{alignItems:'flex-end',height:100}}>{TABS.map(tab=>{const isSel=selected===tab.label,isFlash=tab.label==='Flash',isLive=tab.label==='Live',isNew=tab.label==='New Arrivals';
  return <Pressable key={tab.label} onPress={()=>setSelected(tab.label)} style={[s.tab,{width:tab.width,backgroundColor:isSel?'#fff':'transparent'}]}>{isLive?<View style={s.tabInner}>
    <Text numberOfLines={1} style={[s.tabText,{fontSize:14,alignSelf:'flex-start'}]}>{h.tab_live}
    </Text>
    <View style={s.liveBadge}>
    <MaterialIcons name="play-arrow" size={12} color="#fff"/>
    </View>
    </View>:isNew?<View style={s.tabInner}>
    <Text numberOfLines={1} style={[s.tabText,{alignSelf:'flex-start'}]}>{h.tab_new_arrivals.split(' ')[0]}
    </Text>
    <Text numberOfLines={1} style={[s.tabText,{alignSelf:'flex-end'}]}>{h.tab_new_arrivals.split(' ').slice(1).join(' ')}
    </Text>
    </View>:<View style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center'}}>
    <Text numberOfLines={1} style={s.tabText}>{h[tab.field]}
    </Text>{isFlash&&<MaterialIcons name="bolt" size={20} color={MAGENTA} style={{marginLeft:3,marginTop:2}}/>}
    </View>}
    </Pressable>})}
    <Pressable style={{paddingLeft:8,paddingBottom:16}}>
    <Text style={s.tabText}>{h.categories_label}
    </Text>
    </Pressable>
    <View style={{width:12}}/>
    </ScrollView>
    </View>}
