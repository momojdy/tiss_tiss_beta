import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../../../shared/appearance/mainStyles';
import React from 'react';
import { visibleHomeChannels, type HomeChannelId } from '../../../lib/homeChannelSelection';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import { s as lightStyles } from './homeStyles';

export function MainTabSelector({onLocationPress,channel,onChannelPress}:{onLocationPress:()=>void;channel:HomeChannelId;onChannelPress:(id:HomeChannelId)=>void}){const{copy:h}=useHome();const {dark}=useMainAppearance();const s=useMainStyles(lightStyles);
  return <View style={s.tabBar}>
    <Pressable onPress={onLocationPress} accessibilityRole="button" accessibilityLabel={h.market_title} style={{paddingLeft:12,paddingBottom:15,paddingRight:8}}>
    <MaterialIcons name="location-on" size={26} color={MAGENTA}/>
    </Pressable>
    <ScrollView testID="home-channel-tabs" horizontal directionalLockEnabled nestedScrollEnabled keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{flex:1}} contentContainerStyle={{alignItems:'flex-end',height:100}}>{visibleHomeChannels(h.channel_order).map(tab=>{if(tab.id==='categories')return <Pressable key={tab.id} testID={'home-channel-'+tab.id} accessibilityRole="tab" accessibilityState={{selected:channel==='categories'}} accessibilityLabel={h.categories_label} onPress={()=>onChannelPress('categories')} style={{paddingLeft:8,paddingBottom:16}}>
    <Text style={[s.tabText,channel==='categories'&&{color:MAGENTA}]}>{h.categories_label}
    </Text>
    </Pressable>;
  const isSel=channel===tab.id,isFlash=tab.id==='flash',isLive=tab.id==='live',isNew=tab.id==='newArrivals';
  return <Pressable key={tab.id} testID={'home-channel-'+tab.id} accessibilityRole="tab" accessibilityState={{selected:isSel}} accessibilityLabel={h[tab.labelKey]} onPress={()=>onChannelPress(tab.id)} style={[s.tab,{width:tab.width,backgroundColor:isSel?(dark?MAIN_DARK.background:'#fff'):'transparent'}]}>{isLive?<View style={s.tabInner}>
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
    <Text numberOfLines={1} style={s.tabText}>{h[tab.labelKey]}
    </Text>{isFlash&&<MaterialIcons name="bolt" size={20} color={MAGENTA} style={{marginLeft:3,marginTop:2}}/>}
    </View>}
    </Pressable>})}
    <View style={{width:12}}/>
    </ScrollView>
    </View>}
