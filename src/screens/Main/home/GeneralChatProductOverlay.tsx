import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {generalMoney,readGeneralProductService,type GeneralProduct,type GeneralProductService} from '../../../lib/generalCommerce';
import {withShopRequestDeadline} from '../../../lib/generalShopChat';
import {canKeepGeneralChatSelection,initialGeneralChatSelection} from '../../../lib/generalChatSelection';
import {conversationPalette,darkConversationPalette} from '../../../shared/messaging/ConversationVisuals';
import {asShoppingProduct,useGeneralVariantRows,useProductGallery} from './GeneralProductPresentation';
import {GeneralVariantSelector} from './GeneralVariantSelector';
import {PreviewImage} from './discovery/PreviewPrimitives';
import type {PreviewSelection} from './discovery/previewTypes';

export type GeneralChatOverlayDestination=
 {kind:'service';marketId:string;productId:string;title:string}|
 {kind:'options';marketId:string;product:GeneralProduct;selection?:PreviewSelection};
type Props={destination:GeneralChatOverlayDestination;dark:boolean;onClose:()=>void;onKeep?:(selection:PreviewSelection)=>void};
const palette=(dark:boolean)=>dark?darkConversationPalette:conversationPalette;

// Render in the conversation's own top-level view, not an Alert or nested native Modal.
export function GeneralChatProductOverlay({destination,dark,onClose,onKeep}:Props){
 const p=palette(dark),insets=useSafeAreaInsets();
 return <View testID="general-chat-product-overlay" accessibilityViewIsModal style={s.overlay}>
  <Pressable accessibilityRole="button" accessibilityLabel="Close product panel" onPress={onClose} style={StyleSheet.absoluteFill}/>
  <View style={[s.sheet,{backgroundColor:p.incoming,paddingBottom:Math.max(12,insets.bottom)}]}>
   <View style={s.header}><Text accessibilityRole="header" style={[s.heading,{color:p.ink}]}>{destination.kind==='service'?'Returns · Service':'Product options'}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose}><MaterialCommunityIcons name="close" size={24} color={p.ink}/></Pressable></View>
   {destination.kind==='service'?<ServicePanel key={destination.marketId+':'+destination.productId} destination={destination} dark={dark}/>:<OptionsPanel key={destination.marketId+':'+destination.product.id} destination={destination} dark={dark} onKeep={onKeep}/>}
  </View>
 </View>;
}
function ServicePanel({destination,dark}:{destination:Extract<GeneralChatOverlayDestination,{kind:'service'}>;dark:boolean}){
 const p=palette(dark);
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{value:GeneralProductService|null;failed?:boolean}>();
 useEffect(()=>{
  const controller=new AbortController();setResult(undefined);
  void withShopRequestDeadline(()=>readGeneralProductService(destination.marketId,destination.productId),controller.signal)
   .then(value=>{if(!controller.signal.aborted)setResult({value});})
   .catch(()=>{if(!controller.signal.aborted)setResult({value:null,failed:true});});
  return()=>controller.abort();
 },[destination.marketId,destination.productId,attempt]);
 const service=result?.value;
 return <ScrollView testID="general-chat-service-sheet" keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16,paddingBottom:12}}>
  <Text numberOfLines={2} style={{color:p.muted,fontSize:13}}>{destination.title}</Text>
  {!result?<ActivityIndicator color={p.accent}/>:result.failed?<View style={{gap:8}}><Text style={{color:p.ink}}>Could not load service details.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)}><Text style={{color:p.accent}}>Retry</Text></Pressable></View>:!service?<Text style={{color:p.muted}}>This listing is no longer available in the inquiry's market.</Text>:<>
   <ServiceRow title="Returns" detail={service.return_window_days==null?'Return policy not specified':service.return_window_days===0?'No return window listed':service.return_window_days+'-day return window'} icon="keyboard-return" dark={dark}/>
   <ServiceRow title="Delivery" detail={service.delivery_available?'Available · final delivery depends on your address':'Not currently offered in this market'} icon="truck-outline" dark={dark}/>
   <ServiceRow title="Store pickup" detail={service.pickup_available?'Available':'Not currently offered in this market'} icon="storefront-outline" dark={dark}/>
  </>}
 </ScrollView>;
}
function ServiceRow({title,detail,icon,dark}:{title:string;detail:string;icon:React.ComponentProps<typeof MaterialCommunityIcons>['name'];dark:boolean}){
 const p=palette(dark);
 return <View style={{flexDirection:'row',alignItems:'flex-start',gap:12}}><MaterialCommunityIcons name={icon} color={p.accent} size={22}/><View style={{flex:1,gap:5}}><Text style={{color:p.ink,fontSize:15,fontWeight:'600'}}>{title}</Text><Text style={{color:p.muted,fontSize:13,lineHeight:19}}>{detail}</Text></View></View>;
}
function OptionsPanel({destination,dark,onKeep}:{destination:Extract<GeneralChatOverlayDestination,{kind:'options'}>;dark:boolean;onKeep?:Props['onKeep']}){
 const p=palette(dark),product=destination.product;
 const photos=useProductGallery(destination.marketId,product.id);
 const variants=useGeneralVariantRows(product,destination.marketId,photos);
 const listing=asShoppingProduct(product,photos);
 const [selection,setSelection]=useState(()=>initialGeneralChatSelection(product,destination.selection));
 const selected=variants.find(row=>row.id===selection.options.sku);
 const image=listing.images[selected?.photoIndex??selection.mediaIndex]??listing.images[0];
 const valid=canKeepGeneralChatSelection(product,selection);
 const quantity=(delta:number)=>setSelection(previous=>({...previous,quantity:Math.max(1,Math.min(selected?.stock??1,previous.quantity+delta))}));
 return <>
  <ScrollView testID="general-chat-options-sheet" keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:15,paddingBottom:12}}>
   <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
    {image?<PreviewImage source={image} style={{width:84,height:84,borderRadius:6}}/>:<View style={{width:84,height:84,borderRadius:6,backgroundColor:p.outgoing,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="image-outline" size={25} color={p.muted}/></View>}
    <View style={{flex:1,gap:7}}><Text numberOfLines={2} style={{fontSize:14,color:p.ink}}>{product.title}</Text>
     <Text style={{fontSize:20,fontWeight:'600',color:p.accent}}>{generalMoney(selected?.priceMinor??product.price_minor,product.currency)}</Text>
     <Text style={{fontSize:12,color:p.muted}}>{valid?'In stock':'Choose an available combination'}</Text></View>
   </View>
   <GeneralVariantSelector product={listing} variants={variants} selection={selection} onChange={setSelection}/>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:p.ink,fontSize:14}}>Quantity</Text><View style={{flexDirection:'row',alignItems:'center',backgroundColor:p.outgoing,borderRadius:8}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={selection.quantity<=1} onPress={()=>quantity(-1)} style={s.quantity}><Text style={{color:p.ink,fontSize:19}}>−</Text></Pressable>
    <Text style={{color:p.ink,minWidth:28,textAlign:'center'}}>{selection.quantity}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={!valid||selection.quantity>=(selected?.stock??0)} onPress={()=>quantity(1)} style={s.quantity}><Text style={{color:p.ink,fontSize:19}}>+</Text></Pressable></View></View>
  </ScrollView>
  <Pressable testID="general-chat-keep-selection" accessibilityRole="button" accessibilityState={{disabled:!valid}} disabled={!valid} onPress={()=>onKeep?.({...selection,options:{sku:selection.options.sku},mediaIndex:selected?.photoIndex??selection.mediaIndex})} style={[s.primary,{opacity:valid?1:0.45}]}><Text style={{color:'#FFF',fontWeight:'600',fontSize:15}}>Keep selection</Text></Pressable>
 </>;
}
const s=StyleSheet.create({
 overlay:{...StyleSheet.absoluteFill,zIndex:120,elevation:40,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.42)'},
 sheet:{maxHeight:'88%',borderTopLeftRadius:15,borderTopRightRadius:15,paddingHorizontal:15,paddingTop:15,gap:13},
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:5},heading:{fontSize:17,fontWeight:'600'},
 primary:{backgroundColor:'#BF008E',borderRadius:9,minHeight:44,alignItems:'center',justifyContent:'center'},
 quantity:{width:40,height:38,alignItems:'center',justifyContent:'center'}
});
