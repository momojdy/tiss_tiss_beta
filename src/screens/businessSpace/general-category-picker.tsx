import {businessNoticeCopy} from './businessNoticeCopy';
import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {useGeneralCategoryArt} from '../../lib/generalCategoryArt';
import {categoryName,searchGeneralCategories,type GeneralCategory,useGeneralCategories} from '../../lib/generalCategories';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {Btn,Field,Icon,Loading,useS,useTheme} from './BusinessSpaceShared';

export function GeneralCategoryPicker({data,value,legacyLabel,editable,ownerId,onChange}:{ownerId:string;data:ReturnType<typeof useGeneralCategories>;value:string|null;legacyLabel:string;editable:boolean;onChange:(node:GeneralCategory)=>void}){
 const s=useS(),t=useTheme(),{locale}=useWantissLanguage();
 const copy=(source:string)=>businessNoticeCopy(locale,source);
 const [open,setOpen]=useState(false),[parent,setParent]=useState<string|null>(null),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const selected=value?data.index.byId.get(value):undefined;
 const path=selected?data.index.path(selected.id).map(n=>categoryName(n,locale)).join(' › '):legacyLabel;
 const current=parent?data.index.byId.get(parent):undefined;
 const choices=useMemo(()=>query.trim()?searchGeneralCategories(data.rows??[],query,locale,true):data.index.children.get(parent)??[],[query,data.rows,data.index,parent,locale]);
 const actualPage=Math.min(page,Math.max(0,Math.ceil(choices.length/60)-1));
 const shown=choices.slice(actualPage*60,(actualPage+1)*60);
 const art=useGeneralCategoryArt(open?shown:selected?[selected]:[],ownerId);
 const changeQuery=(value:string)=>{setQuery(value);setPage(0);};
 const choose=(node:GeneralCategory)=>{
  if(node.is_leaf){onChange(node);setOpen(false);changeQuery('');setParent(null);}
  else {setParent(node.id);setPage(0);}
 };
 return <View style={{gap:5}}>
  <Text style={s.label}>{copy('Category')}</Text>
  <Pressable accessibilityRole="button" accessibilityLabel={copy('Choose product category')} accessibilityState={{expanded:open,disabled:!editable}} disabled={!editable} onPress={()=>{if(!open)data.retry();setOpen(v=>!v);setParent(null);changeQuery('');}} style={[s.row,{minHeight:44,borderWidth:0.5,borderColor:t.line,borderRadius:8,padding:10}]}>
   {selected&&art.uri(selected)?<Image source={{uri:art.uri(selected)}} contentFit="cover" style={{width:34,height:34,borderRadius:5}}/>:null}<Text style={[s.rt,s.g]}>{path||copy('Choose a product category')}</Text>{editable?<Icon name={open?'chevron-up':'chevron-down'} color={t.mute}/>:null}
  </Pressable>
  {!selected?.is_leaf&&legacyLabel?<Text style={s.mut}>{editable?copy('Select a specific product type before submitting this listing.'):copy('Legacy category. Use Edit and republish product to choose a specific type.')}</Text>:null}
  {open?<View style={{gap:7}}>
   <Field value={query} onChangeText={changeQuery} placeholder={copy('Search product types')} autoCorrect={false}/>
   {current&&!query.trim()?<Pressable onPress={()=>{setParent(current.parent_id);setPage(0);}} accessibilityRole="button" style={s.row}><Icon name="chevron-left" color={t.blue}/><Text style={s.rt}>{data.index.path(current.id).map(n=>categoryName(n,locale)).join(' › ')}</Text></Pressable>:null}
   {data.loading&&!data.rows?<Loading n={2} h={36}/>:null}
   {data.error?<><Text style={{color:t.bad}}>{copy('Categories could not load.')}</Text><Btn small kind="text" label={copy('Retry')} onPress={data.retry}/></>:null}
   {data.rows?<ScrollView key={String(actualPage)} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:310}}>
    {shown.map(node=><Pressable key={node.id} accessibilityRole="button" accessibilityState={{selected:value===node.id}} onPress={()=>choose(node)} style={[s.row,{paddingVertical:11,borderBottomWidth:0.5,borderColor:t.line}]}>
     {art.uri(node)?<Image source={{uri:art.uri(node)}} contentFit="cover" style={{width:32,height:32,borderRadius:5}}/>:null}<View style={s.g}><Text style={s.rt}>{categoryName(node,locale)}</Text>{query.trim()?<Text style={s.mut}>{data.index.path(node.id).slice(0,-1).map(n=>categoryName(n,locale)).join(' › ')}</Text>:null}</View>
     <Icon name={value===node.id?'check':node.is_leaf?'circle-outline':'chevron-right'} color={value===node.id?t.blue:t.mute}/>
    </Pressable>)}
    {choices.length>60?<View style={s.row}>{actualPage>0?<Btn small kind="text" label={copy('Previous')} onPress={()=>setPage(actualPage-1)}/>:null}<Text style={[s.mut,s.g]}>{actualPage*60+1}–{actualPage*60+shown.length}/{choices.length}</Text>{(actualPage+1)*60<choices.length?<Btn small kind="text" label={copy('Next')} onPress={()=>setPage(actualPage+1)}/>:null}</View>:null}
    {art.failed?<Btn small kind="text" label={copy('Retry images')} onPress={art.retry}/>:null}
    {!choices.length?<Text style={s.mut}>{copy('No matching categories.')}</Text>:null}
   </ScrollView>:null}
  </View>:null}
 </View>;
}
