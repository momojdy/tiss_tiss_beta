import React from 'react';
import {Pressable,Text,View} from 'react-native';
import {buildGeneralVariantGroups,type VariantDraft} from '../../lib/generalVariantOptions';
import {useTheme} from './BusinessSpaceShared';
export type MerchantVariantRow={id:string;name:string;option_values?:Record<string,string>|null;stock?:number|null;active?:boolean};
/** Merchant editing groups the saleable combinations without changing their IDs or inventory. */
export function merchantVariantGroups(rows:readonly MerchantVariantRow[]){
 return buildGeneralVariantGroups(rows.map(row=>({id:row.id,name:row.name,available:true,stock:row.stock??0,priceMinor:0,optionValues:row.option_values})));
}
export function merchantVariantMatches(rows:readonly MerchantVariantRow[],draft:VariantDraft){
 const groups=merchantVariantGroups(rows);
 const appearance=groups.find(g=>g.id==='appearance');
 if(appearance&&appearance.choices.length>1&&!draft.appearance)return [];
 return rows.filter(row=>groups.every(g=>!draft[g.id]||g.choices.some(c=>c.id===draft[g.id]&&c.skuIds.includes(row.id))));
}
export function GeneralMerchantVariantFilter({rows,value,onChange}:{rows:readonly MerchantVariantRow[];value:VariantDraft;onChange:(draft:VariantDraft)=>void}){
 const t=useTheme(),groups=merchantVariantGroups(rows);
 const structured=groups.length>1||groups[0]?.id!=='variant';
 if(!structured||!groups.length)return null;
 return <View style={{gap:8,paddingVertical:4}}>
  {groups.map((g,index)=>{
   const choices=g.choices.filter(c=>groups.slice(0,index).every(prev=>!value[prev.id]||prev.choices.some(p=>p.id===value[prev.id]&&p.skuIds.some(id=>c.skuIds.includes(id)))));
   return <View key={g.id} style={{gap:5}}><Text style={{fontSize:12,color:t.mute}}>{g.label}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>
    {choices.map(c=><Pressable accessibilityRole="radio" accessibilityState={{checked:value[g.id]===c.id}} key={c.id} onPress={()=>{const next={...value,[g.id]:value[g.id]===c.id?'':c.id};for(const later of groups.slice(index+1))delete next[later.id];onChange(next);}} style={{paddingHorizontal:10,minHeight:32,justifyContent:'center',backgroundColor:value[g.id]===c.id?t.soft:t.chip,borderRadius:6}}><Text style={{fontSize:12,color:value[g.id]===c.id?t.blue:t.ink}}>{c.label}</Text></Pressable>)}
   </View></View>;
  })}
  {groups.some(g=>g.id==='appearance'&&g.choices.length>1)&&!value.appearance?<Text style={{fontSize:12,color:t.mute}}>Choose a design or color to manage its variants.</Text>:null}
 </View>;
}
