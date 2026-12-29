import React from 'react';
import {Pressable,ScrollView,Text,View,TextInput,type TextProps,type ViewStyle} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {fonts} from '../../../theme/frenziesFonts';
import {flowSizes} from '../../../theme/frenziesTheme';
import FrenziesHeader from '../../../components/frenzies/FrenziesHeader';
import ThinIcon,{type ThinIconName} from '../../../components/frenzies/ThinIcon';
import {useFrenziesTheme} from './useTheme';
export function Copy({children,muted=false,heading=false,style,...props}:TextProps&{muted?:boolean;heading?:boolean}){
 const {colors}=useFrenziesTheme();
 return <Text {...props} style={[{fontFamily:heading?fonts.medium:fonts.regular,fontSize:heading?flowSizes.heading:flowSizes.body,lineHeight:heading?22:19,color:muted?colors.textSecondary:colors.textPrimary},style]}>{children}</Text>;
}
export function PreviewLabel(){const {colors}=useFrenziesTheme();return <View testID="frenzies-preview-label" style={{paddingHorizontal:18,paddingVertical:7,backgroundColor:colors.flow.selected}}><Copy muted style={{fontSize:11}}>Flow preview - example data only. No real payments or rewards.</Copy></View>;}
export function Page({title,onBack,children,dock,testID}:{title:string;onBack:()=>void;children:React.ReactNode;dock?:React.ReactNode;testID?:string}){
 const {colors,dark}=useFrenziesTheme(),insets=useSafeAreaInsets();
 return <View testID={testID} style={{flex:1,backgroundColor:colors.pageBg}}><StatusBar style={dark?'light':'dark'}/><FrenziesHeader title={title} onBack={onBack} showPoints={false}/><PreviewLabel/><ScrollView automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:14,paddingBottom:dock?116:Math.max(24,insets.bottom+20)}}>{children}</ScrollView>{dock}</View>;
}
export function Panel({children,style}:{children:React.ReactNode;style?:ViewStyle}){const {colors}=useFrenziesTheme();return <View style={[{backgroundColor:colors.flow.surface,borderRadius:18,padding:16,gap:10},style]}>{children}</View>;}
export function Button({title,onPress,secondary=false,disabled=false,testID}:{title:string;onPress:()=>void;secondary?:boolean;disabled?:boolean;testID?:string}){
 const {colors}=useFrenziesTheme();return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:44,paddingHorizontal:14,paddingVertical:12,borderRadius:12,justifyContent:'center',alignItems:'center',backgroundColor:secondary?colors.flow.surface:colors.flow.action,opacity:disabled?0.45:pressed?0.7:1})}><Copy style={{fontFamily:fonts.medium,textAlign:'center',color:secondary?colors.textPrimary:colors.flow.onAction}}>{title}</Copy></Pressable>;
}
export function Row({title,detail,onPress,icon,selected=false,testID}:{title:string;detail?:string;onPress?:()=>void;icon?:ThinIconName;selected?:boolean;testID?:string}){
 const {colors}=useFrenziesTheme();const content=<>{icon&&<ThinIcon name={icon} color={colors.textSecondary}/>}<View style={{flex:1,gap:3}}><Copy style={{fontFamily:fonts.medium}}>{title}</Copy>{detail&&<Copy muted style={{fontSize:12}}>{detail}</Copy>}</View>{onPress&&<ThinIcon name={selected?'check':'next'} size={18} color={selected?colors.gameCard.playBg:colors.textSecondary}/>}</>;
 const style:ViewStyle={flexDirection:'row',gap:12,alignItems:'center',paddingVertical:13,paddingHorizontal:12,minHeight:48,borderRadius:12,backgroundColor:selected?colors.flow.selected:colors.flow.surface};
 return onPress?<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{selected}} onPress={onPress} style={({pressed})=>[style,{opacity:pressed?0.7:1}]}>{content}</Pressable>:<View style={style}>{content}</View>;
}
export function Field({label,value,onChange,number=false}:{label:string;value:string;onChange:(s:string)=>void;number?:boolean}){const {colors}=useFrenziesTheme();return <View style={{gap:6}}><Copy muted>{label}</Copy><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType={number?'decimal-pad':'default'} returnKeyType="done" style={{minHeight:44,borderWidth:0.5,borderColor:colors.flow.border,borderRadius:12,padding:12,color:colors.textPrimary,fontFamily:fonts.regular,fontSize:14}}/></View>;}
