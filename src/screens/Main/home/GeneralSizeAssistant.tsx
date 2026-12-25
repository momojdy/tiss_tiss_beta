import React,{useState} from 'react';
import {View,Text,Pressable,StyleSheet,TextInput} from 'react-native';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors} from './discovery/PreviewPrimitives';
import {matchGeneralSize,type GeneralSizeGuide} from '../../../lib/generalSizeGuide';
const SIZE_COPY={
 en:['Size assistant','Enter the internal length of a comfortable shoe in millimeters. This is not your foot length.','Enter your measurements to match the supplier’s height / weight chart.','Internal length (mm)','Height (cm)','Weight (kg)','Suggested size: ','No unique available chart match','Enter measurements to find a chart match','Selected','Select','Supplier-provided chart · Fit can vary. Only documented sizes are recommended.','Size table · Internal length','Height / weight guide','Size','Choose','Unavailable'],
 fr:['Guide des tailles','Saisissez la longueur intérieure en millimètres d’une chaussure confortable, et non la longueur de votre pied.','Saisissez vos mesures pour consulter le tableau taille / poids du fournisseur.','Longueur intérieure (mm)','Taille (cm)','Poids (kg)','Taille conseillée : ','Aucune taille disponible ne correspond de manière unique','Saisissez vos mesures','Sélectionnée','Sélectionner','Tableau du fournisseur · La coupe peut varier. Seules les tailles documentées sont conseillées.','Tableau · Longueur intérieure','Guide taille / poids','Taille','Choisir','Indisponible'],
 ht:['Gid gwosè','Antre longè anndan yon soulye ki alèz an milimèt. Se pa longè pye ou.','Antre mezi ou pou konpare ak tablo wotè / pwa founisè a.','Longè anndan (mm)','Wotè (cm)','Pwa (kg)','Gwosè sijere: ','Pa gen yon sèl gwosè disponib ki koresponn','Antre mezi ou','Chwazi deja','Chwazi','Tablo founisè a · Rad ka tonbe diferan. Se gwosè ki nan tablo a sèlman nou sijere.','Tablo · Longè anndan','Gid wotè / pwa','Gwosè','Chwazi','Pa disponib'],
 es:['Guía de tallas','Introduce la longitud interior de un zapato cómodo en milímetros. No es la longitud del pie.','Introduce tus medidas para consultar la tabla de altura / peso del proveedor.','Longitud interior (mm)','Altura (cm)','Peso (kg)','Talla sugerida: ','No hay una única talla disponible que coincida','Introduce tus medidas','Seleccionada','Seleccionar','Tabla del proveedor · El ajuste puede variar. Solo se recomiendan tallas documentadas.','Tabla · Longitud interior','Guía de altura / peso','Talla','Elegir','No disponible'],
 'zh-Hans':['尺码助手','请输入合脚鞋子的内部长度（毫米），不是脚长。','输入您的测量值以匹配供应商的身高和体重表。','内部长度（毫米）','身高（厘米）','体重（千克）','建议尺码：','没有唯一匹配的可选尺码','输入测量值','已选择','选择','供应商尺码表 · 实际穿着效果可能不同。仅推荐有记录的尺码。','尺码表 · 内部长度','身高 / 体重指南','尺码','选择','不可选'],
} as const;
export function GeneralSizeAssistant({locale='en',guide,available,selected,onChoose}:{locale?:keyof typeof SIZE_COPY;guide:GeneralSizeGuide;available:readonly string[];selected?:string;onChoose:(size:string)=>void}){
 const {styles:s,colors:c}=useCommerceTheme(styles,colors);
 const w=SIZE_COPY[locale]??SIZE_COPY.en;
 const [first,setFirst]=useState(''),[second,setSecond]=useState('');
 const shoe=guide.kind==='shoe',suggested=matchGeneralSize(guide,available,Number(first),Number(second.replace(',','.')));
 return <View style={s.body} testID="general-size-assistant">
  <Text accessibilityRole="header" style={s.title}>{w[0]}</Text>
  <Text style={s.note}>{shoe?w[1]:w[2]}</Text>
  <View style={s.form}><TextInput style={s.input} value={first} onChangeText={v=>setFirst(v.replace(/[^0-9]/g,''))} maxLength={3} keyboardType="number-pad" placeholder={shoe?w[3]:w[4]} placeholderTextColor={c.muted} accessibilityLabel={shoe?w[3]:w[4]}/>
  {!shoe?<TextInput style={s.input} value={second} onChangeText={v=>{if(/^\d{0,3}(?:[.,]\d{0,2})?$/.test(v))setSecond(v);}} maxLength={6} keyboardType="decimal-pad" placeholder={w[5]} placeholderTextColor={c.muted} accessibilityLabel={w[5]}/>:null}</View>
  <View style={s.suggestion}><Text style={s.text}>{suggested?w[6]+suggested:first?w[7]:w[8]}</Text>
  {suggested?<Pressable accessibilityRole="button" style={s.select} onPress={()=>onChoose(suggested)}><Text style={s.accent}>{selected===suggested?w[9]:w[10]}</Text></Pressable>:null}</View>
  <Text style={s.note}>{w[11]}</Text>
  <Text style={s.title}>{shoe?w[12]:w[13]}</Text>
  <View style={s.chart}><View style={s.row}><Text style={s.heading}>{w[14]}</Text><Text style={s.heading}>{shoe?'mm':'cm / kg'}</Text><Text style={s.heading}>{w[15]}</Text></View>
  {guide.rows.map(row=><Pressable key={row.size} style={s.row} disabled={!available.includes(row.size)} accessibilityRole="button" accessibilityState={{disabled:!available.includes(row.size),selected:selected===row.size}} onPress={()=>onChoose(row.size)}>
   <Text style={selected===row.size?s.accent:s.text}>{row.size}</Text><Text style={s.text}>{'lengthMm'in row?row.lengthMm:row.height.join('–')+' / '+row.weight.join('–')}</Text><Text style={s.note}>{!available.includes(row.size)?w[16]:selected===row.size?w[9]:w[10]}</Text>
  </Pressable>)}</View>
 </View>;
}
const styles=StyleSheet.create({body:{padding:16,gap:12,backgroundColor:colors.surface,borderTopWidth:7,borderTopColor:colors.line},title:{fontSize:16,fontWeight:'400',color:colors.ink},note:{fontSize:11,lineHeight:16,color:colors.muted},form:{flexDirection:'row',gap:8},input:{flex:1,minHeight:44,borderWidth:1,borderColor:colors.line,borderRadius:8,paddingHorizontal:10,color:colors.ink},suggestion:{backgroundColor:colors.blush,borderRadius:8,minHeight:54,padding:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},select:{padding:10,backgroundColor:colors.surface,borderRadius:7},text:{fontSize:13,color:colors.ink,flexShrink:1},accent:{fontSize:13,color:colors.accent,fontWeight:'400'},chart:{backgroundColor:colors.blush,borderRadius:8,overflow:'hidden'},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:48,paddingHorizontal:12,gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line},heading:{fontSize:12,fontWeight:'400',color:colors.ink}});
