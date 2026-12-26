import {bottomNavPadding} from './bottomNavigation';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {useMainAppearance} from '../appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../appearance/mainStyles';
import React,{useState} from 'react';
import {Image,Pressable,Text,View} from 'react-native';
import Svg,{Path,Circle} from 'react-native-svg';
import {useHome} from '../../screens/Main/home/HomeContentContext';
import {BASE,MAGENTA} from '../../screens/Main/home/homeConstants';
import {s as lightStyles} from '../../screens/Main/home/homeStyles';
import {contrastInk} from '../featurePalette/contract';
import {UnreadDot} from '../featurePalette/UnreadDot';

export type WantissDockTab='home'|'showcase'|'messages'|'cart'|'me';
export type WantissDockActions={onHomePress?:()=>void;onShowcasePress?:()=>void;onMessagesPress?:()=>void;onCartPress?:()=>void;onMePress?:()=>void};
export type WantissDockIndicators={messageCount?:number;messageColor?:string;notificationColor?:string;hasNotifications?:boolean};

const WANTISS_LOGO=BASE+'WantisslogoOuterless.PNG',NAV_MUTED='#9A96A3';

/** Preserve the same icon concepts, footprint and color; thin rounded Wantiss stroke. */
function HomeNavIcon({name,color=NAV_MUTED}:{color?:string;name:'television-play'|'message-text-outline'|'cart-outline'|'emoticon-happy-outline'}){
 return <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  {name==='television-play'?<Path d="M3 5h18v14H3zM8 2l4 3 4-3M10 9l5 3-5 3z"/>:name==='message-text-outline'?<Path d="M3 4h18v13H9l-6 4zM7 9h10M7 12h8"/>:name==='cart-outline'?<><Path d="M2 4h3l3 12h12l2-9H6"/><Circle cx={9} cy={20} r={1.25}/><Circle cx={19} cy={20} r={1.25}/></>:<><Circle cx={12} cy={12} r={9.5}/><Circle cx={8.5} cy={9} r={.65} fill={color} stroke="none"/><Circle cx={15.5} cy={9} r={.65} fill={color} stroke="none"/><Path d="M7 13h10a5 5 0 0 1-10 0z"/></>}
 </Svg>;
}

function NavLabel({children,style}:{children:string;style?:object}){const s=useMainStyles(lightStyles);return <Text style={[s.navLabel,style]}>{children}
    </Text>}

function MessageBadge({count,color}:{count:number;color?:string}){const s=useMainStyles(lightStyles);if(count<=0)return null;
  const label=count>99?'99+':String(count);
  return <View style={[s.messageBadge,color?{backgroundColor:color}:null]}>
    <Text style={[s.messageBadgeText,color?{color:contrastInk(color)}:null]}>{label}
    </Text>
    </View>}

/** One visual contract for the three main buyer docks. Screen owns navigation and placement; no data reads here. */
export function WantissBottomDock({activeTab='home',onHomePress,onShowcasePress,onMessagesPress,onCartPress,onMePress,cartCount=0,messageCount=0,messageColor,notificationColor=MAGENTA,hasNotifications=false}:{activeTab?:WantissDockTab;cartCount?:number}&WantissDockActions&WantissDockIndicators){
 const {t}=useWantissLanguage();const {copy:h,images:im}=useHome();const {dark}=useMainAppearance();const s=useMainStyles(lightStyles);
 const uri=im.logo_asset_key?.trim();
 const bundledLogo=require('../../assets/wantiss-home-logo.png');
 const [failedLogo,setFailedLogo]=useState<string>();
 const color=(tab:WantissDockTab)=>activeTab===tab?(dark?MAIN_DARK.accent:MAGENTA):(dark?MAIN_DARK.muted:NAV_MUTED);
 const labelStyle=(tab:WantissDockTab)=>activeTab===tab?{color:dark?MAIN_DARK.accent:MAGENTA}:undefined;
 const state=(tab:WantissDockTab,action?:()=>void)=>({selected:activeTab===tab,disabled:activeTab!==tab&&!action});
 return <View style={bottomNavPadding} pointerEvents="box-none">
  <View style={s.nav} testID="wantiss-bottom-dock">
    <Pressable testID="home-dock-home" accessibilityRole="button" accessibilityLabel={t('Home')} accessibilityState={state('home',onHomePress)} disabled={state('home',onHomePress).disabled} onPress={onHomePress} style={s.homeButton}>
      <View style={s.homeCircle}>
       <Image source={!uri||uri===WANTISS_LOGO||failedLogo===uri?bundledLogo:{uri}} onError={()=>setFailedLogo(uri)} style={s.homeLogo} resizeMode="contain"/>
      </View>
    </Pressable>
    <Pressable testID="home-dock-showcase" accessibilityRole="button" accessibilityLabel={h.nav_showcase} accessibilityState={state('showcase',onShowcasePress)} disabled={state('showcase',onShowcasePress).disabled} onPress={onShowcasePress} style={s.navButton}>
      <HomeNavIcon name="television-play" color={color('showcase')}/>
      <NavLabel style={labelStyle('showcase')}>{h.nav_showcase}</NavLabel>
    </Pressable>
    <Pressable testID="home-dock-messages" accessibilityRole="button" accessibilityLabel={h.nav_messages} accessibilityState={state('messages',onMessagesPress)} disabled={state('messages',onMessagesPress).disabled} onPress={onMessagesPress} style={s.navButton}>
      <View style={s.messageIconWrap}>
       <HomeNavIcon name="message-text-outline" color={color('messages')}/>
       <MessageBadge count={messageCount} color={messageColor}/>{hasNotifications?<UnreadDot style={s.notificationDot} color={notificationColor} blink label="Unread notifications"/>:null}
      </View>
      <NavLabel style={labelStyle('messages')}>{h.nav_messages}</NavLabel>
    </Pressable>
    <Pressable testID="home-dock-cart" accessibilityRole="button" accessibilityLabel={h.nav_cart} accessibilityState={state('cart',onCartPress)} disabled={state('cart',onCartPress).disabled} onPress={onCartPress} style={s.navButton}>
      {cartCount>0?<View style={s.messageIconWrap}>
       <HomeNavIcon name="cart-outline" color={color('cart')}/>
       <MessageBadge count={cartCount}/>
      </View>:<HomeNavIcon name="cart-outline" color={color('cart')}/>}
      <NavLabel style={labelStyle('cart')}>{h.nav_cart}</NavLabel>
    </Pressable>
    <Pressable testID="home-dock-me" accessibilityRole="button" accessibilityLabel={h.nav_me} accessibilityState={state('me',onMePress)} disabled={state('me',onMePress).disabled} onPress={onMePress} style={s.navButton}>
      <HomeNavIcon name="emoticon-happy-outline" color={color('me')}/>
      <NavLabel style={labelStyle('me')}>{h.nav_me}</NavLabel>
    </Pressable>
  </View>
 </View>;
}
