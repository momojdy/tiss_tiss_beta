import { MainSettingsHeader } from './MainSettingsHeader';
import {label as cmsLabel} from '../../features/Goodies/content';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { MAIN_DARK, useMainStyles } from '../../shared/appearance/mainStyles';
import { useMainAppearance } from '../../shared/appearance/useAppearance';
import * as Location from 'expo-location';
import {S} from '../../features/Goodies/store';

const StatusBarCompat: any = StatusBar;

type Address = {id:string;recipient_name:string;phone_number:string;country:string;department:string;city:string;street_address:string;apartment:string;postal_code:string;delivery_notes:string;is_default:boolean;is_goodies_default?:boolean};
const EMPTY: Omit<Address,'id'>={recipient_name:'',phone_number:'',country:'Haiti',department:'',city:'',street_address:'',apartment:'',postal_code:'',delivery_notes:'',is_default:false};
const INK='#1E1B3A',MUTED='#8D8997',PINK='#FCE4F1',LINE='#F0EDF0';
export default function AddressesScreen({onBack,initialAdd=false,embedded=false,onAddressSaved}:{
 onBack:()=>void;initialAdd?:boolean;embedded?:boolean;onAddressSaved?:(id:string)=>void;
}){
 const appearance=useMainAppearance();
 const themedStyles=useMainStyles(lightStyles);
 const dark=!embedded&&appearance.dark;
 const styles=embedded?lightStyles:themedStyles;
 const ink=dark?MAIN_DARK.ink:INK;
 const muted=dark?MAIN_DARK.muted:MUTED;
 const insets=useSafeAreaInsets();const [rows,setRows]=useState<Address[]>([]);const [goodiesNumbers,setGoodiesNumbers]=useState<Array<{id:string;phone_number:string;label:string}>>([]);const [goodiesAddressId,setGoodiesAddressId]=useState('');const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [locating,setLocating]=useState(false);const [visible,setVisible]=useState(initialAdd);const [editing,setEditing]=useState<string|null>(null);const [form,setForm]=useState(EMPTY);
 const loadGeneration=useRef(0),owner=useRef<string|null>(null),saveLock=useRef(false),loadTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [loadProblem,setLoadProblem]=useState('');
 const [formProblem,setFormProblem]=useState<{title:string;detail:string}|null>(null);
 const [actionProblem,setActionProblem]=useState('');
 const load=useCallback(async()=>{
  const request=++loadGeneration.current;setLoading(true);setLoadProblem('');
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(request!==loadGeneration.current)return;
   if(authError||!user)throw new Error('Account unavailable');
   if(owner.current!==user.id){owner.current=user.id;setRows([]);setGoodiesNumbers([]);setGoodiesAddressId('');}
   const [addresses,contacts]=await Promise.all([
    supabase.from('user_addresses').select('*').eq('user_id',user.id).order('is_default',{ascending:false}).order('created_at',{ascending:false}),
    supabase.from('goodies_contact_numbers').select('id,phone_number,label').eq('user_id',user.id).order('created_at',{ascending:true}),
   ]);
   if(request!==loadGeneration.current||owner.current!==user.id)return;
   if(addresses.error||contacts.error)throw new Error('Saved details unavailable');
   setRows((addresses.data??[]) as Address[]);setGoodiesNumbers(contacts.data??[]);
   setGoodiesAddressId(String(user.user_metadata?.goodies_default_address_id||''));
  }catch{if(request===loadGeneration.current)setLoadProblem(cmsLabel('lbl.sharedAddressLoadFailed','Could not load your saved addresses and Goodies contact numbers. Please retry.'));}
  finally{if(request===loadGeneration.current)setLoading(false);}
 },[]);
 useEffect(()=>{
  void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION'||owner.current===(session?.user.id||null))return;
   ++loadGeneration.current;owner.current=null;setRows([]);setGoodiesNumbers([]);setGoodiesAddressId('');setVisible(false);setForm({...EMPTY});setFormProblem(null);setActionProblem('');
   if(loadTimer.current)clearTimeout(loadTimer.current);
   if(session?.user) loadTimer.current=setTimeout(()=>void load(),0);
   else {setLoading(false);setLoadProblem(cmsLabel('lbl.sharedAddressSignIn','Sign in to view your saved addresses.'));}
  });
  return()=>{++loadGeneration.current;if(loadTimer.current)clearTimeout(loadTimer.current);subscription.unsubscribe();};
 },[load]);
 const openNew=()=>{setEditing(null);setForm({...EMPTY});setFormProblem(null);setVisible(true);};
 const openEdit=(a:Address)=>{setEditing(a.id);const {id,is_goodies_default,...rest}=a;setForm(rest);setFormProblem(null);setVisible(true);};
 const closeForm=()=>{if(!saveLock.current)setVisible(false);};
 const update=(key:keyof typeof EMPTY,value:string|boolean)=>{setForm(prev=>({...prev,[key]:value}));setFormProblem(null);};
 const fillCurrentAddress=async()=>{if(locating||saving)return;setLocating(true);const accountId=owner.current;try{const permission=await Location.requestForegroundPermissionsAsync();if(permission.status!=='granted'){Alert.alert('Location permission needed','Allow location access to fill your address from your current position.');return;}const position=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});const results=await Location.reverseGeocodeAsync({latitude:position.coords.latitude,longitude:position.coords.longitude});if(owner.current!==accountId)return;const place=results[0];if(!place){Alert.alert('Address not found','We could not turn your current location into a street address. Please enter it manually.');return;}const street=[place.streetNumber,place.street].filter(Boolean).join(' ').trim()||place.name||'';const district=[place.district,place.subregion].filter(Boolean).join(', ');const city=place.city||place.subregion||place.district||'';S.currentLocation={latitude:position.coords.latitude,longitude:position.coords.longitude,capturedAt:Date.now(),addressText:[street,city,place.region||form.department,place.country||form.country].filter(Boolean).join(', ')};setForm(prev=>({...prev,street_address:street||prev.street_address,city:city||prev.city,department:place.region||prev.department,country:place.country||prev.country,postal_code:place.postalCode||prev.postal_code}));Alert.alert('Location added','Your current location has been used to fill the address. Check the street and building details before saving.');}catch(e){Alert.alert('Could not get current location','Please enter your address manually or try again.');}finally{setLocating(false);}};
 const save=async()=>{if(saveLock.current)return;if(!form.recipient_name.trim()||!form.phone_number.trim()||!String(form.country||'').trim()||!form.city.trim()||!form.street_address.trim()){setFormProblem({title:'Required information',detail:'Enter recipient name, phone number, country, city and street address.'});return;}saveLock.current=true;setSaving(true);setFormProblem(null);const accountId=owner.current;let saved=false;try{const {data:{user},error:authError}=await supabase.auth.getUser();if(owner.current!==accountId)return;if(authError||!user||user.id!==accountId)throw new Error('Please sign in again.');
  const wasDefault=Boolean(editing&&rows.some(row=>row.id===editing&&row.is_default));
  const {is_goodies_default: _goodiesDefault, ...formFields}=form as any;
  const payload={...formFields,is_default:wasDefault,user_id:user.id,recipient_name:form.recipient_name.trim(),phone_number:form.phone_number.trim(),country:String(form.country||'').trim(),department:String(form.department||'').trim(),city:form.city.trim(),street_address:form.street_address.trim(),updated_at:new Date().toISOString()};
  const result=editing?await supabase.from('user_addresses').update(payload).eq('id',editing).eq('user_id',user.id).select('id').single():await supabase.from('user_addresses').insert(payload).select('id').single();
  if(owner.current!==accountId)return;
  if(result.error)throw result.error;
  const savedId=result.data.id as string;saved=true;setEditing(savedId);
  let defaultId:string|null=null;
  if(form.is_default||rows.length===0){defaultId=savedId;}
  else if(wasDefault){defaultId=rows.find(row=>row.id!==editing)?.id??savedId;}
  if(defaultId){const {error:defaultError}=await supabase.rpc('set_default_user_address',{p_address_id:defaultId});if(defaultError)throw defaultError;}
  if(owner.current!==accountId)return;
  setVisible(false);if(onAddressSaved)onAddressSaved(savedId);else await load();}catch{if(owner.current===accountId)setFormProblem(saved?{title:'Address saved',detail:'Your address was saved, but the default could not be changed. Please retry.'}:{title:'Could not save address',detail:'Please try again.'});}finally{saveLock.current=false;setSaving(false);}};
 const changeAddress=async(action:'set_default_user_address'|'delete_user_address',address:Address)=>{
  const accountId=owner.current;
  setActionProblem('');
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(owner.current!==accountId)return;
   if(authError||!user||user.id!==accountId)throw new Error('Please sign in again.');
   const {error}=await supabase.rpc(action,{p_address_id:address.id});
   if(error)throw error;
   if(owner.current===accountId)await load();
  }catch{
   if(owner.current===accountId)setActionProblem(action==='delete_user_address'?'Could not delete address. Please try again.':'Could not set default. Please try again.');
  }
 };
 const remove=(address:Address)=>{
  const title='Delete address?',message='This saved delivery address will be removed.';
  const confirm=()=>void changeAddress('delete_user_address',address);
  if(Platform.OS==='web'){
   if(window.confirm(`${title}\n\n${message}`))confirm();
   return;
  }
  Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:confirm}]);
 };
 const field=(label:string,key:keyof typeof EMPTY,placeholder:string,multiline=false)=> <View style={styles.field} key={key}><Text style={styles.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label} editable={!saving} value={String(form[key]??'')} onChangeText={value=>update(key,value)} placeholder={placeholder} placeholderTextColor={dark?muted:"#A6A1AB"} keyboardAppearance={dark?"dark":"light"} style={[styles.input,multiline&&styles.multiline]} multiline={multiline} textAlignVertical={multiline?'top':'center'}/></View>;
 return <View style={styles.page}>{!embedded?<><StatusBarCompat barStyle={dark?'light-content':'dark-content'} backgroundColor={dark?MAIN_DARK.surface:'#FFFFFF'}/><MainSettingsHeader title="Addresses" onBack={onBack} backLabel="Back to Settings" /> </>:null}<View style={styles.stripe}/>{loading?<View style={styles.loading}><ActivityIndicator color={ink}/><Text style={styles.muted}>Loading saved addresses…</Text></View>:loadProblem?<View style={styles.loading}><Text style={styles.deleteText}>{loadProblem}</Text><Pressable accessibilityRole="button" onPress={()=>void load()} style={styles.action}><Text style={styles.actionText}>{cmsLabel('lbl.retry','Try again')}</Text></Pressable></View>:<ScrollView contentContainerStyle={styles.content}><Text style={styles.intro}>Delivery addresses</Text>{actionProblem&&<Text style={styles.deleteText} accessibilityRole="alert">{actionProblem}</Text>}{rows.length===0?<View style={styles.empty}><Ionicons name="location-outline" size={28} color={muted}/><Text style={styles.emptyTitle}>No saved addresses yet</Text><Text style={styles.helper}>Add an address to make checkout faster.</Text></View>:rows.map(a=><View key={a.id} style={styles.card}><View style={styles.cardTop}><Text style={styles.name}>{a.recipient_name}</Text>{a.is_default&&<View style={styles.defaultBadge}><Text style={styles.defaultText}>DEFAULT</Text></View>}{(a.is_goodies_default||a.id===goodiesAddressId)&&<View style={styles.goodiesBadge}><Text style={styles.goodiesBadgeText}>GOODIES</Text></View>}</View><Text style={styles.addressLine}>{a.phone_number}</Text><Text style={styles.addressLine}>{[a.street_address,a.apartment,a.city,a.department,a.postal_code,a.country].filter(Boolean).join(', ')}</Text>{!!a.delivery_notes&&<Text style={styles.notes}>Delivery note: {a.delivery_notes}</Text>}<View style={styles.actions}><Pressable onPress={()=>openEdit(a)} style={styles.action}><Text style={styles.actionText}>Edit</Text></Pressable>{!a.is_default&&<Pressable onPress={()=>void changeAddress('set_default_user_address',a)} style={styles.action}><Text style={styles.actionText}>Set as default</Text></Pressable>}<Pressable accessibilityRole="button" accessibilityLabel={`Delete ${a.recipient_name}`} onPress={()=>remove(a)} style={styles.action}><Text style={styles.deleteText}>Delete</Text></Pressable></View></View>)}{goodiesNumbers.length>0?<View style={{marginTop:18,marginBottom:8}}>
   <Text style={styles.intro}>{cmsLabel('lbl.sharedAddressNumbersTitle','Goodies contact numbers')}</Text>
   <Text style={styles.helper}>{cmsLabel('lbl.sharedAddressNumbersHint','Use these numbers at Goodies checkout.')}</Text>
   {goodiesNumbers.map(number=><View key={number.id} style={styles.card}>
     <View style={styles.cardTop}><Text style={styles.name}>{number.label.trim()||cmsLabel('lbl.sharedAddressContactFallback','Checkout contact')}</Text>
       <View style={styles.goodiesBadge}><Text style={styles.goodiesBadgeText}>GOODIES</Text></View>
     </View>
     <Text style={styles.addressLine}>{number.phone_number}</Text>
   </View>)}
 </View>:null}<Pressable onPress={openNew} style={styles.addButton}><Ionicons name="add" size={20} color="#FFFFFF"/><Text style={styles.addText}>Add new address</Text></Pressable></ScrollView>}
 <Modal visible={visible} transparent animationType="slide" onRequestClose={closeForm}><View style={styles.scrim}><Pressable style={StyleSheet.absoluteFill} onPress={closeForm}/><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={styles.sheetPosition}><View style={[styles.sheet,{paddingBottom:Math.max(insets.bottom,18)}]}><View style={styles.sheetHandle}/><View style={styles.sheetHeader}><Text style={styles.sheetTitle}>{editing?'Edit address':'Add address'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close address form" disabled={saving} onPress={closeForm}><Ionicons name="close" size={22} color={muted}/></Pressable></View><ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.formScroll}><Pressable disabled={locating||saving} onPress={()=>void fillCurrentAddress()} style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingVertical:15,paddingHorizontal:14,marginBottom:16,borderRadius:12,backgroundColor:'#FCE4F1',borderWidth:1,borderColor:'#E9A9CD',opacity:locating?0.6:1}}><Ionicons name="navigate" size={19} color={ink}/><Text style={{fontSize:14,fontWeight: '500',color:INK}}>{locating?'Getting your location…':'Use my current location'}</Text></Pressable>{field('Recipient name','recipient_name','Full name')}{field('Phone number','phone_number','Country code + phone number')}{field('Country','country','Enter any country name (e.g. Haiti or Philippines)')}{field('Department / State','department','Department or state')}{field('City','city','City')}{field('Street address','street_address','Street, building and house number')}{field('Apartment / Unit (optional)','apartment','Apartment or unit')}{field('Postal code (optional)','postal_code','Postal code')}{field('Delivery notes (optional)','delivery_notes','Directions for the courier',true)}<Pressable onPress={()=>update('is_default',!form.is_default)} style={styles.defaultToggle}><Ionicons name={form.is_default?'checkbox':'square-outline'} size={21} color={ink}/><Text style={styles.label}>Set as default address</Text></Pressable>{formProblem&&<View accessibilityRole="alert" accessibilityLiveRegion="polite"><Text style={styles.deleteText}>{formProblem.title}</Text><Text style={styles.helper}>{formProblem.detail}</Text></View>}<Pressable accessibilityRole="button" disabled={saving} onPress={()=>void save()} style={[styles.saveButton,saving&&{opacity:.6}]}><Text style={styles.saveText}>{saving?'Saving…':'Save address'}</Text></Pressable></ScrollView></View></KeyboardAvoidingView></View></Modal></View>;
}
const lightStyles=StyleSheet.create({page:{flex:1,backgroundColor:'#FFFFFF'},stripe:{height:10,backgroundColor:PINK},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:10},muted:{color:MUTED,fontSize:13},content:{padding:18,paddingBottom:36},intro:{fontSize:18,fontWeight: '500',color:INK,marginBottom:6},helper:{fontSize:13,lineHeight:20,color:MUTED,marginBottom:18},empty:{alignItems:'center',paddingVertical:30,borderWidth:1,borderColor:LINE,borderRadius:12,marginBottom:18},emptyTitle:{fontSize:15,fontWeight: '500',color:INK,marginTop:10,marginBottom:5},card:{padding:15,borderWidth:1,borderColor:LINE,borderRadius:12,marginBottom:12},cardTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:5},name:{fontSize:15,fontWeight: '500',color:INK,flex:1},defaultBadge:{backgroundColor:PINK,borderRadius:5,paddingHorizontal:7,paddingVertical:4},defaultText:{fontSize:10,fontWeight: '500',color:INK},goodiesBadge:{backgroundColor:'#FD802E',borderRadius:5,paddingHorizontal:7,paddingVertical:4},goodiesBadgeText:{fontSize:10,fontWeight: '500',color:'#FFFFFF'},addressLine:{fontSize:13,color:'#56515E',lineHeight:20},notes:{fontSize:12,color:MUTED,marginTop:6},actions:{flexDirection:'row',gap:18,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:LINE,marginTop:12,paddingTop:12},action:{paddingVertical:3},actionText:{fontSize:13,fontWeight: '500',color:INK},deleteText:{fontSize:13,fontWeight: '500',color:'#B3261E'},addButton:{minHeight:48,backgroundColor:INK,borderRadius:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginTop:8},addText:{color:'#FFFFFF',fontSize:14,fontWeight: '500'},scrim:{flex:1,backgroundColor:'rgba(30,27,58,0.28)',justifyContent:'flex-end'},sheetPosition:{width:'100%'},sheet:{maxHeight:'94%',backgroundColor:'#FFFFFF',borderTopLeftRadius:20,borderTopRightRadius:20,paddingHorizontal:20,paddingTop:10},sheetHandle:{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:'#E5E1E7',marginBottom:16},sheetHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:14},sheetTitle:{fontSize:18,fontWeight: '500',color:INK},formScroll:{flexGrow:0},field:{marginBottom:11},fieldLabel:{fontSize:12,fontWeight: '500',color:MUTED,marginBottom:6},input:{minHeight:46,borderWidth:1,borderColor:'#EAE5EB',borderRadius:9,paddingHorizontal:12,color:INK,fontSize:14},multiline:{minHeight:74,paddingTop:10},defaultToggle:{flexDirection:'row',alignItems:'center',gap:9,marginTop:6,marginBottom:12},label:{fontSize:14,color:INK},saveButton:{minHeight:48,borderRadius:10,backgroundColor:INK,alignItems:'center',justifyContent:'center'},saveText:{color:'#FFFFFF',fontSize:14,fontWeight: '500'}});
