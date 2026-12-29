import React,{useEffect} from 'react';
import {Pressable,Text,View} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withRepeat,withSequence,withTiming,withDelay,cancelAnimation,useReducedMotion} from 'react-native-reanimated';
import {FontAwesome6} from '@expo/vector-icons';
import {fonts} from '../../theme/frenziesFonts';
import {bottomNavAnchor,bottomNavFrame,bottomNavBackground} from '../../shared/ui/bottomNavigation';
import {useFrenziesTheme} from '../../features/frenzies/flow/useTheme';
import ThinIcon,{type ThinIconName} from './ThinIcon';
export type FrenziesTab='Home'|'Contacts'|'Battle'|'Wallet'|'Profile';
export default function FrenziesDock({active='Home',onSelect}:{active?:FrenziesTab;onSelect:(tab:FrenziesTab)=>void}){
 const {colors}=useFrenziesTheme(),reduced=useReducedMotion();
 const rotation=useSharedValue(0),glare=useSharedValue(-58);
 useEffect(()=>{if(reduced)return;rotation.set(withRepeat(withSequence(withDelay(1600,withTiming(6,{duration:180})),withTiming(-6,{duration:220}),withTiming(0,{duration:180}),withDelay(900,withTiming(0,{duration:0}))),-1));glare.set(withRepeat(withSequence(withDelay(1800,withTiming(58,{duration:650})),withTiming(-58,{duration:0})), -1));return()=>{cancelAnimation(rotation);cancelAnimation(glare);};},[reduced,rotation,glare]);
 const turn=useAnimatedStyle(()=>({transform:[{rotate:`${rotation.get()}deg`}]}));
 const shine=useAnimatedStyle(()=>({transform:[{translateX:glare.get()},{rotate:'-20deg'}]}));
 const items:{name:FrenziesTab;icon?:ThinIconName}[]=[{name:'Home',icon:'home'},{name:'Contacts',icon:'contacts'},{name:'Battle'},{name:'Wallet',icon:'wallet'},{name:'Profile',icon:'profile'}];
 return <View testID="frenzies-home-dock" style={{...bottomNavAnchor,...bottomNavFrame,flexDirection:'row',alignItems:'center',backgroundColor:bottomNavBackground(colors.nav.bg),borderWidth:0.5,borderColor:colors.flow.border}}>{items.map(item=><Pressable key={item.name} accessibilityRole="tab" accessibilityLabel={item.name} accessibilityState={{selected:active===item.name}} onPress={()=>onSelect(item.name)} style={({pressed})=>({flex:1,minHeight:54,alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
  {item.icon?<ThinIcon name={item.icon} size={23} color={active===item.name?colors.streak.shieldPill:colors.nav.inactive}/>:<View style={{width:58,height:55,marginTop:-20,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><Animated.View style={turn}><FontAwesome6 name="battle-net" brand size={52} color="#EE6B2E"/></Animated.View>{!reduced&&<Animated.View pointerEvents="none" style={[{position:'absolute',top:-12,left:0,width:10,height:80,backgroundColor:'rgba(255,255,255,0.55)'},shine]}/>}</View>}
  <Text style={{fontFamily:fonts.medium,fontSize:11,lineHeight:15,color:colors.textPrimary,marginTop:item.icon?4:0}}>{item.name}</Text>
 </Pressable>)}</View>;
}
