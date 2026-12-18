import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {categoryName,searchGeneralCategories,type GeneralCategory,useGeneralCategories} from '../../lib/generalCategories';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {Btn,Field,Icon,Loading,useS,useTheme} from './BusinessSpaceShared';

export function GeneralCategoryPicker({data,value,legacyLabel,editable,onChange}:{data:ReturnType<typeof useGeneralCategories>;value:string|null;legacyLabel:string;editable:boolean;onChange:(node:GeneralCategory)=>void}){
 const s=useS(),t=useTheme(),{locale}=useWantissLanguage();
 const [open,setOpen]=useState(false),[parent,setParent]=useState<string|null>(null),[query,setQuery]=useState('');
 const selected=value?data.index.byId.get(value):undefined;
 const path=selected?data.index.path(selected.id).map(n=>categoryName(n,locale)).join(' › '):legacyLabel;
 const current=parent?data.index.byId.get(parent):undefined;
 const choices=useMemo(()=>query.trim()?searchGeneralCategories(data.rows??[],query,locale,true).slice(0,60):data.index.children.get(parent)??[],[query,data.rows,data.index,parent,locale]);
 const choose=(node:GeneralCategory)=>{
  if(node.is_leaf){onChange(node);setOpen(false);setQuery('');setParent(null);}
  else setParent(node.id);
 };
 return <View style={{gap:5}}>
  <Text style={s.label}>Category</Text>
  <Pressable accessibilityRole="button" accessibilityLabel="Choose product category" accessibilityState={{expanded:open,disabled:!editable}} disabled={!editable} onPress={()=>{if(!open)data.retry();setOpen(v=>!v);setParent(null);setQuery('');}} style={[s.row,{minHeight:44,borderWidth:0.5,borderColor:t.line,borderRadius:8,padding:10}]}>
   <Text style={[s.rt,s.g]}>{path||'Choose a product category'}</Text>{editable?<Icon name={open?'chevron-up':'chevron-down'} color={t.mute}/>:null}
  </Pressable>
  {editable&&(!selected?.is_leaf&&legacyLabel)?<Text style={s.mut}>Select a specific product type before submitting this listing.</Text>:null}
  {open?<View style={{gap:7}}>
   <Field value={query} onChangeText={setQuery} placeholder="Search product types" autoCorrect={false}/>
   {current&&!query.trim()?<Pressable onPress={()=>setParent(current.parent_id)} accessibilityRole="button" style={s.row}><Icon name="chevron-left" color={t.blue}/><Text style={s.rt}>{data.index.path(current.id).map(n=>categoryName(n,locale)).join(' › ')}</Text></Pressable>:null}
   {data.loading&&!data.rows?<Loading n={2} h={36}/>:null}
   {data.error?<><Text style={{color:t.bad}}>Categories could not load.</Text><Btn small kind="text" label="Retry" onPress={data.retry}/></>:null}
   {data.rows?<ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:310}}>
    {choices.map(node=><Pressable key={node.id} accessibilityRole="button" accessibilityState={{selected:value===node.id}} onPress={()=>choose(node)} style={[s.row,{paddingVertical:11,borderBottomWidth:0.5,borderColor:t.line}]}>
     <View style={s.g}><Text style={s.rt}>{categoryName(node,locale)}</Text>{query.trim()?<Text style={s.mut}>{data.index.path(node.id).slice(0,-1).map(n=>categoryName(n,locale)).join(' › ')}</Text>:null}</View>
     <Icon name={value===node.id?'check':node.is_leaf?'circle-outline':'chevron-right'} color={value===node.id?t.blue:t.mute}/>
    </Pressable>)}
    {!choices.length?<Text style={s.mut}>No matching categories.</Text>:null}
   </ScrollView>:null}
  </View>:null}
 </View>;
}
