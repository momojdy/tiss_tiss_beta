import { PreviewPhoneAlerts } from './PreviewPhoneAlerts';
import { useAccountText, useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import WalletNotificationSettingsScreen from '../Wallet/WalletNotificationSettingsScreen';
import { MainSettingsHeader } from './MainSettingsHeader';
import {useWantissLanguage,saveWantissLanguage} from '../../lib/wantissLanguage';
import {WANTISS_LANGUAGES} from '../../lib/locales';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { MAIN_DARK, useMainStyles } from '../../shared/appearance/mainStyles';
import { useMainAppearance } from '../../shared/appearance/useAppearance';
import {PreviewShopMessageSettings} from './home/discovery/PreviewShopMessageSettings';
import type {PreviewShopMessagingBridge} from './home/discovery/previewShopNotificationPreferences';

const StatusBarCompat: any = StatusBar;

export type SettingsDetailKey = 'language' | 'regionCurrency' | 'notifications' | 'privacy' | 'help' | 'about';
type Props = { screen: SettingsDetailKey; onBack: () => void; initialSubject?:string; shopMessaging?:PreviewShopMessagingBridge };
const INK = '#1E1B3A', MUTED = '#8D8997', PINK = '#FCE4F1', LINE = '#F0EDF0';
const TITLES: Record<SettingsDetailKey,string> = { language:'Language', regionCurrency:'Region & Currency', notifications:'Notifications', privacy:'Privacy & Permissions', help:'Help Center', about:'About Wantiss' };
const LANGUAGES = [...WANTISS_LANGUAGES].sort((a,b)=>['en','ht','fr','es','zh-Hans'].indexOf(a.code)-['en','ht','fr','es','zh-Hans'].indexOf(b.code));
const REGIONS = ['Haiti','United States','Dominican Republic','Canada','Philippines','France'];
const CURRENCIES = [
 { code: 'USD', name: 'US Dollar' },
 { code: 'HTG', name: 'Haitian Gourde' },
 { code: 'DOP', name: 'Dominican Peso' },
 { code: 'PHP', name: 'Philippine Peso' },
 { code: 'CAD', name: 'Canadian Dollar' },
] as const;
const DEFAULT_NOTIFICATIONS = {orders:true,promotions:true,account:true,wallet:true};
type NotificationChange = {key:keyof typeof DEFAULT_NOTIFICATIONS;value:boolean};
const SUPPORT_FEEDBACK = {
 invalid: {title:'Add a subject and message', detail:'Tell our support team what you need help with.'},
 failed: {title:'Could not submit request', detail:'Please try again later.'},
 sent: {title:'Request sent', detail:'Your support request has been submitted.'},
} as const;

export default function SettingsDetailScreen({screen,onBack,initialSubject='',shopMessaging}:Props) {
  const tx = useAccountText();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainsettingsdetailscreen");

 const {dark}=useMainAppearance();
 const styles=useMainStyles(lightStyles);
 const ink=dark?MAIN_DARK.ink:INK;
 const muted=dark?MAIN_DARK.muted:MUTED;
 const unselected=dark?MAIN_DARK.muted:'#B8B4BD';
 const [notificationDetails,setNotificationDetails]=useState<'wallet'|'shop'|null>(null);
 useEffect(()=>{setNotificationDetails(null);},[screen]);
 const [loadState,setLoadState]=useState<'loading'|'ready'|'error'>('loading');
 const loadRequest=useRef(0);
 const settingsUser=useRef<string|null>(null);
 const preferenceWrite=useRef(false);
 const [saving,setSaving]=useState(false);
 const [saved,setSaved]=useState(false);
 const [failedNotification,setFailedNotification]=useState<NotificationChange|null>(null);
 const [failedRegion,setFailedRegion]=useState<string|null>(null);
 const [failedCurrency,setFailedCurrency]=useState<string|null>(null);
 const {locale,t,owner,ready,saving:languageSaving}=useWantissLanguage();
 const [region,setRegion]=useState('Haiti');
 const [currency,setCurrency]=useState('USD');
 const [notifications,setNotifications]=useState(DEFAULT_NOTIFICATIONS);
 const [privacy,setPrivacy]=useState({personalization:true,analytics:false});
 const [email,setEmail]=useState('');
 const [message,setMessage]=useState('');
 const [subject,setSubject]=useState(initialSubject);
 const [sending,setSending]=useState(false);
 const supportWrite=useRef(false);
 const [supportFeedback,setSupportFeedback]=useState<keyof typeof SUPPORT_FEEDBACK|null>(null);
 const [deviceNotifications,setDeviceNotifications]=useState<'granted'|'denied'|'undetermined'|'unsupported'>('undetermined');
 const settingsUnavailable=loadState==='error'&&(screen==='notifications'||screen==='regionCurrency'||screen==='privacy');
 const load=useCallback(async()=>{
  const request=++loadRequest.current;
  const isCurrent=()=>loadRequest.current===request;
  settingsUser.current=null;
  setLoadState('loading');
  try {
   const {data:{user},error:userError}=await supabase.auth.getUser(); if(userError) throw userError;
   if(!user) throw new Error('Please sign in again.');
   if(!isCurrent())return;
   setEmail(user.email??'');
   try {
    const permission=await Notifications.getPermissionsAsync();
    if(isCurrent())setDeviceNotifications(permission.granted?'granted':permission.status==='denied'?'denied':'undetermined');
   }catch{
    if(isCurrent())setDeviceNotifications('unsupported');
   }
   if(!isCurrent())return;
   const {data,error}=await supabase.from('user_settings').select('*').eq('user_id',user.id).maybeSingle();
   if(error) throw error;
   if(!isCurrent())return;
   const {data:profile,error:profileError}=await supabase.from('profiles').select('preferred_currency').eq('id',user.id).maybeSingle();if(profileError)throw profileError;
   if(!isCurrent())return;
   if(data){setRegion(data.region??'Haiti');setCurrency(data.currency??profile?.preferred_currency??'USD');setNotifications({...DEFAULT_NOTIFICATIONS,...(data.notification_preferences??{})});setPrivacy({...{personalization:true,analytics:false},...(data.privacy_preferences??{})});}else{setCurrency(profile?.preferred_currency??'USD');}
   settingsUser.current=user.id;
   setLoadState('ready');
  }catch{
   if(isCurrent())setLoadState('error');
  }
 },[]);
 useEffect(()=>{
  void load();
  return()=>{loadRequest.current++;settingsUser.current=null;};
 },[load]);
 const persistPrivacy=async(next:typeof privacy)=>{
  const userId=settingsUser.current;
  if(!userId||loadState!=='ready')return;
  setSaving(true);setSaved(false);
  try {
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||user?.id!==userId)throw new Error('Please sign in again.');
   if(settingsUser.current!==userId)return;
   const patch={privacy_preferences:next,updated_at:new Date().toISOString()};
   const {data:updated,error:updateError}=await supabase.from('user_settings').update(patch).eq('user_id',userId).select('user_id').maybeSingle();
   if(updateError)throw updateError;
   if(settingsUser.current!==userId)return;
   if(!updated){
    const {data:created,error:createError}=await supabase.from('user_settings').upsert({...patch,user_id:userId,currency},{onConflict:'user_id',ignoreDuplicates:true}).select('user_id').maybeSingle();
    if(createError||!created)throw new Error('Could not save settings');
   }
   setSaved(true);
  } catch(e){Alert.alert(accountCopy("copy_ac2890606d76", t('Could not save settings')),e instanceof Error?tx(e.message):tx('Please try again.'));}
  finally{setSaving(false);}
 };
 const chooseLanguage=async(code:string)=>{setSaved(false);try{await saveWantissLanguage(code,owner??undefined);setSaved(true);}catch(e){Alert.alert(accountCopy("copy_ac2890606d76", t('Could not save settings')),e instanceof Error?t(e.message):accountCopy("copy_eea4fb33efd3", t('Please try again.')));}};
 const saveRegion=async(nextRegion:string)=>{
  const userId=settingsUser.current;
  if(!userId||loadState!=='ready'||saving||preferenceWrite.current||nextRegion===region)return;
  const isCurrent=()=>settingsUser.current===userId;
  preferenceWrite.current=true;
  setSaving(true);setSaved(false);setFailedRegion(null);setFailedCurrency(null);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||user?.id!==userId)throw new Error('Please sign in again.');
   if(!isCurrent())return;
   const patch={region:nextRegion,updated_at:new Date().toISOString()};
   const {data:updated,error:updateError}=await supabase.from('user_settings').update(patch).eq('user_id',userId).select('region').maybeSingle();
   if(updateError)throw updateError;
   if(!isCurrent())return;
   if(!updated){
    const {data:created,error:createError}=await supabase.from('user_settings').upsert({...patch,user_id:userId,currency},{onConflict:'user_id',ignoreDuplicates:true}).select('region').maybeSingle();
    if(createError||!created)throw new Error('Could not save settings');
   }
   if(isCurrent()){setRegion(nextRegion);setSaved(true);}
  }catch{
   if(isCurrent())setFailedRegion(nextRegion);
  }finally{
   preferenceWrite.current=false;
   if(isCurrent())setSaving(false);
  }
 };
 const saveCurrency=async(nextCurrency:string)=>{
  const userId=settingsUser.current;
  if(!userId||loadState!=='ready'||saving||preferenceWrite.current)return;
  const isCurrent=()=>settingsUser.current===userId;
  preferenceWrite.current=true;
  setSaving(true);setSaved(false);setFailedRegion(null);setFailedCurrency(null);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||user?.id!==userId)throw new Error('Please sign in again.');
   if(!isCurrent())return;
   const {data,error}=await supabase.rpc('set_my_currency_preference',{p_currency:nextCurrency});
   if(error||data!==nextCurrency)throw new Error('Could not save settings');
   if(isCurrent()){setCurrency(data);setSaved(true);}
  }catch{
   if(isCurrent())setFailedCurrency(nextCurrency);
  }finally{
   preferenceWrite.current=false;
   if(isCurrent())setSaving(false);
  }
 };
 const saveNotification=async(change:NotificationChange)=>{
  const userId=settingsUser.current;
  if(!userId||loadState!=='ready'||saving||preferenceWrite.current)return;
  const isCurrent=()=>settingsUser.current===userId;
  preferenceWrite.current=true;
  setSaving(true);setSaved(false);setFailedNotification(null);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||user?.id!==userId)throw new Error('Please sign in again.');
   if(!isCurrent())return;
   const {data:stored,error:readError}=await supabase.from('user_settings').select('notification_preferences').eq('user_id',userId).maybeSingle();
   if(readError)throw readError;
   if(!isCurrent())return;
   const next={...DEFAULT_NOTIFICATIONS,...stored?.notification_preferences,[change.key]:change.value};
   const patch={notification_preferences:next,updated_at:new Date().toISOString()};
   // Compare the saved preferences so another session's change cannot be overwritten here.
   const write=stored
    ?supabase.from('user_settings').update(patch).eq('user_id',userId).eq('notification_preferences',JSON.stringify(stored.notification_preferences))
    :supabase.from('user_settings').upsert({...patch,user_id:userId,currency},{onConflict:'user_id',ignoreDuplicates:true});
   const {data:applied,error:writeError}=await write.select('user_id');
   if(writeError||applied?.length!==1)throw new Error('Could not save settings');
   if(isCurrent()){setNotifications(next);setSaved(true);}
  }catch{
   if(isCurrent())setFailedNotification(change);
  }finally{
   preferenceWrite.current=false;
   if(isCurrent())setSaving(false);
  }
 };
 const togglePrivacy=(key:keyof typeof privacy,value:boolean)=>{const next={...privacy,[key]:value};setPrivacy(next);void persistPrivacy(next);};
 const sendSupport=async()=>{
  if(supportWrite.current)return;
  const requestSubject=subject.trim(), requestMessage=message.trim();
  if(!requestSubject||!requestMessage){setSupportFeedback('invalid');return;}
  supportWrite.current=true;
  setSupportFeedback(null);
  setSending(true);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error('Please sign in again.');
   const {error}=await supabase.from('settings_support_requests').insert({user_id:user.id,subject:requestSubject,message:requestMessage,email:user.email??email});
   if(error)throw error;
   setSubject('');
   setMessage('');
   setSupportFeedback('sent');
  }catch{setSupportFeedback('failed');}
  finally{supportWrite.current=false;setSending(false);}
 };
 if(screen==='notifications'&&notificationDetails==='wallet')return <WalletNotificationSettingsScreen onBack={()=>setNotificationDetails(null)}/>;
 if(screen==='notifications'&&notificationDetails==='shop')return <PreviewShopMessageSettings bridge={shopMessaging} onBack={()=>setNotificationDetails(null)}/>;
 return <View style={styles.page}><StatusBarCompat barStyle={dark?"light-content":"dark-content"} backgroundColor={dark?MAIN_DARK.surface:"#FFFFFF"}/><MainSettingsHeader title={t(TITLES[screen])} onBack={onBack} backLabel={accountCopy("copy_76900f1bfd16", t('Back'))} /><View style={styles.stripe}/>
 {loadState==='loading'?(
  <View style={styles.loading}><ActivityIndicator color={ink}/><Text style={styles.muted}>{accountCopy("copy_d8136cd72482", t("Loading your settings…"))}</Text></View>
 ):settingsUnavailable?(
  <View style={styles.loading}>
   <Text accessibilityRole="alert" style={styles.intro}>{accountCopy("copy_ed9c827a46f7", t('Could not load settings'))}</Text>
   <Pressable testID="main-settings-retry" accessibilityRole="button" style={[styles.outlineButton,{paddingHorizontal:18}]} onPress={()=>void load()}><Text style={styles.outlineText}>{accountCopy("copy_942087cc2d41", t('Retry'))}</Text></Pressable>
  </View>
 ):<ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
 {screen==='language'&&<><Text style={styles.intro}>{accountCopy("copy_b8352b44a588", t("App language"))}</Text><Text style={styles.helper}>{accountCopy("copy_0c41c4da04fb", t("Choose your preferred language. This preference is saved to your Wantiss account."))}</Text>{LANGUAGES.map(item=><Pressable key={item.code} disabled={!ready||!owner||languageSaving} accessibilityRole="radio" accessibilityLabel={item.label} aria-checked={locale===item.code} accessibilityState={{checked:locale===item.code,disabled:!ready||!owner||languageSaving}} onPress={()=>void chooseLanguage(item.code)} style={styles.choice}><Text style={styles.label}>{item.label}</Text><Ionicons name={locale===item.code?'radio-button-on':'radio-button-off'} size={21} color={locale===item.code?ink:unselected}/></Pressable>)}</>}
 {screen==='regionCurrency'&&<>
  <Text style={styles.intro}>{accountCopy("copy_6c98072d5287", t('Regional settings'))}</Text>
  <Text style={styles.helper}>{accountCopy("copy_1e7165bc1bfd", t('These choices are saved to your Wantiss account and can be changed any time.'))}</Text>
  <Text style={styles.fieldLabel}>{accountCopy("copy_d3a008ef1335", t('Region'))}</Text>
  {REGIONS.map(item=><Pressable key={item} accessibilityRole="radio" accessibilityLabel={tx(item)} aria-checked={region===item} accessibilityState={{checked:region===item}} disabled={saving} onPress={()=>void saveRegion(item)} style={styles.choice}><Text style={styles.label}>{tx(item)}</Text><Ionicons name={region===item?'radio-button-on':'radio-button-off'} size={21} color={region===item?ink:unselected}/></Pressable>)}
  {failedRegion&&<View style={{marginTop:12}}><Text accessibilityRole="alert" style={styles.helper}>{accountCopy("copy_ac2890606d76", t('Could not save settings'))}</Text><Pressable testID="main-settings-region-save-retry" accessibilityRole="button" disabled={saving} onPress={()=>void saveRegion(failedRegion)} style={styles.outlineButton}><Text style={styles.outlineText}>{accountCopy("copy_942087cc2d41", t('Retry'))}</Text></Pressable></View>}
  <View style={styles.sectionStripe}/>
  <Text style={styles.fieldLabel}>{accountCopy("copy_7cd8f70b6508", t('Preferred currency'))}</Text>
  {CURRENCIES.map(({code,name})=><Pressable key={code} accessibilityRole="radio" accessibilityLabel={code} aria-checked={currency===code} accessibilityState={{checked:currency===code}} disabled={saving} onPress={()=>void saveCurrency(code)} style={styles.choice}><View><Text style={styles.label}>{code}</Text><Text style={styles.subLabel}>{tx(name)}</Text></View><Ionicons name={currency===code?'radio-button-on':'radio-button-off'} size={21} color={currency===code?ink:unselected}/></Pressable>)}
  {failedCurrency&&<View style={{marginTop:12}}><Text accessibilityRole="alert" style={styles.helper}>{accountCopy("copy_ac2890606d76", t('Could not save settings'))}</Text><Pressable testID="main-settings-currency-save-retry" accessibilityRole="button" disabled={saving} onPress={()=>void saveCurrency(failedCurrency)} style={styles.outlineButton}><Text style={styles.outlineText}>{accountCopy("copy_942087cc2d41", t('Retry'))}</Text></Pressable></View>}
 </>}
 {screen==='notifications'&&<><Text style={styles.intro}>{accountCopy("copy_19a58710832b", t("Notification preferences"))}</Text><Text style={styles.helper}>{accountCopy("copy_f70780a19a50", t("Choose which Wantiss updates you would like to receive. Account and security notices may still be sent when necessary."))}</Text><View style={styles.permissionCard}><View style={styles.permissionCopy}><Text style={styles.label}>{accountCopy("copy_effe2224ab52", t("Device notifications"))}</Text><Text style={styles.subLabel}>{deviceNotifications==='granted'?accountCopy("copy_bac894b754d6", "Allowed on this device"):deviceNotifications==='denied'?accountCopy("copy_f44b01fe453e", "Blocked in device settings"):deviceNotifications==='unsupported'?accountCopy("copy_993dcb22f346", "Status unavailable on this device"):accountCopy("copy_4be4bb1e3f5c", "Permission has not been granted yet")}</Text></View><Pressable onPress={()=>{void(async()=>{try{if(deviceNotifications==='undetermined'){const permission=await Notifications.requestPermissionsAsync();setDeviceNotifications(permission.granted?'granted':permission.status==='denied'?'denied':'undetermined');if(permission.granted)return;}await Linking.openSettings();}catch{Alert.alert(tx('Device settings unavailable'),tx('Open your device settings to manage Wantiss notification permissions.'));}})();}} style={styles.permissionButton}><Text style={styles.permissionButtonText}>{deviceNotifications==='undetermined'?accountCopy("copy_5342e09f2729", "Enable"):accountCopy("copy_5a23444828db", "Manage")}</Text></Pressable></View><PreviewPhoneAlerts userId={settingsUser.current} color={ink}/>{([{key:'orders',title:'Orders and deliveries',desc:'Order updates, dispatch and delivery status'},{key:'promotions',title:'Offers and promotions',desc:'Deals, recommendations and special offers'},{key:'account',title:'Account and security',desc:'Sign-in, verification and important account activity'},{key:'wallet',title:'Wallet activity',desc:'Wallet balances and payment activity'}] as const).map(item=><View key={item.key} style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.label}>{tx(item.title)}</Text><Text style={styles.subLabel}>{tx(item.desc)}</Text></View><Switch value={notifications[item.key]} disabled={saving} onValueChange={value=>void saveNotification({key:item.key,value})} trackColor={{false:'#D8D4DB',true:'#D6A6C4'}} thumbColor={notifications[item.key]?INK:'#FFFFFF'}/></View>)}<Pressable testID="settings-wallet-alerts" accessibilityRole="button" accessibilityLabel={accountCopy("copy_da7a1b5acb4f", t('Wallet alerts'))} onPress={()=>setNotificationDetails('wallet')} style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.label}>{accountCopy("copy_da7a1b5acb4f", t('Wallet alerts'))}</Text><Text style={styles.subLabel}>{accountCopy("copy_385daf315aa3", t('Push and email preferences for Wallet'))}</Text></View><Ionicons name="chevron-forward-outline" color={muted} size={18}/></Pressable><Pressable testID="settings-shop-messages" accessibilityRole="button" accessibilityLabel={accountCopy("copy_b867a791765d", "Shop messages")} onPress={()=>setNotificationDetails('shop')} style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.label}>{accountCopy("copy_b867a791765d", t("Shop messages"))}</Text><Text style={styles.subLabel}>{accountCopy("copy_30c9da914e1b", t("Customer-service, order and marketing alerts"))}</Text></View><Ionicons name="chevron-forward-outline" color={muted} size={18}/></Pressable></>}
 {screen==='privacy'&&<><Text style={styles.intro}>{accountCopy("copy_77c24227c3df", t("Privacy & permissions"))}</Text><Text style={styles.helper}>{accountCopy("copy_dead390313c2", t("Control optional data use. These settings are stored with your account."))}</Text><View style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.label}>{accountCopy("copy_4b36b2d81a1e", t("Personalized experience"))}</Text><Text style={styles.subLabel}>{accountCopy("copy_af2fbd7c36db", t("Use activity to personalize recommendations and content."))}</Text></View><Switch value={privacy.personalization} onValueChange={value=>togglePrivacy('personalization',value)} trackColor={dark?{false:MAIN_DARK.line,true:MAIN_DARK.pink}:{false:'#D8D4DB',true:'#D6A6C4'}} thumbColor={dark?(privacy.personalization?MAIN_DARK.accent:MAIN_DARK.muted):(privacy.personalization?INK:'#FFFFFF')}/></View><View style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.label}>{accountCopy("copy_e33aa6ef8773", t("Optional analytics"))}</Text><Text style={styles.subLabel}>{accountCopy("copy_9dd42a9af711", t("Allow usage analytics to help improve Wantiss."))}</Text></View><Switch value={privacy.analytics} onValueChange={value=>togglePrivacy('analytics',value)} trackColor={dark?{false:MAIN_DARK.line,true:MAIN_DARK.pink}:{false:'#D8D4DB',true:'#D6A6C4'}} thumbColor={dark?(privacy.analytics?MAIN_DARK.accent:MAIN_DARK.muted):(privacy.analytics?INK:'#FFFFFF')}/></View><View style={styles.sectionStripe}/><Text style={styles.fieldLabel}>{accountCopy("copy_8b91be20c68b", t("Device permissions"))}</Text><Text style={styles.helper}>{accountCopy("copy_3f7cccb74486", t("Device permissions such as notifications are controlled by your phone. You can review or change them in your device settings."))}</Text><Pressable style={styles.outlineButton} onPress={()=>{void Linking.openSettings().catch(()=>Alert.alert(tx('Device settings unavailable'),tx('Open your device settings to manage Wantiss permissions.')));}}><Text style={styles.outlineText}>{accountCopy("copy_7502d25a2f65", t("Open device settings"))}</Text></Pressable><Text style={styles.fieldLabel}>{accountCopy("copy_2705e93410c3", t("Account data"))}</Text><Text style={styles.helper}>{accountCopy("copy_0cb408822e20", t("You can review or update personal information and saved addresses from Settings. To request a copy of your data or account deletion, contact Wantiss through Help Center."))}</Text><Pressable style={styles.outlineButton} onPress={()=>Alert.alert(tx('Privacy support'),tx('Use Help Center to submit a privacy request. Include the account email so the team can verify your request.'))}><Text style={styles.outlineText}>{accountCopy("copy_399e48fe4a6d", t("Contact privacy support"))}</Text></Pressable></>}
 {screen==='help'&&<>
  <Text style={styles.intro}>{accountCopy("copy_7b56e0d0b308", t('How can we help?'))}</Text>
  <Text style={styles.helper}>{accountCopy("copy_3f4e69c2b463", t('Send our support team a message. Include enough detail for us to understand the issue, but never include your password or verification code.'))}</Text>
  <Text style={styles.fieldLabel}>{accountCopy("copy_33fe95ce0209", t('Your email'))}</Text>
  <View style={styles.readOnly}><Text style={styles.readOnlyText}>{email||tx('Signed-in email unavailable')}</Text></View>
  <Text style={styles.fieldLabel}>{accountCopy("copy_68971283841a", t('Subject'))}</Text>
  <TextInput accessibilityLabel={accountCopy("copy_68971283841a", t('Subject'))} value={subject} onChangeText={value=>{setSubject(value);setSupportFeedback(null);}} editable={!sending} placeholder={accountCopy("copy_e4bb03b399c0", t('What do you need help with?'))} placeholderTextColor={dark?muted:'#A6A1AB'} style={styles.input}/>
  <Text style={styles.fieldLabel}>{accountCopy("copy_2f77668a9dfb", t('Message'))}</Text>
  <TextInput accessibilityLabel={accountCopy("copy_2f77668a9dfb", t('Message'))} value={message} onChangeText={value=>{setMessage(value);setSupportFeedback(null);}} editable={!sending} placeholder={accountCopy("copy_b94158dadfd6", t('Describe the issue…'))} placeholderTextColor={dark?muted:'#A6A1AB'} style={[styles.input,styles.messageInput]} multiline textAlignVertical="top"/>
  {supportFeedback&&<View accessibilityLiveRegion="polite" accessibilityRole={supportFeedback==='sent'?undefined:'alert'}>
   <Text style={styles.fieldLabel}>{tx(SUPPORT_FEEDBACK[supportFeedback].title)}</Text>
   <Text style={styles.helper}>{tx(SUPPORT_FEEDBACK[supportFeedback].detail)}</Text>
  </View>}
  <Pressable accessibilityRole="button" accessibilityState={{busy:sending}} disabled={sending} onPress={()=>void sendSupport()} style={[styles.primaryButton,sending&&{opacity:.6}]}><Text style={styles.primaryText}>{t(sending?'Sending…':'Send support request')}</Text></Pressable>
  <Text style={styles.subLabel}>{accountCopy("copy_f0a3c98a4964", t('If support submission is unavailable, please try again later. No request is marked as sent unless the server confirms it.'))}</Text>
 </>}
 {screen==='about'&&<><View style={styles.brandMark}><Text style={styles.brandText}>{t("W")}</Text></View><Text style={styles.aboutTitle}>{accountCopy("copy_977fdbffbf6d", t("Wantiss"))}</Text><Text style={styles.aboutVersion}>{accountCopy("copy_cd65b73aa0d8", t("Version 1.10"))}</Text><Text style={styles.aboutBody}>{accountCopy("copy_b5f6a7d532cd", t("Wantiss brings everyday shopping, services and payments together in one place, connecting customers with useful experiences for Haiti and the Haitian diaspora."))}</Text><View style={styles.sectionStripe}/><View style={styles.infoRow}><Text style={styles.label}>{accountCopy("copy_e7ad522ea327", t("Application"))}</Text><Text style={styles.subLabel}>{accountCopy("copy_977fdbffbf6d", t("Wantiss"))}</Text></View><View style={styles.infoRow}><Text style={styles.label}>{accountCopy("copy_dd167905de0d", t("Version"))}</Text><Text style={styles.subLabel}>{t("1.10")}</Text></View><View style={styles.infoRow}><Text style={styles.label}>{accountCopy("copy_be91940b79f4", t("Support"))}</Text><Text style={styles.subLabel}>{accountCopy("copy_71e2eeda3d2a", t("Available in Help Center"))}</Text></View></>}
 {screen==='notifications'&&failedNotification&&<View>
  <Text accessibilityRole="alert" style={styles.saving}>{accountCopy("copy_ac2890606d76", t('Could not save settings'))}</Text>
  <Pressable testID="main-settings-notifications-save-retry" accessibilityRole="button" disabled={saving} onPress={()=>void saveNotification(failedNotification)} style={[styles.outlineButton,{alignSelf:'flex-start',paddingHorizontal:18}]}><Text style={styles.outlineText}>{accountCopy("copy_942087cc2d41", t('Retry'))}</Text></Pressable>
 </View>}
 {(saving||languageSaving)&&<Text style={styles.saving}>{accountCopy("copy_8b2f92a0d65f", t("Saving your changes…"))}</Text>}{!saving&&!languageSaving&&saved&&<Text style={styles.saving}>{accountCopy("copy_16bf144aa29f", t("Changes saved"))}</Text>}
 </ScrollView>}</View>;
}
const lightStyles=StyleSheet.create({
 page:{flex:1,backgroundColor:'#FFFFFF'},stripe:{height:10,backgroundColor:PINK},content:{paddingHorizontal:18,paddingTop:22,paddingBottom:32},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:10},muted:{color:MUTED,fontSize:13},intro:{color:INK,fontSize:18,fontWeight: '500',marginBottom:6},helper:{color:MUTED,fontSize:13,lineHeight:20,marginBottom:18},choice:{minHeight:54,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},label:{color:'#262626',fontSize:15,lineHeight:21},subLabel:{color:MUTED,fontSize:12,lineHeight:18,marginTop:3},fieldLabel:{color:MUTED,fontSize:12,fontWeight: '500',marginTop:16,marginBottom:7},sectionStripe:{height:10,backgroundColor:PINK,marginHorizontal:-18,marginVertical:18},toggleRow:{minHeight:74,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},toggleCopy:{flex:1,paddingVertical:12},permissionCard:{minHeight:70,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,borderWidth:1,borderColor:LINE,borderRadius:10,paddingHorizontal:12,marginBottom:14},permissionCopy:{flex:1,paddingVertical:10},permissionButton:{paddingHorizontal:13,paddingVertical:9,borderRadius:8,backgroundColor:PINK},permissionButtonText:{fontSize:12,fontWeight: '500',color:INK},readOnly:{minHeight:48,borderWidth:1,borderColor:'#EAE5EB',borderRadius:10,paddingHorizontal:13,justifyContent:'center',marginBottom:10},readOnlyText:{color:INK,fontSize:14},input:{minHeight:48,borderWidth:1,borderColor:'#EAE5EB',borderRadius:10,paddingHorizontal:13,color:INK,fontSize:15,marginBottom:10,backgroundColor:'#FFFFFF'},messageInput:{minHeight:120,paddingTop:12},primaryButton:{minHeight:48,borderRadius:10,backgroundColor:INK,alignItems:'center',justifyContent:'center',marginTop:8,paddingHorizontal:14},primaryText:{color:'#FFFFFF',fontSize:14,fontWeight: '500'},outlineButton:{minHeight:46,borderRadius:10,borderWidth:1,borderColor:PINK,alignItems:'center',justifyContent:'center',marginTop:8},outlineText:{color:INK,fontSize:14,fontWeight: '500'},brandMark:{width:64,height:64,borderRadius:20,backgroundColor:PINK,alignItems:'center',justifyContent:'center',alignSelf:'center',marginBottom:14},brandText:{fontSize:34,fontWeight: '500',color:INK},aboutTitle:{fontSize:24,fontWeight: '500',color:INK,textAlign:'center'},aboutVersion:{fontSize:13,color:MUTED,textAlign:'center',marginTop:4,marginBottom:18},aboutBody:{fontSize:14,color:'#56515E',lineHeight:22,textAlign:'center',marginBottom:20},infoRow:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},saving:{color:MUTED,fontSize:12,textAlign:'center',marginTop:16}
});
