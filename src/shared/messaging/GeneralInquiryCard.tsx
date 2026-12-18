import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,StyleSheet,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {generalMoney,readGeneralProductCards,readGeneralProductService,type GeneralProduct,type GeneralProductService} from '../../lib/generalCommerce';
import {useGeneralCover} from '../../screens/Main/home/GeneralCoverMedia';
import type {GeneralInquiry} from '../../lib/generalInquiry';
import {conversationPalette,darkConversationPalette} from './ConversationVisuals';

export type InquiryAction='product'|'options'|'buy';
export type GeneralInquiryContext={marketId:string;product:GeneralProduct;active:boolean;onAction:(product:GeneralProduct,action:InquiryAction)=>void};
const asInquiry=(product:GeneralProduct,marketId:string):GeneralInquiry=>({product_id:product.id,market_id:marketId,title:product.title,currency:product.currency,price_minor:product.price_minor});
export function GeneralInquiryCard({inquiry,dark,context,onAction,pending,onSend,onDismiss,busy=false,merchant=false}:{inquiry:GeneralInquiry;dark:boolean;context?:GeneralInquiryContext;onAction?:(product:GeneralProduct,action:InquiryAction)=>void;pending?:boolean;onSend?:()=>void;onDismiss?:()=>void;busy?:boolean;merchant?:boolean}){
 const initial=context?.marketId===inquiry.market_id&&context.product.id===inquiry.product_id?context.product:undefined;
 const [attempt,setAttempt]=useState(0);
 const requestKey=inquiry.market_id+':'+inquiry.product_id+':'+attempt;
 const [resolved,setResolved]=useState<{key:string;product?:GeneralProduct;failed?:boolean}>();
 const [serviceResult,setServiceResult]=useState<{key:string;value:GeneralProductService|null}>();
 const image=useGeneralCover(inquiry.market_id,inquiry.product_id)?.url;
 const product=resolved?.key===requestKey?resolved.product:initial;
 const loading=!(pending&&initial)&&resolved?.key!==requestKey,failed=!!(resolved?.key===requestKey&&resolved.failed);
 const service=serviceResult?.key===requestKey?serviceResult.value:null;
 const p=dark?darkConversationPalette:conversationPalette;
 const surface=dark?darkConversationPalette.incoming:'#FFF',soft=dark?darkConversationPalette.outgoing:'#FBE8EF';
 useEffect(()=>{
  if(pending&&initial)return;
  let alive=true;
  void readGeneralProductCards(inquiry.market_id,[inquiry.product_id]).then(rows=>{
   if(!alive)return;
   const row=rows.find(r=>r.id===inquiry.product_id);
   setResolved({key:requestKey,product:row});
   if(!row)return;
   void readGeneralProductService(inquiry.market_id,inquiry.product_id).then(value=>{if(alive)setServiceResult({key:requestKey,value});}).catch(()=>{});
  }).catch(()=>{if(alive)setResolved({key:requestKey,failed:true});});
  return()=>{alive=false;};
 },[inquiry.market_id,inquiry.product_id,requestKey,pending,initial]);
 const action=onAction??(context?.marketId===inquiry.market_id?context.onAction:undefined);
 const title=product?.title??inquiry.title,price=generalMoney(product?.price_minor??inquiry.price_minor,product?.currency??inquiry.currency);
 const available=!!product?.skus?.some(item=>item.available);
 const benefits=()=>{
  if(!service){Alert.alert('Shopping protections','Returns and fulfillment details are not available for this item.');return;}
  Alert.alert('Returns · Service',[
   service.return_window_days!=null?service.return_window_days>0?service.return_window_days+'-day return window':'No return window listed':'Return window not available',
   service.delivery_available?'Delivery available':null,service.pickup_available?'Store pickup available':null
  ].filter(Boolean).join('\n'));
 };
 if(pending)return <View testID="general-chat-pending-product" style={[s.pendingRow,{backgroundColor:surface}]}>
  <Pressable accessibilityRole="button" disabled={!product||!action||loading} onPress={()=>product&&action?.(product,'product')} style={[s.image,s.pendingImage,{backgroundColor:soft}]}>{image?<Image source={{uri:image}} contentFit="cover" cachePolicy="memory-disk" style={StyleSheet.absoluteFill}/>:<MaterialCommunityIcons name="image-outline" size={23} color={p.muted}/>}</Pressable>
  <View style={s.pendingCopy}><Text numberOfLines={1} style={[s.title,{color:p.ink,marginRight:24}]}>{title}</Text><View style={s.pendingBottom}><Text numberOfLines={1} style={{color:p.accent,fontSize:15,fontWeight:'500',flexShrink:1}}>{price}</Text><Pressable testID="general-chat-send-product" accessibilityRole="button" onPress={onSend} disabled={busy} style={s.sendButton}>{busy?<ActivityIndicator color="#FFF"/>:<Text style={s.primary}>Send product</Text>}</Pressable></View></View>
  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss product context" disabled={busy} onPress={onDismiss} hitSlop={8} style={s.pendingClose}><MaterialCommunityIcons name="close" size={18} color={p.muted}/></Pressable>
 </View>;
 return <View testID="general-chat-product-card"  style={[s.card,{backgroundColor:surface}]}>
  <Pressable accessibilityRole="button" accessibilityLabel={'View '+title} disabled={!product||!action||loading} onPress={()=>product&&action?.(product,'product')} style={s.content}>
   <View style={[s.image,{backgroundColor:soft}]}>{image&&(product||loading)?<Image source={{uri:image}} contentFit="cover" cachePolicy="memory-disk" style={StyleSheet.absoluteFill}/>:<MaterialCommunityIcons name="image-outline" size={23} color={p.muted}/>}</View>
   <View style={s.copy}><Text numberOfLines={1} style={[s.title,{color:p.ink}]}>{title}</Text>
    {service?.delivery_available?<Text style={{fontSize:11,color:dark?'#86C9AE':'#307B68'}}>Delivery available</Text>:service?.pickup_available?<Text style={{fontSize:11,color:dark?'#86C9AE':'#307B68'}}>Store pickup available</Text>:null}
    <Text numberOfLines={1} style={[s.price,{color:p.accent}]}>{price}</Text>
    {!loading&&!product?<Text style={{fontSize:11,color:p.muted}}>{failed?'Could not refresh listing':'Listing unavailable · inquiry price'}</Text>:null}
    {product&&!available?<Text style={{fontSize:11,color:p.muted}}>Out of stock</Text>:null}
   </View>
  </Pressable>
   {failed?<Pressable accessibilityRole="button" onPress={()=>setAttempt(x=>x+1)}><Text style={{color:p.accent,fontSize:12}}>Retry</Text></Pressable>:null}
   {service?<Pressable accessibilityRole="button" onPress={benefits} style={s.benefit}><Text style={{fontSize:11,color:p.muted}}>Returns · Service</Text><MaterialCommunityIcons name="chevron-right" color={p.muted} size={16}/></Pressable>:null}
   {!merchant&&action&&product?<View style={s.actions}><Pressable testID="general-chat-choose-options" accessibilityRole="button" disabled={!available||loading} onPress={()=>action(product,'options')} style={[s.button,{backgroundColor:soft,opacity:available?1:0.5}]}><Text style={{fontSize:12,fontWeight:'600',color:p.accent}}>Choose options</Text></Pressable><Pressable testID="general-chat-buy" accessibilityRole="button" disabled={!available||loading} onPress={()=>action(product,'buy')} style={[s.button,{backgroundColor:'#BF008E',opacity:available?1:0.5}]}><Text style={s.primary}>Buy now</Text></Pressable></View>:null}
 </View>;
}
export function PendingGeneralInquiry({context,dark,busy,onSend,onDismiss}:{context:GeneralInquiryContext;dark:boolean;busy:boolean;onSend:()=>void;onDismiss:()=>void}){
 return <GeneralInquiryCard inquiry={asInquiry(context.product,context.marketId)} context={context} dark={dark} pending busy={busy} onSend={onSend} onDismiss={onDismiss}/>;
}
const s=StyleSheet.create({
 card:{width:280,maxWidth:'100%',borderRadius:10,padding:11,gap:9},pendingRow:{flexDirection:'row',marginHorizontal:10,marginBottom:8,padding:9,borderRadius:7,gap:9,alignItems:'center'},pendingImage:{width:62,height:62},pendingCopy:{flex:1,minWidth:0,alignSelf:'stretch',justifyContent:'space-between'},pendingBottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:4},pendingClose:{position:'absolute',right:8,top:9},sendButton:{minHeight:31,justifyContent:'center',backgroundColor:'#BF008E',borderRadius:6,paddingHorizontal:10},
 content:{flexDirection:'row',gap:10,alignItems:'flex-start'},image:{width:84,height:84,borderRadius:6,overflow:'hidden',justifyContent:'center',alignItems:'center'},
 copy:{flex:1,minWidth:0,gap:6},title:{fontSize:14,fontWeight:'600'},price:{fontSize:18,fontWeight:'600'},
 benefit:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:22},actions:{flexDirection:'row',gap:7},
 button:{flex:1,minHeight:36,borderRadius:6,justifyContent:'center',alignItems:'center',paddingHorizontal:3},primary:{color:'#FFF',fontWeight:'600',fontSize:12}
});
