import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
import {Icon} from '../../features/Goodies/components/Icon';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../lib/supabase';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {useCommerceTheme} from '../../shared/appearance/commerceStyles';
import {StatusBar} from 'expo-status-bar';

type Visibility='public'|'friends'|'private';
type Prefs={discover_phone:boolean;discover_wantiss_id:boolean;discover_email:boolean;discover_qr:boolean;show_last_seen:boolean;show_read_receipts:boolean;moments_visibility:Visibility;membership_visibility:'public'|'private';livestream_visibility:Visibility;show_wishes_granted?:boolean;show_wishes_came_true?:boolean};
const DEFAULT:Prefs={discover_phone:true,discover_wantiss_id:true,discover_email:true,discover_qr:true,show_last_seen:false,show_read_receipts:true,moments_visibility:'friends',membership_visibility:'private',livestream_visibility:'public'};
const WISH_COUNT_DEFAULTS={show_wishes_granted:false,show_wishes_came_true:false};
const profileFields=Object.keys(DEFAULT).join(',');
const fieldsWithWishes=profileFields+',show_wishes_granted,show_wishes_came_true';
export default function ProfilePrivacyScreen({onBack}:{onBack:()=>void}){
 const {styles,colors,dark}=useCommerceTheme(lightStyles,{ink:'#111111',muted:'#8D8997',accent:'#BF008E',line:'#E9E7EB',pink:'#E9B5DD',surface:'#FFFFFF'});
 const insets=useSafeAreaInsets();const [prefs,setPrefs]=useState<Prefs>(DEFAULT);const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const {t}=useWantissLanguage();
 useEffect(()=>{
  let active=true;
  void (async()=>{
   try{
    const {data:{user}}=await supabase.auth.getUser();
    if(!user)throw Error('Sign in to manage permissions');
    const read=(fields:string)=>supabase.from('user_profile_visibility').select(fields).eq('user_id',user.id).maybeSingle();
    const withWishes=await read(fieldsWithWishes);
    const pending=(withWishes.error?.code==='42703'||withWishes.error?.code==='PGRST204')
      && withWishes.error.message.includes('show_wishes_');
    const {data,error}=pending?await read(profileFields):withWishes;
    if(error)throw error;
    const defaults=pending?DEFAULT:{...DEFAULT,...WISH_COUNT_DEFAULTS};
    const saved=data as Record<string,unknown>|null;
    if(active)setPrefs({...defaults,...Object.fromEntries(Object.keys(defaults).filter(key=>saved?.[key]!=null).map(key=>[key,saved?.[key]]))} as Prefs);
   }catch(e){if(active)Alert.alert('Permissions unavailable',e instanceof Error?e.message:'Try again');}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;};
 },[]);
 const update=<K extends keyof Prefs>(key:K,value:Prefs[K])=>setPrefs(prev=>({...prev,[key]:value}));
 const save=async()=>{setSaving(true);try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw Error('Sign in again');const {error}=await supabase.from('user_profile_visibility').upsert({...prefs,user_id:user.id,membership_visibility_confirmed:true,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)throw error;if(prefs.show_last_seen){const {error:presenceError}=await supabase.rpc('wantiss_message_heartbeat');if(presenceError)console.warn('Last seen presence failed:',presenceError.message);}Alert.alert('Saved','Your permissions have been updated.');}catch(e){Alert.alert('Could not save',e instanceof Error?e.message:'Try again');}finally{setSaving(false)}};
 const toggle=(key:keyof Pick<Prefs,'discover_phone'|'discover_wantiss_id'|'discover_email'|'discover_qr'|'show_last_seen'|'show_read_receipts'|'show_wishes_granted'|'show_wishes_came_true'>,title:string,detail:string)=><View style={styles.row}><View style={{flex:1}}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.detail}>{detail}</Text></View><Switch value={prefs[key]} onValueChange={v=>update(key,v)} trackColor={{false:dark?colors.line:'#DAD8DE',true:colors.pink}} thumbColor={prefs[key]?colors.accent:dark?colors.muted:colors.surface}/></View>;
 const choices=(key:'moments_visibility'|'membership_visibility',items:{value:string;label:string}[])=><View>{items.map(o=><Pressable key={o.value} onPress={()=>update(key,o.value as never)} style={styles.row}><Text style={styles.rowTitle}>{o.label}</Text><Text style={{fontSize:22,color:prefs[key]===o.value?colors.accent:dark?colors.muted:'#AAA'}}>{prefs[key]===o.value?'◉':'○'}</Text></Pressable>)}</View>;
 return <View style={styles.page}><StatusBar style={dark?'light':'dark'}/><View style={[styles.header,{paddingTop:insets.top+8}]}><Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t('Back')} hitSlop={12} style={styles.back}><Icon name="chevL" size={20} color={colors.ink}/></Pressable><Text style={styles.title}>Permissions & Privacy</Text></View><ScrollView contentContainerStyle={styles.content}>{loading?<ActivityIndicator color={colors.accent} style={{marginTop:40}}/>:<>
 <Text style={styles.heading}>Account discovery</Text><Text style={styles.subtitle}>Choose how other Wantiss members can find you.</Text>
 {toggle('discover_phone','Phone number','Allow people to find you by phone')}
 {toggle('discover_wantiss_id','Wantiss ID','Allow searches using your Wantiss ID')}
 {toggle('discover_email','Email address','Allow people to find you by email')}
 {toggle('discover_qr','Personal QR code','Allow others to discover you by scanning')}
 <Text style={styles.heading}>Moments privacy</Text><Text style={styles.subtitle}>Control who can see your posts and Moments.</Text>
 {choices('moments_visibility',[{value:'public',label:'Public: Everyone on Wantiss'},{value:'friends',label:'Friends only'},{value:'private',label:'Private: Only me'}])}
 <Text style={styles.heading}>Membership privacy</Text>
 {choices('membership_visibility',[{value:'public',label:'Show membership status'},{value:'private',label:'Keep membership private'}])}
 {prefs.show_wishes_granted!==undefined?<><Text style={styles.heading}>{t('Wish counts on your profile')}</Text>
 {toggle('show_wishes_granted',t('Wishes granted'),t('Let members see how many delivered gifts you gave.'))}
 {toggle('show_wishes_came_true',t('Wishes came true'),t('Let members see how many delivered gifts you received.'))}</>:null}
 <Text style={styles.heading}>Messages</Text>
 {toggle('show_last_seen','Last seen','Allow people to see when you were last active')}
 {toggle('show_read_receipts','Read receipts','Allow senders to see when you read their messages')}
 <Pressable disabled={saving} onPress={()=>void save()} style={[styles.save,dark&&{backgroundColor:colors.accent},saving&&{opacity:.6}]}><Text style={[styles.saveText,dark&&{color:colors.surface}]}>{saving?'Saving…':'Save permissions'}</Text></Pressable>
 </>}</ScrollView></View>
}
const lightStyles=StyleSheet.create({page:{flex:1,backgroundColor:'#FFF'},header:{minHeight:58,paddingHorizontal:16,paddingBottom:12,flexDirection:'row',alignItems:'center',justifyContent:'flex-start',backgroundColor:'#FFF'},back:{width:38,height:38,alignItems:'center',justifyContent:'center',marginRight:8,backgroundColor:'transparent'},title:{fontSize:19,fontWeight:'600',color:'#111'},content:{paddingHorizontal:20,paddingBottom:45},heading:{fontSize:16,fontWeight:'600',color:'#1E1B3A',marginTop:28,marginBottom:6},subtitle:{fontSize:12,color:'#8D8997',marginBottom:8},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E9E7EB',gap:14},rowTitle:{fontSize:14,fontWeight:'500',color:'#1E1B3A'},detail:{fontSize:12,color:'#8D8997',marginTop:4},save:{backgroundColor:'#BF008E',paddingVertical:15,borderRadius:12,alignItems:'center',marginTop:32},saveText:{color:'#FFF',fontSize:14,fontWeight:'600'}});
