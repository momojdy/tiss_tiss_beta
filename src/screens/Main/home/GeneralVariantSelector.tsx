import React,{useMemo,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {buildGeneralVariantGroups,readVariantDraft,availableVariantChoices,chooseGeneralVariant,type GeneralOptionSku} from '../../../lib/generalVariantOptions';
import {PreviewImage,colors} from './discovery/PreviewPrimitives';
import {formatShoppingPrice,type PreviewProduct,type PreviewSelection} from './discovery/previewTypes';

/** Same server SKU selector in the details, quick Add, cart edit and Buy now sheets. */
export function GeneralVariantSelector({product,variants,selection,onChange,disabled=false}:{
 product:PreviewProduct;variants:readonly GeneralOptionSku[];selection:PreviewSelection;onChange:(value:PreviewSelection)=>void;disabled?:boolean;
}){
 const {colors:theme}=useCommerceTheme({},colors),[grid,setGrid]=useState(false);
 const groups=useMemo(()=>buildGeneralVariantGroups(variants),[variants]);
 const draft=readVariantDraft(groups,selection.options);
 const selected=variants.find(s=>s.id===selection.options.sku);
 const active=!!selected?.available&&selected.stock>0;
 const thumb=(index:number|undefined,size:number)=>index!==undefined&&product.images[index]?<PreviewImage source={product.images[index]} style={{width:size,height:size,borderRadius:5}}/>:null;
 return <View style={{gap:20}} testID="general-grouped-variant-options">
  {groups.map((group,index)=><View key={group.id} style={{gap:9}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
    <Text accessibilityRole="header" style={{color:theme.ink,fontWeight:'600',fontSize:15}}>{group.label} ({group.choices.length})</Text>
    {group.visual&&variants.some(v=>v.photoIndex!==undefined)?<Pressable accessibilityRole="button" accessibilityLabel={grid?'Show list':'Show grid'} onPress={()=>setGrid(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:6,padding:5}}><MaterialCommunityIcons name={grid?'view-list-outline':'view-grid-outline'} size={17} color={theme.ink}/><Text style={{color:theme.muted,fontSize:12}}>{grid?'List':'Grid'}</Text></Pressable>:null}
   </View>
   {group.visual&&!variants.some(v=>v.photoIndex!==undefined)?<Text style={{color:theme.muted,fontSize:12}}>Product photos are shared; variant-specific photos have not been linked.</Text>:null}
   <View style={{flexDirection:group.visual&&!grid?'column':'row',flexWrap:group.visual&&!grid?'nowrap':'wrap',gap:8}}>
    {group.choices.map(choice=>{
     const candidates=availableVariantChoices(variants,groups,draft,index,choice);
     const usable=candidates.filter(s=>s.available&&s.stock>0);
     const checked=draft[group.id]===choice.id;
     const blocked=disabled||!usable.length;
     const photo=candidates.find(v=>v.id===selection.options.sku&&v.photoIndex!==undefined)?.photoIndex??candidates.find(v=>v.photoIndex!==undefined)?.photoIndex;
     const price=usable.length&&usable.every(v=>v.priceMinor===usable[0].priceMinor)?formatShoppingPrice(product,usable[0].priceMinor/100):null;
     return <Pressable key={choice.id} accessibilityRole="radio" accessibilityLabel={group.label+': '+choice.label} accessibilityState={{checked,disabled:blocked}} disabled={blocked}
      onPress={()=>{
       const next=chooseGeneralVariant(variants,groups,draft,index,choice.id);
       if(next)onChange({options:next.options,quantity:next.sku?Math.max(1,Math.min(next.sku.stock,selection.quantity)):1,mediaIndex:next.sku?.photoIndex??photo??selection.mediaIndex});
      }} style={{flexDirection:group.visual&&grid?'column':'row',alignItems:'center',alignSelf:group.visual&&!grid?'flex-start':undefined,gap:8,minHeight:43,padding:8,borderRadius:7,borderWidth:1,borderColor:checked?theme.accent:theme.line,backgroundColor:checked?theme.blush:theme.soft,opacity:blocked&&!checked ? .45 : 1,maxWidth:'100%'}}>
      {group.visual?thumb(photo,grid?74:42):null}
      <Text style={{color:checked?theme.accent:theme.ink,fontSize:13,flexShrink:1}}>{choice.label}</Text>
      {!group.visual&&price?<Text style={{color:checked?theme.accent:theme.muted,fontSize:12}}>{price}</Text>:null}
      {blocked&&!disabled?<Text style={{color:theme.muted,fontSize:11}}>Unavailable</Text>:null}
     </Pressable>;
    })}
   </View>
  </View>)}
  {!active?<Text accessibilityLiveRegion="polite" style={{color:theme.muted,fontSize:12}}>Choose an available combination to continue.</Text>:null}
 </View>;
}
