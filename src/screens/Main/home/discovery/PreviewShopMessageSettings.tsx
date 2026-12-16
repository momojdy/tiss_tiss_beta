import React,{useEffect,useState} from 'react';
import {BackHandler,Pressable,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import {StatusBar} from 'expo-status-bar';
import {MainSettingsHeader} from '../../MainSettingsHeader';
import {MAIN_DARK,useMainStyles} from '../../../../shared/appearance/mainStyles';
import {useMainAppearance} from '../../../../shared/appearance/useAppearance';
import {selectPreviewProducts} from './previewCatalog';
import {getPreviewChatThread,previewBlockedSellers,previewCategoryEnabled,type ChatCategory} from './previewSellerChatModel';
import type {PreviewShopMessagingBridge} from './previewShopNotificationPreferences';

const INK='#1E1B3A',MUTED='#827D8A',ACCENT='#BF008E',LINE='#EEE9ED';
type Page='main'|'orders'|'marketing'|'blacklist';
function Chevron(){
 const {dark}=useMainAppearance();
 return <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={dark?MAIN_DARK.muted:MUTED} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d="m9 6 6 6-6 6"/></Svg>;
}
function Row({title,description,onPress,testID,value}:{title:string;description?:string;onPress?:()=>void;testID?:string;value?:string}){
 const s=useMainStyles(lightStyles);
 const body=<><View style={s.copy}><Text style={s.label}>{title}</Text>{description?<Text style={s.description}>{description}</Text>:null}</View>{value?<Text style={s.value}>{value}</Text>:null}{onPress?<Chevron/>:null}</>;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={title} testID={testID} onPress={onPress} style={s.row}>{body}</Pressable>:<View style={s.row}>{body}</View>;
}
function Toggle({title,description,value,onChange,testID}:{title:string;description?:string;value:boolean;onChange:(value:boolean)=>void;testID:string}){
 const s=useMainStyles(lightStyles);
 const {dark}=useMainAppearance();
 return <View style={s.row}><View style={s.copy}><Text style={s.label}>{title}</Text>{description?<Text style={s.description}>{description}</Text>:null}</View><Switch accessibilityLabel={title} testID={testID} value={value} onValueChange={onChange} trackColor={{false:dark?MAIN_DARK.line:'#E3DEE2',true:dark?MAIN_DARK.pink:'#DBA0C8'}} thumbColor={value?(dark?MAIN_DARK.accent:ACCENT):'#FFF'}/></View>;
}
export function PreviewShopMessageSettings({bridge,onBack}:{bridge?:PreviewShopMessagingBridge;onBack:()=>void}){
 const insets=useSafeAreaInsets();
 const s=useMainStyles(lightStyles);
 const {dark}=useMainAppearance();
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
  <StatusBar style={dark?"light":"dark"}/>
  <MainSettingsHeader title={title} onBack={back} backLabel="Go back" />
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:Math.max(insets.bottom,16)+12}}>
   {!session?empty('Select a shopping market to manage shop messages.'):page==='main'?<>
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
    {sellers.length?sellers.map(shop=><Toggle key={shop.id} title={shop.name} description={getPreviewChatThread(session,shop.id).blocked?'Blacklisted':previewCategoryEnabled(session,shop.id,page)?'Alerts enabled':'Alerts paused'} value={getPreviewChatThread(session,shop.id)[page]} onChange={value=>toggleSeller(shop.id,page,value)} testID={'shop-messages-'+page+'-'+shop.id}/>):empty('Shops will appear after you start a conversation.')}
   </View>}
  </ScrollView>
 </View>;
}
const lightStyles=StyleSheet.create({screen:{flex:1,backgroundColor:'#F7F5F7'},note:{fontSize:11,lineHeight:17,color:MUTED,paddingHorizontal:16,paddingVertical:10},section:{marginBottom:8,backgroundColor:'#FFF',paddingHorizontal:16},row:{minHeight:49,flexDirection:'row',alignItems:'center',gap:9,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},copy:{flex:1,minWidth:0},label:{fontSize:13,lineHeight:19,color:INK,fontWeight:'400'},description:{fontSize:11,lineHeight:17,color:MUTED,fontWeight:'400',marginTop:2},value:{fontSize:12,color:MUTED},action:{fontSize:12,color:ACCENT},empty:{paddingVertical:28,paddingHorizontal:14,alignItems:'center'}});
