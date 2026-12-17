import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useWalletTheme } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';

const BACKGROUND = '#F5F8F3';
const TEXT = '#1A2517';
const MUTED = '#5F6B5A';
const LINE = '#D3DECB';
const TOGGLE_ON = '#8FAF84';
const TOGGLE_OFF = '#C9D4C2';
const CHANNEL_SELECTED = '#8FAF84';

type Props = { onBack?: () => void };
type ChannelPreferences = { security:boolean; transactions:boolean; walletStatus?:boolean; paymentMethods?:boolean; rewards:boolean; support:boolean };
type EmailPreferences = { accountSecurity:boolean; transactionsBilling:boolean; serviceOrderUpdates:boolean; rewardsPromotions:boolean; supportFollowUps:boolean };
type Preferences = { channel:'push'|'email'; push:ChannelPreferences; email:EmailPreferences };

const DEFAULTS: Preferences = {
  channel:'push',
  push:{security:true,transactions:true,walletStatus:true,paymentMethods:true,rewards:true,support:true},
  email:{accountSecurity:true,transactionsBilling:true,serviceOrderUpdates:true,rewardsPromotions:true,supportFollowUps:true},
};

function SettingRow({label,value,onValueChange,disabled}:{label:string;value:boolean;onValueChange:(value:boolean)=>void;disabled:boolean}) {
  const {styles}=useWalletTheme(lightStyles);
  return <View style={styles.row}><Text style={styles.rowLabel}>{label}</Text><Switch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={onValueChange} trackColor={{false:TOGGLE_OFF,true:TOGGLE_ON}} thumbColor="#FFFFFF" ios_backgroundColor={TOGGLE_OFF} /></View>;
}

export default function WalletNotificationSettingsScreen({onBack}:Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletnotificationsettingsscreen");

  const {styles, dark}=useWalletTheme(lightStyles);
  const [preferences,setPreferences]=useState<Preferences>(DEFAULTS);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [saving,setSaving]=useState(false);
  const [saveFailed,setSaveFailed]=useState(false);
  const writeInProgress=useRef(false);

  useEffect(()=>{
    let mounted=true;
    void (async()=>{
      try {
        const {data,error}=await supabase.auth.getUser();
        if (error || !data.user) throw error ?? new Error('Please sign in again.');
        if (!mounted) return;
        const stored=data.user.user_metadata?.wallet_notification_preferences;
        if (stored && typeof stored==='object') {
          const legacy=stored as Record<string,any>;
          setPreferences({
            channel:legacy.channel==='email'?'email':'push',
            push:{...DEFAULTS.push,...(legacy.push&&typeof legacy.push==='object'?legacy.push:{}),
              ...(legacy.push?{}:{security:legacy.security??DEFAULTS.push.security,transactions:legacy.transactions??DEFAULTS.push.transactions,walletStatus:legacy.walletStatus??DEFAULTS.push.walletStatus,paymentMethods:legacy.paymentMethods??DEFAULTS.push.paymentMethods,rewards:legacy.rewards??DEFAULTS.push.rewards,support:legacy.support??DEFAULTS.push.support})},
            email:{...DEFAULTS.email,...(legacy.email&&typeof legacy.email==='object'?legacy.email:{})},
          });
        }
        setStatus('ready');
      } catch {
        if (mounted) setStatus('error');
      }
    })();
    return()=>{mounted=false;};
  },[]);

  const updatePreferences=async(next:Preferences)=>{
    if (status!=='ready' || writeInProgress.current) return;
    writeInProgress.current=true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const {error}=await supabase.auth.updateUser({data:{wallet_notification_preferences:next}});
      if (error) throw error;
      setPreferences(next);
    } catch {
      setSaveFailed(true);
    } finally {
      writeInProgress.current=false;
      setSaving(false);
    }
  };
  const setChannel=(channel:Preferences['channel'])=>updatePreferences({...preferences,channel});
  const setPushToggle=(key:keyof ChannelPreferences,value:boolean)=>updatePreferences({...preferences,push:{...preferences.push,[key]:value}});
  const setEmailToggle=(key:keyof EmailPreferences,value:boolean)=>updatePreferences({...preferences,email:{...preferences.email,[key]:value}});

  return <View style={styles.page}>
    <StatusBar barStyle={dark?'light-content':'dark-content'}/>
    <WalletPageHeader title={accountCopy("copy_da7a1b5acb4f", "Wallet alerts")} onBack={onBack} />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      {status==='loading' ? <ActivityIndicator color={styles.channelText.color} /> : status==='error' ?
        <Text accessibilityRole="alert" style={styles.statusText}>{accountCopy("copy_82987df153e5", "Wallet alerts could not be loaded. Reopen this page to try again.")}</Text> : <>
      {saveFailed && <Text accessibilityRole="alert" style={styles.statusText}>{accountCopy("copy_900e9ae1f41e", "Your preferences could not be saved. Try again.")}</Text>}
      <Text style={styles.sectionLabel}>{accountCopy("copy_cb26bba045fa", "Delivery channel")}</Text>
      <View style={styles.channelControl}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: preferences.channel==='push' }} disabled={saving} onPress={()=>setChannel('push')} style={[styles.channelOption,preferences.channel==='push'&&styles.channelOptionSelected]}><Text style={[styles.channelText,preferences.channel==='push'&&styles.channelTextSelected]}>{accountCopy("copy_a1fa4443fe4a", "Push notifications")}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: preferences.channel==='email' }} disabled={saving} onPress={()=>setChannel('email')} style={[styles.channelOption,preferences.channel==='email'&&styles.channelOptionSelected]}><Text style={[styles.channelText,preferences.channel==='email'&&styles.channelTextSelected]}>{accountCopy("copy_969ccbd3cf63", "Email")}</Text></Pressable>
      </View>
      <View style={styles.rows}>
        {preferences.channel==='push'?<><SettingRow disabled={saving} label={accountCopy("copy_2215f7a5f902", "Security Alerts")} value={preferences.push.security} onValueChange={value=>setPushToggle('security',value)}/><SettingRow disabled={saving} label={accountCopy("copy_3e5136fd4b11", "Transactions")} value={preferences.push.transactions} onValueChange={value=>setPushToggle('transactions',value)}/><SettingRow disabled={saving} label={accountCopy("copy_61bd3ae70cfc", "Wallet Status Updates")} value={preferences.push.walletStatus??true} onValueChange={value=>setPushToggle('walletStatus',value)}/><SettingRow disabled={saving} label={accountCopy("copy_1c41d98640af", "Payment Method Updates")} value={preferences.push.paymentMethods??true} onValueChange={value=>setPushToggle('paymentMethods',value)}/><SettingRow disabled={saving} label={accountCopy("copy_b91b5911a9e8", "Rewards & Points")} value={preferences.push.rewards} onValueChange={value=>setPushToggle('rewards',value)}/><SettingRow disabled={saving} label={accountCopy("copy_e3487fffa513", "Support & Feedback")} value={preferences.push.support} onValueChange={value=>setPushToggle('support',value)}/></>:<><SettingRow disabled={saving} label={accountCopy("copy_4fc94a35be73", "Account & Security")} value={preferences.email.accountSecurity} onValueChange={value=>setEmailToggle('accountSecurity',value)}/><SettingRow disabled={saving} label={accountCopy("copy_750eaeff184a", "Transactions & Billing")} value={preferences.email.transactionsBilling} onValueChange={value=>setEmailToggle('transactionsBilling',value)}/><SettingRow disabled={saving} label={accountCopy("copy_19b8325bdf1f", "Service & Order Updates")} value={preferences.email.serviceOrderUpdates} onValueChange={value=>setEmailToggle('serviceOrderUpdates',value)}/><SettingRow disabled={saving} label={accountCopy("copy_7b2cdabed523", "Rewards & Promotions")} value={preferences.email.rewardsPromotions} onValueChange={value=>setEmailToggle('rewardsPromotions',value)}/><SettingRow disabled={saving} label={accountCopy("copy_3b96180a6e39", "Support Follow-ups")} value={preferences.email.supportFollowUps} onValueChange={value=>setEmailToggle('supportFollowUps',value)}/></>}
      </View>
      </>}
    </ScrollView>
  </View>;
}

const lightStyles = StyleSheet.create({
  page:{flex:1,backgroundColor:BACKGROUND},
  content:{paddingHorizontal:16,paddingTop:20,paddingBottom:40},
  channelControl:{height:50,padding:2,flexDirection:'row',backgroundColor:'#DCE8D2',borderWidth:1,borderColor:LINE,borderRadius:12},
  channelOption:{flex:1,height:44,alignItems:'center',justifyContent:'center',borderRadius:10},
  channelOptionSelected:{backgroundColor:CHANNEL_SELECTED},
  channelText:{color:MUTED,fontSize:14,fontWeight:'500'},
  channelTextSelected:{color:TEXT},
  statusText:{color:MUTED,fontSize:13,lineHeight:18,marginBottom:10},
  sectionLabel:{fontSize:13,color:MUTED,marginBottom:8,fontWeight:'500'},
  rows:{marginTop:18,backgroundColor:'#FFFFFF',borderRadius:14,paddingHorizontal:14},
  row:{minHeight:56,flexDirection:'row',alignItems:'center',paddingVertical:6,paddingHorizontal:2,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},
  rowLabel:{flex:1,color:TEXT,fontSize:14,fontFamily:'Inter_500Medium'},
});
