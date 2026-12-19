import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import React,{useMemo,useState} from 'react';
import {Modal,Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {buildGeneralVariantGroups,readVariantDraft,availableVariantChoices,chooseGeneralVariant,type GeneralOptionSku} from '../../../lib/generalVariantOptions';
import {PreviewImage,colors} from './discovery/PreviewPrimitives';
import {formatShoppingPrice,type PreviewProduct,type PreviewSelection} from './discovery/previewTypes';

/** Use the same grouped SKU picker for product details, quick Add, cart edit and Buy now. */
export function GeneralVariantSelector({product,variants,selection,onChange,disabled=false}:{
 product:PreviewProduct;variants:readonly GeneralOptionSku[];selection:PreviewSelection;onChange:(value:PreviewSelection)=>void;disabled?:boolean;
}){
 const {colors:theme}=useCommerceTheme({},colors),[grid,setGrid]=useState(true),[enlarged,setEnlarged]=useState<number>();
 const insets=useSafeAreaInsets();
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 const groups=useMemo(()=>buildGeneralVariantGroups(variants),[variants]);
 const draft=readVariantDraft(groups,selection.options);
 const selected=variants.find(s=>s.id===selection.options.sku);
 const active=!!selected?.available&&selected.stock>0;
 return <View style={{gap:12}} testID="general-grouped-variant-options">
  {groups.map((group,index)=>{
   const hasPhotos=group.visual&&group.choices.some(choice=>variants.some(v=>choice.skuIds.includes(v.id)&&v.photoIndex!==undefined&&!!product.images[v.photoIndex]));
   const visualGrid=hasPhotos&&grid;
   return <View key={group.id} style={{paddingBottom:12,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:33}}>
     <Text accessibilityRole="header" style={{color:theme.ink,fontSize:13,lineHeight:19}}>{t(group.label)} ({group.choices.length})</Text>
     {hasPhotos?<Pressable accessibilityRole="button" accessibilityLabel={t(grid?'Show list':'Show grid')} onPress={()=>setGrid(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:32}}><MaterialCommunityIcons name={grid?'view-list-outline':'view-grid-outline'} size={15} color={theme.ink}/><Text style={{color:theme.muted,fontSize:12}}>{t(grid?'List':'Grid')}</Text></Pressable>:null}
    </View>
    {group.visual&&!hasPhotos?<Text style={{color:theme.muted,fontSize:11}}>{t('Variant-specific photos have not been linked.')}</Text>:null}
    <View style={{flexDirection:hasPhotos&&!grid?'column':'row',flexWrap:hasPhotos&&!grid?'nowrap':'wrap',justifyContent:visualGrid?'space-between':'flex-start',rowGap:8,columnGap:visualGrid?0:7}}>
     {group.choices.map(choice=>{
      const candidates=availableVariantChoices(variants,groups,draft,index,choice);
      const usable=candidates.filter(s=>s.available&&s.stock>0);
      const checked=draft[group.id]===choice.id;
      const blocked=disabled||!usable.length;
      const photo=candidates.find(v=>v.id===selection.options.sku&&v.photoIndex!==undefined)?.photoIndex??candidates.find(v=>v.photoIndex!==undefined)?.photoIndex;
      const image=photo===undefined?undefined:product.images[photo];
      const price=usable.length&&usable.every(v=>v.priceMinor===usable[0].priceMinor)?formatShoppingPrice(product,usable[0].priceMinor/100):null;
      return <View key={choice.id} style={{width:visualGrid?'31.7%':undefined,maxWidth:'100%',position:'relative',alignSelf:hasPhotos&&!grid?'flex-start':undefined}}>
       <Pressable accessibilityRole="radio" accessibilityLabel={t(group.label)+': '+(choice.displayLabel??choice.label)} accessibilityState={{checked,disabled:blocked}} disabled={blocked}
        onPress={()=>{
         const next=chooseGeneralVariant(variants,groups,draft,index,choice.id);
         if(next)onChange({options:next.options,quantity:next.sku?Math.max(1,Math.min(next.sku.stock,selection.quantity)):1,mediaIndex:next.sku?.photoIndex??photo??selection.mediaIndex});
        }} style={{flexDirection:visualGrid?'column':'row',alignItems:visualGrid?'stretch':'center',gap:hasPhotos?4:5,minHeight:32,paddingHorizontal:hasPhotos?0:8,borderRadius:5,borderWidth:0.5,borderColor:checked?theme.accent:'transparent',backgroundColor:checked?theme.blush:theme.soft,opacity:blocked&&!checked ? .45 : 1,overflow:'hidden'}}>
        {hasPhotos?(image?<PreviewImage source={image} style={visualGrid?{width:'100%',aspectRatio:1,borderRadius:4}:{width:44,height:44,borderRadius:4}}/>:<View style={{width:visualGrid?'100%':44,aspectRatio:1,backgroundColor:theme.soft,justifyContent:'center',alignItems:'center'}}><MaterialCommunityIcons name="image-outline" color={theme.muted} size={22}/></View>):null}
        <Text numberOfLines={2} style={{color:checked?theme.accent:theme.ink,fontSize:11,lineHeight:16,paddingVertical:5,paddingHorizontal:hasPhotos?5:0,flexShrink:1}}>{choice.displayLabel??choice.label}</Text>
        {!group.visual&&price?<Text style={{color:checked?theme.accent:theme.muted,fontSize:10}}>{price}</Text>:null}
        {blocked&&!disabled?<Text style={{color:theme.muted,fontSize:10,paddingHorizontal:4}}>{t('Unavailable')}</Text>:null}
       </Pressable>
       {visualGrid&&image&&photo!==undefined?<Pressable accessibilityRole="button" accessibilityLabel={t('Enlarge {label}',{label:choice.displayLabel??choice.label})} onPress={()=>setEnlarged(photo)} style={{position:'absolute',left:4,top:4,width:24,height:24,borderRadius:4,backgroundColor:'rgba(24,16,23,.65)',alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="fullscreen" color="#fff" size={16}/></Pressable>:null}
      </View>;
     })}
    </View>
   </View>;
  })}
  {!active?<Text accessibilityLiveRegion="polite" style={{color:theme.muted,fontSize:12}}>{t('Choose an available combination to continue.')}</Text>:null}
  {enlarged!==undefined&&product.images[enlarged]?<Modal visible animationType="fade" onRequestClose={()=>setEnlarged(undefined)}><View style={{flex:1,backgroundColor:theme.surface,paddingTop:insets.top,paddingBottom:insets.bottom}}><Pressable accessibilityRole="button" accessibilityLabel={t("Close product image")} onPress={()=>setEnlarged(undefined)} style={{alignSelf:'flex-end',padding:12}}><MaterialCommunityIcons name="close" size={26} color={theme.ink}/></Pressable><PreviewImage source={product.images[enlarged]} contentFit="contain" style={{flex:1,width:'100%'}}/></View></Modal>:null}
 </View>;
}
