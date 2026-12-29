import React from 'react';
import {Pressable,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {fonts} from '../../theme/frenziesFonts';
import {useFrenziesTheme} from '../../features/frenzies/flow/useTheme';
import ThinIcon from './ThinIcon';

type Props={points?:number|null;onBack?:()=>void;title?:string;demo?:boolean;showPoints?:boolean};
export default function FrenziesHeader({points,onBack,title='Frenzies',demo=false,showPoints=true}:Props){
  const insets=useSafeAreaInsets(),{colors}=useFrenziesTheme();
  return <View style={{paddingTop:insets.top+8,paddingBottom:12,paddingHorizontal:18,flexDirection:'row',alignItems:'center',backgroundColor:colors.pageBg,minHeight:insets.top+64}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" disabled={!onBack} onPress={onBack} hitSlop={4} style={({pressed})=>({width:44,height:44,borderRadius:12,borderWidth:0.5,borderColor:colors.flow.border,alignItems:'center',justifyContent:'center',opacity:pressed?0.65:1})}><ThinIcon name="back" size={21} color={colors.textPrimary}/></Pressable>
    <View style={{flex:1,alignItems:'center',paddingHorizontal:8}}><Text accessibilityRole="header" style={{fontFamily:fonts.medium,fontSize:18,lineHeight:23,color:colors.textPrimary,textAlign:'center'}}>{title}</Text>{demo&&<Text style={{fontFamily:fonts.medium,fontSize:10,color:colors.textSecondary,marginTop:3}}>PRACTICE</Text>}</View>
    {showPoints?<View accessible accessibilityLabel={`Lifetime Frenzies Points: ${points==null?'unavailable':points}`} style={{flexDirection:'row',alignItems:'center',gap:4,minWidth:58,maxWidth:100,padding:8,borderRadius:16,backgroundColor:colors.header.pillBg}}><ThinIcon name="bolt" size={16} color={colors.header.bolt}/><Text numberOfLines={1} adjustsFontSizeToFit style={{fontFamily:fonts.medium,fontSize:13,color:colors.textPrimary}}>{points==null?'--':points.toLocaleString()}</Text></View>:<View style={{width:44}}/>}
  </View>;
}
