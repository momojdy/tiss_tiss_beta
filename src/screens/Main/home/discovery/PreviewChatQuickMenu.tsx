import React, {useEffect,useRef,useState} from 'react';
import {WALLET_DARK} from '../../../../shared/appearance/walletStyles';
import {toggleMainAppearance,useMainAppearance} from '../../../../shared/appearance/useAppearance';
import {Alert,Animated,Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ThinMenuIcon} from '../../../../shared/quickMenu/ThinMenuIcon';
import {primaryQuickActions,secondaryQuickActions,type QuickMenuAction,type QuickMenuInbox} from '../../../../shared/quickMenu/menuContract';
import {menuBackground,contrastInk} from '../../../../shared/featurePalette/contract';
import {useFeaturePalette} from '../../../../shared/featurePalette/useFeaturePalette';
import {colors} from './PreviewPrimitives';
import {selectPreviewProducts} from './previewCatalog';
import {getPreviewChatThread,type PreviewChatSession} from './previewSellerChatModel';

export type ChatQuickMenuPage='menu'|QuickMenuAction;
const logo='https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/WantisslogoOuterless.PNG';

/** Mount in the active modal so notifications stay above the conversation.
 * Never read live inbox, Wallet, account or payment data from this design. */
export function PreviewChatQuickMenu({page,session,sellerId,reducedMotion,onAction,onSeller,onBack,onClose,onAppearanceToggle,inbox,feature='marketplace',testID='preview-chat-quick-menu-sheet',dark:darkOverride}:{dark?:boolean;
  page:ChatQuickMenuPage;feature?:string|null;session?:PreviewChatSession;sellerId?:string;reducedMotion:boolean;inbox?:QuickMenuInbox;testID?:string;
  onAction:(action:QuickMenuAction)=>void;onSeller?:(id:string)=>void;onBack?:()=>void;onClose:()=>void;onAppearanceToggle?:()=>Promise<boolean>;
}){
  const mainAppearance=useMainAppearance();
  const wallet = feature === 'wallet';
  const dark=onAppearanceToggle ? darkOverride ?? false : mainAppearance.ready ? mainAppearance.dark : darkOverride ?? mainAppearance.dark;
  const changingAppearance=useRef(false);
  const activateAction=async(key:QuickMenuAction)=>{
    if(key!=='dark'){onAction(key);return;}
    if(changingAppearance.current)return;
    changingAppearance.current=true;
    try{const ok=await (onAppearanceToggle ? onAppearanceToggle() : toggleMainAppearance());if(ok)onClose();else Alert.alert('Appearance','Could not change appearance. Please try again.');}
    finally{changingAppearance.current=false;}
  };
  const palette=useFeaturePalette(feature);
  const walletInk=dark ? WALLET_DARK.ink : '#1A2517';
  const menuInk=wallet ? walletInk : dark ? '#F5EFF6' : palette.menuText;
  const menuIcon=wallet ? walletInk : dark ? '#F5EFF6' : palette.menuIcon??colors.accent;
  const insets=useSafeAreaInsets(),{height}=useWindowDimensions();
  const [logoFailed,setLogoFailed]=useState(false);
  const position=useRef(new Animated.Value(reducedMotion?0:1)).current;
  useEffect(()=>{
    if(reducedMotion){position.setValue(0);return;}
    const animation=Animated.timing(position,{toValue:0,duration:260,useNativeDriver:true});
    animation.start();return()=>animation.stop();
  },[position,reducedMotion]);
  const actions=[...primaryQuickActions,...secondaryQuickActions];
  const selected=actions.find(item=>item[0]===page);
  const ids=session&&sellerId?[...new Set([sellerId,...Object.keys(session.threads)])]:[];
  const tile=([key,label,icon]:readonly [QuickMenuAction,string,string],primary:boolean)=>
    <Pressable key={key} testID={'preview-chat-quick-'+key} accessibilityRole="button" accessibilityLabel={key==='dark'&&dark?'Light Mode':label}
      onPress={()=>void activateAction(key)} style={[s.tile,{width:primary?'20%':76}]}>
      {key==='home'?<View style={s.logo}>
        {logoFailed?<Text style={s.logoFallback}>W</Text>:<Image source={{uri:logo}} onError={()=>setLogoFailed(true)} style={s.logoImage} resizeMode="contain" accessible={false}/>}
      </View>:<><ThinMenuIcon name={key==='dark'&&dark?'sun':icon} color={menuIcon}/><Text style={[s.label,menuInk?{color:menuInk}:null]}>{key==='dark'&&dark?'Light Mode':label}</Text></>}
      {inbox?.status==='ready'&&(key==='messages'||key==='notifications')&&inbox[key]>0?<View style={[s.count,{backgroundColor:key==='messages'?inbox.messageColor:inbox.notificationColor}]}><Text style={[s.countText,{color:contrastInk(key==='messages'?inbox.messageColor:inbox.notificationColor)}]}>{inbox[key]>99?'99+':inbox[key]}</Text></View>:null}
    </Pressable>;
  const unreadIds=ids.filter(id=>session&&getPreviewChatThread(session,id).unread>0);
  const list=page==='messages'?ids:page==='notifications'?unreadIds:[];
  return <View style={s.layer} accessibilityViewIsModal testID={testID}>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss Wantiss quick menu" onPress={onClose} style={StyleSheet.absoluteFill}/>
    <Animated.View style={[s.sheet,{backgroundColor:dark?(wallet?WALLET_DARK.surface:'#221C27'):menuBackground(palette,wallet?'#F5F8F3':s.sheet.backgroundColor as string),paddingBottom:Math.max(28,insets.bottom+12),maxHeight:height*.88,transform:[{translateY:position.interpolate({inputRange:[0,1],outputRange:[0,Math.min(height,370)]})}]}]}>
      <View style={[s.handle,palette.accent?{backgroundColor:palette.accent}:null]}/>
      <ScrollView style={{marginTop:-8}} contentContainerStyle={{paddingTop:8}} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {page==='menu'?<>
          <View style={s.primary}>{primaryQuickActions.map(item=>tile(item,true))}</View>
          {inbox?.status==='loading'?<Text style={[s.hint,dark&&{color:'#B7ABB9'}]}>Loading unread counts…</Text>:inbox?.status==='unavailable'?<Pressable accessibilityRole="button" onPress={inbox.retry} style={{padding:12}}><Text style={[s.hint,dark&&{color:'#B7ABB9'}]}>Unread counts unavailable · Retry</Text></Pressable>:null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={76} decelerationRate="fast" contentContainerStyle={s.secondary}>
            {secondaryQuickActions.map(item=>tile(item,false))}
          </ScrollView>
        </>:<View style={s.detail}>
          <Text accessibilityRole="header" style={s.title}>{selected?.[1]}</Text>
          {page==='messages'||page==='notifications'?<>
            {list.length?list.map(id=>{
              const item=selectPreviewProducts({sellerId:id})[0];
              if(!item||!session)return null;
              const thread=getPreviewChatThread(session,id);
              return <Pressable key={id} accessibilityRole="button" accessibilityLabel={'Open '+item.sellerName+' conversation'}
                onPress={()=>onSeller?.(id)} style={s.seller}>
                <ThinMenuIcon name="message-circle" color={menuIcon}/>
                <View style={s.grow}><Text numberOfLines={1} style={s.sellerName}>{item.sellerName}</Text>
                  <Text style={[s.hint,dark&&{color:'#B7ABB9'}]}>{thread.unread?thread.unread+' new messages':'Conversation'}</Text></View>
              </Pressable>;
            }):<Text style={[s.hint,dark&&{color:'#B7ABB9'}]}>No new notifications.</Text>}
          </>:<Text style={[s.hint,dark&&{color:'#B7ABB9'}]}>{page==='dark'?'Use the appearance shortcut to switch Main Wantiss between light and dark mode.':'This destination is represented for design only. No live account operation is connected.'}</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel="Back to quick menu" onPress={onBack} style={s.back}><Text style={[s.cancelText,menuInk?{color:menuInk}:null]}>Back to shortcuts</Text></Pressable>
        </View>}
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} style={[s.cancel,dark&&{backgroundColor:wallet?WALLET_DARK.tint:'#302838',borderColor:wallet?WALLET_DARK.line:'#3C3341'}]}><Text style={[s.cancelText,menuInk?{color:menuInk}:null]}>Cancel</Text></Pressable>
      </ScrollView>
    </Animated.View>
  </View>;
}

const s=StyleSheet.create({
  layer:{position:'absolute',top:0,right:0,bottom:0,left:0,zIndex:150,elevation:20,justifyContent:'flex-end',backgroundColor:'rgba(12,8,25,0.45)'},
  sheet:{backgroundColor:'rgba(255,246,252,0.94)',borderTopLeftRadius:26,borderTopRightRadius:26,paddingTop:12},
  handle:{width:38,height:4,borderRadius:3,backgroundColor:colors.accent,alignSelf:'center',marginBottom:22},
  primary:{flexDirection:'row',paddingHorizontal:12},secondary:{paddingHorizontal:12,paddingTop:12},
  tile:{alignItems:'center',minHeight:78,gap:8,paddingHorizontal:2},
  label:{fontSize:10,fontWeight:'600',color:colors.ink,textAlign:'center'},
  logo:{width:56,height:56,borderRadius:28,borderWidth:0.5,borderColor:colors.line,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  logoImage:{width:54,height:54,borderRadius:27},logoFallback:{fontSize:22,fontWeight:'600',color:colors.accent},
  cancel:{marginHorizontal:16,marginTop:14,padding:14,minHeight:44,backgroundColor:'#FFF',borderRadius:14,alignItems:'center',borderWidth:0.5,borderColor:colors.line},
  cancelText:{color:colors.accent,fontSize:13,fontWeight:'600'},detail:{paddingHorizontal:16,gap:10},
  title:{color:colors.ink,fontSize:16,fontWeight:'600'},hint:{color:colors.muted,fontSize:12,lineHeight:18},
  grow:{flex:1,minWidth:0},seller:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line},
  count:{position:'absolute',top:-5,right:3,minWidth:22,height:18,borderRadius:9,paddingHorizontal:4,alignItems:'center',justifyContent:'center'},countText:{color:'#FFF',fontSize:10,fontWeight:'500'},
  sellerName:{fontSize:13,fontWeight:'500',color:colors.ink},back:{minHeight:44,justifyContent:'center',alignItems:'center'},
});
