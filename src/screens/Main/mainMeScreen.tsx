import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {bottomNavFullWidthAnchor} from '../../shared/ui/bottomNavigation';
import { useMeCopy } from '../../components/me/useMeCopy';
import {useMainAppearance} from '../../shared/appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../../shared/appearance/mainStyles';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import MeSavingsCard from '../../components/me/MeSavingsCard';
import MePromoBanner from '../../components/me/MePromoBanner';
import MeQuickLinksRow from '../../components/me/MeQuickLinksRow';
import MeOrdersCard from '../../components/me/MeOrdersCard';
import MeServicesRow from '../../components/me/MeServicesRow';
import MeCouponCenter from '../../components/me/MeCouponCenter';
import {WantissBottomDock,type WantissDockIndicators} from '../../shared/ui/WantissBottomDock';

const MAGENTA = '#BF008E';
const INK = '#1E1B3A';
const MUTED = '#73728A';
const DEFAULT_AVATAR = 'https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/MainDefaultAvatar.PNG';

type Props = { onPressBrowsingHistory?:()=>void; onHomePress?:()=>void; onShowcasePress?:()=>void; onMessagesPress?:()=>void; onCartPress?:()=>void; dockIndicators?:WantissDockIndicators; previewCartCount?:number; onBusinessSpacePress?:()=>void; onAvatarPress?:()=>void; onNamePress?:()=>void; onQRPress?:()=>void; onMembershipPress?:()=>void; onMemberCenterPress?:()=>void; onAddressPress?:()=>void; onWalletPress?:()=>void; onSettingsPress?:()=>void; onPromoPress?:()=>void };
const useMeStyles=()=>useMainStyles(styles);
function ActionItem({label,icon,onPress}:{label:string;icon:React.ReactNode;onPress?:()=>void}){const t=useMeCopy();const styles = useMeStyles();return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} onPress={onPress} hitSlop={8} style={styles.action}><View style={styles.actionIcon}>{icon}</View><Text style={styles.actionLabel} adjustsFontSizeToFit minimumFontScale={0.75} numberOfLines={1}>{t(label)}</Text></Pressable>}
function FeedTab({label,active,onPress}:{label:string;active:boolean;onPress:()=>void}){const t=useMeCopy();const styles = useMeStyles();return <Pressable onPress={onPress} style={styles.feedTabPressable}><Text style={[styles.feedTab,active&&styles.feedTabActive]}>{t(label)}</Text><View style={[styles.feedTabDivider,active&&styles.feedTabDividerActive]}/></Pressable>}

const FEED_TABS=[
  {key:'forYou',label:'For You'},
  {key:'favorites',label:'My Favorites'},
  {key:'reviews',label:'My Reviews'},
] as const;

function FeedTabs({activeTab,onChange}:{activeTab:'forYou'|'favorites'|'reviews';onChange:(tab:'forYou'|'favorites'|'reviews')=>void}){const styles = useMeStyles();return <View style={styles.feedTabs}>{FEED_TABS.map(tab=><FeedTab key={tab.key} label={tab.label} active={activeTab===tab.key} onPress={()=>onChange(tab.key)}/>)}</View>}

function feedTitle(tab:'forYou'|'favorites'|'reviews'){if(tab==='favorites')return 'My Favorites';if(tab==='reviews')return 'My Reviews';return 'For You'}

function MeContent({onPressBrowsingHistory,onHomePress,onShowcasePress,onMessagesPress,onCartPress,dockIndicators,previewCartCount,onBusinessSpacePress,onAvatarPress,onNamePress,onQRPress,onMembershipPress,onMemberCenterPress,onAddressPress,onWalletPress,onSettingsPress,onPromoPress}:Props){
  const t = useMeCopy();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainmescreen");

  const insets=useSafeAreaInsets();const {dark}=useMainAppearance();const styles = useMeStyles();const ink=dark?MAIN_DARK.ink:INK,muted=dark?MAIN_DARK.muted:MUTED;
  const [fullName,setFullName]=useState('');
  const [isFeedMode,setIsFeedMode]=useState(false);
  const [activeTab,setActiveTab]=useState<'forYou'|'favorites'|'reviews'>('forYou');
  const membershipTier='Basic';

  const loadProfile=useCallback(async()=>{
    try{
      const {data:{user}}=await supabase.auth.getUser();
      if(!user?.id)return;

      const {data,error}=await supabase
        .from('profiles')
        .select('full_name')
        .eq('id',user.id)
        .maybeSingle();

      if(error)return;
      setFullName((data?.full_name??'').trim());
    }catch{}
  },[]);

  useEffect(()=>{
    loadProfile();
  },[loadProfile]);

  const selectTab=(tab:'forYou'|'favorites'|'reviews')=>{
    setActiveTab(tab);
    setIsFeedMode(true);
  };

  return <View style={styles.page}>
    <StatusBar style={dark?'light':'dark'}/>
    <LinearGradient colors={dark?['#392336','#392336','#291E2B',MAIN_DARK.surface]:['#FCE4F1','#FCE4F1','#FDF0F6','#FFFFFF']} locations={[0,.48,.76,1]} style={styles.gradient} pointerEvents="none"/>

    {isFeedMode ? (
      <View style={styles.feedMode}>
        <LinearGradient colors={dark?['#392336','#392336','#291E2B',MAIN_DARK.surface]:['#F8D5E8','#F7D8EA','#FBE8F2','#FFFFFF']} locations={[0,.55,.80,1]} style={[styles.compactHeader,{paddingTop:insets.top+14}]}><Pressable onPress={()=>setIsFeedMode(false)} style={styles.compactHeaderPressable}>
          <Text style={styles.compactName} numberOfLines={1}>{fullName}</Text>
          <Ionicons name="chevron-down" size={18} color={ink}/>
          <View style={styles.compactActions}>
            <ActionItem label={accountCopy("copy_56ef8f20955f", "Address")} icon={<Ionicons name="location-outline" size={18} color={ink}/>} onPress={onAddressPress}/>
            <ActionItem label="Wallet" icon={<Ionicons name="wallet-outline" size={18} color={ink}/>} onPress={onWalletPress}/>
            <ActionItem label={accountCopy("copy_74a883a037bc", "Settings")} icon={<Ionicons name="settings-outline" size={18} color={ink}/>} onPress={onSettingsPress}/>
          </View>
        </Pressable></LinearGradient>

        <View style={styles.feedTabsGap}><FeedTabs activeTab={activeTab} onChange={selectTab}/></View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.feedArea}>
            <Text style={styles.feedAreaText}>{t(feedTitle(activeTab))}</Text>
          </View>
        </ScrollView>
      </View>
    ) : (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header,{paddingTop:insets.top+20}]}>
          <Pressable onPress={onAvatarPress} hitSlop={8} style={styles.avatarButton}>
            <Image source={{uri:DEFAULT_AVATAR}} style={styles.avatar} resizeMode="cover"/>
          </Pressable>

          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Pressable onPress={onNamePress} style={styles.namePressable} hitSlop={4}>
                <Text style={styles.name} numberOfLines={1}>{fullName}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t(accountCopy("copy_b2f55bed51f2", "My Wantiss ID"))} onPress={onQRPress} hitSlop={10} style={styles.qrButton}>
                <Ionicons name="qr-code-outline" size={18} color={muted}/>
              </Pressable>
            </View>

            <View style={styles.memberRow}>
              <Pressable onPress={onMembershipPress} style={styles.membershipBadge}>
                <Text style={styles.membershipText}>{t(membershipTier)}</Text>
              </Pressable>
              <View style={styles.memberDivider}/>
              <Pressable onPress={onMemberCenterPress} hitSlop={6} style={styles.memberCenter}>
                <MaterialCommunityIcons name="card-account-details-outline" size={14} color={MAGENTA}/>
                <Text style={styles.memberCenterText} numberOfLines={1}>{t(accountCopy("copy_7c968fb71f50", "Member"))}</Text>
                <Ionicons name="chevron-forward" size={12} color={ink}/>
              </Pressable>
            </View>
          </View>

          <View style={styles.actions}>
            <ActionItem label={accountCopy("copy_56ef8f20955f", "Address")} icon={<Ionicons name="location-outline" size={18} color={ink}/>} onPress={onAddressPress}/>
            <ActionItem label="Wallet" icon={<Ionicons name="wallet-outline" size={18} color={ink}/>} onPress={onWalletPress}/>
            <ActionItem label={accountCopy("copy_74a883a037bc", "Settings")} icon={<Ionicons name="settings-outline" size={18} color={ink}/>} onPress={onSettingsPress}/>
          </View>
        </View>

        <MeSavingsCard totalSavings={0} onPressSavings={()=>{}} onPressMemberCenter={onMemberCenterPress} onPressRedeemCard={()=>{}}/>
        <MePromoBanner onPressClaim={onPromoPress}/>
        <MeQuickLinksRow onPressBrowsingHistory={onPressBrowsingHistory}/>
        <MeOrdersCard/>
        <MeServicesRow/>
        <MeCouponCenter/>

        <FeedTabs activeTab={activeTab} onChange={selectTab}/>
      </ScrollView>
    )}

    <View pointerEvents="box-none" style={styles.navOuter}><WantissBottomDock activeTab="me" cartCount={previewCartCount} {...dockIndicators} onHomePress={onHomePress} onShowcasePress={onShowcasePress} onMessagesPress={onMessagesPress} onCartPress={onCartPress}/></View>
  </View>
}
export default function MeScreen(props:Props){return <SafeAreaProvider><MeContent {...props}/></SafeAreaProvider>}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#FFFFFF'},gradient:{position:'absolute',top:0,left:0,right:0,height:350},scrollContent:{paddingBottom:105},header:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingBottom:17},avatarButton:{width:52,height:52,alignItems:'center',justifyContent:'center',flexShrink:0},avatar:{width:52,height:52,borderRadius:26,backgroundColor:'#F8D7EA',borderWidth:1.5,borderColor:'#FFFFFF'},profileInfo:{flex:1,minWidth:0,marginLeft:10,justifyContent:'center'},nameRow:{flexDirection:'row',alignItems:'center',minHeight:25},namePressable:{flexShrink:1,minWidth:0},name:{color:INK,fontSize:19,lineHeight:23,fontWeight:'700',letterSpacing:-.25},qrButton:{width:20,height:20,marginLeft:7,alignItems:'center',justifyContent:'center',flexShrink:0},memberRow:{flexDirection:'row',alignItems:'center',marginTop:5,minHeight:21},membershipBadge:{width:45,height:15,alignItems:'center',justifyContent:'center',paddingLeft:6,paddingRight:3,borderRadius:11,backgroundColor:MAGENTA},membershipText:{color:'#FFFFFF',fontSize:11,lineHeight:13,fontWeight:'600'},memberDivider:{width:1,height:13,marginHorizontal:8,backgroundColor:'#C9C4D4'},memberCenter:{flexDirection:'row',alignItems:'center',flexShrink:1,minWidth:0},memberCenterText:{marginLeft:2.5,marginRight:2,color:INK,fontSize:10,lineHeight:15,fontWeight:'500',flexShrink:1},actions:{flexDirection:'row',alignItems:'flex-start',paddingLeft:20,flexShrink:0},action:{width:41,alignItems:'center',justifyContent:'flex-start',flexShrink:0},actionIcon:{width:26,height:26,alignItems:'center',justifyContent:'center'},actionLabel:{marginTop:2,color:INK,fontSize:9,lineHeight:12,fontWeight:'500',textAlign:'center'},foundationSpace:{minHeight:0},compactHeader:{position:'relative',zIndex:5,minHeight:72,paddingBottom:10,flexDirection:'row',alignItems:'center',paddingHorizontal:16,borderBottomLeftRadius:14,borderBottomRightRadius:14,overflow:'hidden'},compactHeaderPressable:{flex:1,minHeight:72,paddingBottom:10,flexDirection:'row',alignItems:'center'},compactName:{flex:1,color:INK,fontSize:19,fontWeight:'700',marginRight:6},compactActions:{flexDirection:'row',alignItems:'flex-start',paddingLeft:20,marginLeft:'auto',flexShrink:0},feedMode:{flex:1},feedTabsGap:{marginTop:4},feedTabPressable:{flex:1,alignItems:'center',paddingTop:8},feedTabs:{flexDirection:'row',justifyContent:'space-around',paddingTop:8,paddingBottom:14,backgroundColor:'#FFFFFF'},feedTab:{fontSize:15,fontWeight:'500',color:'#8D8A9F'},feedTabActive:{color:MAGENTA,fontWeight:'500'},feedTabDivider:{alignSelf:'stretch',height:1,marginTop:7,backgroundColor:'#EEEAF0'},feedTabDividerActive:{backgroundColor:MAGENTA},feedArea:{minHeight:520,alignItems:'center',paddingTop:36,backgroundColor:'#FFFFFF'},feedAreaText:{fontSize:16,fontWeight:'500',color:MUTED},navOuter:bottomNavFullWidthAnchor});
