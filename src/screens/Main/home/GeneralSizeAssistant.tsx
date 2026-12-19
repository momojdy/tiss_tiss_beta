import React,{useState} from 'react';
import {View,Text,Pressable,StyleSheet,TextInput} from 'react-native';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors} from './discovery/PreviewPrimitives';
import {matchGeneralSize,type GeneralSizeGuide} from '../../../lib/generalSizeGuide';
export function GeneralSizeAssistant({guide,available,selected,onChoose}:{guide:GeneralSizeGuide;available:readonly string[];selected?:string;onChoose:(size:string)=>void}){
 const {styles:s,colors:c}=useCommerceTheme(styles,colors);
 const [first,setFirst]=useState(''),[second,setSecond]=useState('');
 const shoe=guide.kind==='shoe',suggested=matchGeneralSize(guide,available,Number(first),Number(second));
 return <View style={s.body} testID="general-size-assistant">
  <Text accessibilityRole="header" style={s.title}>Size assistant</Text>
  <Text style={s.note}>{shoe?'Enter the internal length of a comfortable shoe in millimeters. This is not your foot length.':'Enter your measurements to match the supplier’s height / weight chart.'}</Text>
  <View style={s.form}><TextInput style={s.input} value={first} onChangeText={v=>setFirst(v.replace(/[^0-9]/g,''))} maxLength={3} keyboardType="number-pad" placeholder={shoe?'Internal length (mm)':'Height (cm)'} placeholderTextColor={c.muted} accessibilityLabel={shoe?'Shoe internal length in millimeters':'Height in centimeters'}/>
  {!shoe?<TextInput style={s.input} value={second} onChangeText={v=>setSecond(v.replace(/[^0-9]/g,''))} maxLength={3} keyboardType="number-pad" placeholder="Weight (kg)" placeholderTextColor={c.muted} accessibilityLabel="Weight in kilograms"/>:null}</View>
  <View style={s.suggestion}><Text style={s.text}>{suggested?'Suggested size: '+suggested:first?'No unique available chart match':'Enter measurements to find a chart match'}</Text>
  {suggested?<Pressable accessibilityRole="button" style={s.select} onPress={()=>onChoose(suggested)}><Text style={s.accent}>{selected===suggested?'Selected':'Select'}</Text></Pressable>:null}</View>
  <Text style={s.note}>Supplier-provided chart · Fit can vary. Only documented sizes are recommended.</Text>
  <Text style={s.title}>{shoe?'Size table · Internal length':'Height / weight guide'}</Text>
  <View style={s.chart}><View style={s.row}><Text style={s.heading}>Size</Text><Text style={s.heading}>{shoe?'mm':'cm / kg'}</Text><Text style={s.heading}>Choose</Text></View>
  {guide.rows.map(row=><Pressable key={row.size} style={s.row} disabled={!available.includes(row.size)} accessibilityRole="button" accessibilityState={{disabled:!available.includes(row.size),selected:selected===row.size}} onPress={()=>onChoose(row.size)}>
   <Text style={selected===row.size?s.accent:s.text}>{row.size}</Text><Text style={s.text}>{'lengthMm'in row?row.lengthMm:row.height.join('–')+' / '+row.weight.join('–')}</Text><Text style={s.note}>{!available.includes(row.size)?'Unavailable':selected===row.size?'Selected':'Select'}</Text>
  </Pressable>)}</View>
 </View>;
}
const styles=StyleSheet.create({body:{padding:16,gap:12,backgroundColor:colors.surface,borderTopWidth:7,borderTopColor:colors.line},title:{fontSize:16,fontWeight:'400',color:colors.ink},note:{fontSize:11,lineHeight:16,color:colors.muted},form:{flexDirection:'row',gap:8},input:{flex:1,minHeight:44,borderWidth:1,borderColor:colors.line,borderRadius:8,paddingHorizontal:10,color:colors.ink},suggestion:{backgroundColor:colors.blush,borderRadius:8,minHeight:54,padding:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},select:{padding:10,backgroundColor:colors.surface,borderRadius:7},text:{fontSize:13,color:colors.ink,flexShrink:1},accent:{fontSize:13,color:colors.accent,fontWeight:'400'},chart:{backgroundColor:colors.blush,borderRadius:8,overflow:'hidden'},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:48,paddingHorizontal:12,gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line},heading:{fontSize:12,fontWeight:'400',color:colors.ink}});
