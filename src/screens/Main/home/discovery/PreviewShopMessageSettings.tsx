import React,{useEffect,useState} from 'react';
import {BackHandler,Pressable,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import {selectPreviewProducts} from './previewCatalog';
import {getPreviewChatThread,previewBlockedSellers,previewCategoryEnabled,type ChatCategory} from './previewSellerChatModel';
import type {PreviewShopMessagingBridge} from './previewShopNotificationPreferences';

const INK='#1E1B3A',MUTED='#827D8A',ACCENT='#BF008E',LINE='#EEE9ED';
type Page='main'|'orders'|'marketing'|'blacklist';
function Chevron({back=false}:{back?:boolean}){
 return <Svg width={back?22:16} height={back?22:16} viewBox="0 0 24 24" fill="none" stroke={back?INK:MUTED} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"><Path d={back?'m15 5-7 7 7 7':'m9 6 6 6-6 6'}/></Svg>;
}
function Row({title,description,onPress,testID,value}:{title:string;description?:string;onPress?:()=>void;testID?:string;value?:string}){
 const body=<><View style={s.copy}><Text style={s.label}>{title}</Text>{description?<Text style={s.description}>{description}</Text>:null}</View>{value?<Text style={s.value}>{value}</Text>:null}{onPress?<Chevron/>:null}</>;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={title} testID={testID} onPress={onPress} style={s.row}>{body}</Pressable>:<View style={s.row}>{body}</View>;
}
function Toggle({title,description,value,onChange,testID}:{title:string;description?:string;value:boolean;onChange:(value:boolean)=>void;testID:string}){
 return <View style={s.row}><View style={s.copy}><Text style={s.label}>{title}</Text>{description?<Text style={s.description}>{description}</Text>:null}</View><Switch accessibilityLabel={title} testID={testID} value={value} onValueChange={onChange} trackColor={{false:'#E3DEE2',true:'#DBA0C8'}} thumbColor={value?ACCENT:'#FFF'}/></View>;
}
export function PreviewShopMessageSettings({bridge,onBack}:{bridge?:PreviewShopMessagingBridge;onBack:()=>void}){
 const insets=useSafeAreaInsets();
 const [page,setPage]=useState<Page>('main');
 const back=()=>{if(page!=='main')setPage('main');else onBack();};
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});return()=>sub.remove();},[page,onBack]);
 const session=bridge?.session;
 // Only real IDs from the local fixture catalogue can appear in these controls.
 const sellers=session?Object.keys(session.threads).flatMap(id=>{const product=selectPreviewProducts({sellerId:id})[0];return product?[{id,name:product.sellerName}]:[];}):[];
 const blocked=session?previewBlockedSellers(session):[];
 const title=page==='main'?'Shop messages':page==='orders'?'Order service':page==='marketing'?'Marketing activities':'Shop blacklist';
 const toggleGlobal=(key:'receiveInApp'|ChatCategory,value:boolean)=>{if(session&&session[key]!==value)bridge?.dispatch({type:'global',action:{type:'toggle',key}});};
 const toggleSeller=(sellerId:string,key:ChatCategory,value:boolean)=>{if(session&&getPreviewChatThread(session,sellerId)[key]!==value)bridge?.dispatch({type:'seller',sellerId,action:{type:'toggle',key}});};
 const empty=(text:string)=><View style={s.empty}><Text style={s.description}>{text}</Text></View>;
 return <View style={s.screen} testID={'shop-message-settings-'+page}>
  <View style={[s.header,{paddingTop:insets.top}]}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={back} style={s.back}><Chevron back/></Pressable><Text numberOfLines={1} style={s.title}>{title}</Text><View style={s.back}/></View>
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:Math.max(insets.bottom,16)+12}}>
   <Text style={s.note}>Design preview · Local preferences only</Text>
   {!session?empty('Select a shopping market to manage sample shop messages.'):page==='main'?<>
    <View style={s.section}>
     <Toggle title="Receive in Wantiss" description="In-app shop message alerts" value={session.receiveInApp} onChange={value=>toggleGlobal('receiveInApp',value)} testID="shop-messages-receive"/>
     <Row title="Customer-service replies" description="Replies stay available in your conversations."/>
    </View>
    <View style={s.section}>
     <Toggle title="Order service" description="Order, shipment and after-sales alerts" value={session.orders} onChange={value=>toggleGlobal('orders',value)} testID="shop-messages-orders"/>
     <Row title="Manage shops" description="Order service by shop" onPress={()=>setPage('orders')} testID="shop-messages-manage-orders"/>
     <Toggle title="Marketing activities" description="New arrivals, offers and shop updates" value={session.marketing} onChange={value=>toggleGlobal('marketing',value)} testID="shop-messages-marketing"/>
     <Row title="Manage shops" description="Marketing activities by shop" onPress={()=>setPage('marketing')} testID="shop-messages-manage-marketing"/>
    </View>
    <View style={s.section}><Row title="Shop blacklist" value={String(sellers.filter(shop=>blocked.includes(shop.id)).length)} onPress={()=>setPage('blacklist')} testID="shop-messages-blacklist"/></View>
   </>:page==='blacklist'?<View style={s.section}>{sellers.filter(shop=>blocked.includes(shop.id)).length?sellers.filter(shop=>blocked.includes(shop.id)).map(shop=><View key={shop.id} style={s.row}><View style={s.copy}><Text style={s.label}>{shop.name}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={'Remove '+shop.name+' from blacklist'} testID={'shop-messages-unblock-'+shop.id} onPress={()=>{if(getPreviewChatThread(session,shop.id).blocked)bridge?.dispatch({type:'seller',sellerId:shop.id,action:{type:'toggle',key:'blocked'}});}} hitSlop={6}><Text style={s.action}>Remove</Text></Pressable></View>):empty('No shops in your blacklist.')}</View>:<View style={s.section}>
    {!session.receiveInApp||!session[page]?<Text style={s.note}>Alerts are paused globally. Individual preferences are retained.</Text>:null}
    {sellers.length?sellers.map(shop=><Toggle key={shop.id} title={shop.name} description={getPreviewChatThread(session,shop.id).blocked?'Blacklisted':previewCategoryEnabled(session,shop.id,page)?'Alerts enabled':'Alerts paused'} value={getPreviewChatThread(session,shop.id)[page]} onChange={value=>toggleSeller(shop.id,page,value)} testID={'shop-messages-'+page+'-'+shop.id}/>):empty('Shops will appear after you start a sample conversation.')}
   </View>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#F7F5F7'},header:{backgroundColor:'#FFF',minHeight:48,flexDirection:'row',alignItems:'center',paddingHorizontal:9},back:{width:36,height:48,alignItems:'center',justifyContent:'center'},title:{flex:1,textAlign:'center',fontFamily:'Inter_400Regular',fontWeight:'400',fontSize:17,color:INK},note:{fontSize:11,lineHeight:17,color:MUTED,paddingHorizontal:16,paddingVertical:10,fontFamily:'Inter_400Regular'},section:{marginBottom:8,backgroundColor:'#FFF',paddingHorizontal:16},row:{minHeight:49,flexDirection:'row',alignItems:'center',gap:9,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},copy:{flex:1,minWidth:0},label:{fontSize:13,lineHeight:19,color:INK,fontFamily:'Inter_400Regular',fontWeight:'400'},description:{fontSize:11,lineHeight:17,color:MUTED,fontFamily:'Inter_400Regular',fontWeight:'400',marginTop:2},value:{fontSize:12,color:MUTED,fontFamily:'Inter_400Regular'},action:{fontSize:12,color:ACCENT,fontFamily:'Inter_400Regular'},empty:{paddingVertical:28,paddingHorizontal:14,alignItems:'center'}});
