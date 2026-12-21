import { useAccountText, useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { MainSettingsHeader } from './MainSettingsHeader';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StatusBar,StyleSheet,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../lib/supabase';
import {COUNTRIES} from '../../data/countries';
import {useCommerceTheme} from '../../shared/appearance/commerceStyles';
const StatusBarCompat: any = StatusBar;
const DIAL_CODES: Record<string, string> = {
AF:'+93', AX:'+358', AL:'+355', DZ:'+213', AS:'+1684', AD:'+376', AO:'+244', AI:'+1264', AQ:'+672', AG:'+1268', AR:'+54', AM:'+374', AW:'+297', AU:'+61', AT:'+43', AZ:'+994', BS:'+1242', BH:'+973', BD:'+880', BB:'+1246', BY:'+375', BE:'+32', BZ:'+501', BJ:'+229', BM:'+1441', BT:'+975', BO:'+591', BA:'+387', BW:'+267', BV:'+47', BR:'+55', IO:'+246', VG:'+1284', BN:'+673', BG:'+359', BF:'+226', BI:'+257', KH:'+855', CM:'+237', CA:'+1', CV:'+238', BQ:'+599', KY:'+1345', CF:'+236', TD:'+235', CL:'+56', CN:'+86', CX:'+61', CC:'+61', CO:'+57', KM:'+269', CK:'+682', CR:'+506', CI:'+225', HR:'+385', CU:'+53', CW:'+599', CY:'+357', CZ:'+420', DK:'+45', DJ:'+253', DM:'+1767', DO:'+1809', CD:'+243', EC:'+593', EG:'+20', SV:'+503', GQ:'+240', ER:'+291', EE:'+372', SZ:'+268', ET:'+251', FK:'+500', FO:'+298', FJ:'+679', FI:'+358', FR:'+33', GF:'+594', PF:'+689', TF:'+262', GA:'+241', GM:'+220', GE:'+995', DE:'+49', GH:'+233', GI:'+350', GR:'+30', GL:'+299', GD:'+1473', GP:'+590', GU:'+1671', GT:'+502', GG:'+44', GN:'+224', GW:'+245', GY:'+592', HT:'+509', HM:'+672', HN:'+504', HK:'+852', HU:'+36', IS:'+354', IN:'+91', ID:'+62', IR:'+98', IQ:'+964', IE:'+353', IM:'+44', IL:'+972', IT:'+39', JM:'+1876', JP:'+81', JE:'+44', JO:'+962', KZ:'+7', KE:'+254', KI:'+686', KW:'+965', KG:'+996', LA:'+856', LV:'+371', LB:'+961', LS:'+266', LR:'+231', LY:'+218', LI:'+423', LT:'+370', LU:'+352', MO:'+853', MG:'+261', MW:'+265', MY:'+60', MV:'+960', ML:'+223', MT:'+356', MH:'+692', MQ:'+596', MR:'+222', MU:'+230', YT:'+262', MX:'+52', FM:'+691', MD:'+373', MC:'+377', MN:'+976', ME:'+382', MS:'+1664', MA:'+212', MZ:'+258', MM:'+95', NA:'+264', NR:'+674', NP:'+977', NL:'+31', NC:'+687', NZ:'+64', NI:'+505', NE:'+227', NG:'+234', NU:'+683', NF:'+672', KP:'+850', MK:'+389', MP:'+1670', NO:'+47', OM:'+968', PK:'+92', PW:'+680', PS:'+970', PA:'+507', PG:'+675', PY:'+595', PE:'+51', PH:'+63', PN:'+64', PL:'+48', PT:'+351', PR:'+1787', QA:'+974', CG:'+242', RE:'+262', RO:'+40', RU:'+7', RW:'+250', BL:'+590', SH:'+290', KN:'+1869', LC:'+1758', MF:'+590', PM:'+508', VC:'+1784', WS:'+685', SM:'+378', ST:'+239', SA:'+966', SN:'+221', RS:'+381', SC:'+248', SL:'+232', SG:'+65', SX:'+1721', SK:'+421', SI:'+386', SB:'+677', SO:'+252', ZA:'+27', GS:'+500', KR:'+82', SS:'+211', ES:'+34', LK:'+94', SD:'+249', SR:'+597', SJ:'+47', SE:'+46', CH:'+41', SY:'+963', TW:'+886', TJ:'+992', TZ:'+255', TH:'+66', TL:'+670', TG:'+228', TK:'+690', TO:'+676', TT:'+1868', TN:'+216', TR:'+90', TM:'+993', TC:'+1649', TV:'+688', UM:'+1', VI:'+1340', UG:'+256', UA:'+380', AE:'+971', GB:'+44', US:'+1', UY:'+598', UZ:'+998', VU:'+678', VA:'+379', VE:'+58', VN:'+84', WF:'+681', EH:'+212', YE:'+967', ZM:'+260', ZW:'+263'
};
const getDialCode = (iso: string) => DIAL_CODES[iso] ?? '';
const INK='#1E1B3A',MUTED='#8D8997',PINK='#FCE4F1',LINE='#F0EDF0';
export default function PersonalInformationScreen({onBack}:{onBack:()=>void}){
  const tx = useAccountText();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainpersonalinformationscreen");

 const {styles,colors,dark}=useCommerceTheme(lightStyles,{ink:INK,muted:MUTED,accent:'#BF008E',placeholder:'#A6A1AB',background:'#FFFFFF'});
 const insets=useSafeAreaInsets();const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [name,setName]=useState('');const [phone,setPhone]=useState('');const [email,setEmail]=useState('');const [countryIso,setCountryIso]=useState('HT');const [search,setSearch]=useState('');const [picker,setPicker]=useState(false);const [initial,setInitial]=useState({name:'',phone:'',countryIso:'HT'});
 const owner=useRef<string|null>(null);
 const loadRevision=useRef(0);
 const saveLock=useRef(false);
 const [loadFailed,setLoadFailed]=useState(false);
 const [feedback,setFeedback]=useState<{title:string;detail:string;saved?:boolean}|null>(null);
 const load=useCallback(async()=>{
  const request=++loadRevision.current;
  owner.current=null;
  setLoading(true);setLoadFailed(false);setFeedback(null);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||!user)throw new Error('Please sign in again.');
   const {data,error}=await supabase.from('profiles').select('full_name,email,phone_number').eq('id',user.id).maybeSingle();
   if(error)throw error;
   if(request!==loadRevision.current)return;
   const n=data?.full_name??user.user_metadata?.full_name??'';
   const rawPhone=data?.phone_number??user.phone??'';
   const detectedIso=Object.keys(DIAL_CODES).filter(candidate=>Boolean(DIAL_CODES[candidate])&&rawPhone.startsWith(DIAL_CODES[candidate])).sort((left,right)=>DIAL_CODES[right].length-DIAL_CODES[left].length)[0]??'HT';
   const storedIso=user.user_metadata?.phone_country_iso;
   const storedCode=typeof storedIso==='string'?getDialCode(storedIso):'';
   const iso=storedCode&&(!rawPhone||rawPhone.startsWith(storedCode))?storedIso:detectedIso;
   const code=getDialCode(iso);
   const p=code&&rawPhone.startsWith(code)?rawPhone.slice(code.length).replace(/\D/g,''):rawPhone.replace(/\D/g,'');
   owner.current=user.id;
   setName(n);setPhone(p);setCountryIso(iso);setEmail(user.email??data?.email??'');
   setInitial({name:n,phone:p,countryIso:iso});
  }catch{
   if(request===loadRevision.current)setLoadFailed(true);
  }finally{
   if(request===loadRevision.current)setLoading(false);
  }
 },[]);
 useEffect(()=>{void load();return()=>{loadRevision.current++;owner.current=null;};},[load]);
 const selected=COUNTRIES.find(c=>c.code===countryIso)??COUNTRIES.find(c=>c.code==='HT')!;
 const dirty=name.trim()!==initial.name.trim()||phone.trim()!==initial.phone.trim()||countryIso!==initial.countryIso;
 const save=async()=>{
  const userId=owner.current;
  if(!userId||!dirty||saveLock.current)return;
  const nextName=name.trim(),nextPhone=phone.trim();
  const digits=nextPhone.replace(/\D/g,'');
  if(!nextName){setFeedback({title:'Name required',detail:'Enter your full name.'});return;}
  if(nextPhone&&digits.length<7){setFeedback({title:'Check phone number',detail:'Enter at least 7 digits or leave the phone number empty.'});return;}
  const request=loadRevision.current;
  const isCurrent=()=>request===loadRevision.current&&owner.current===userId;
  saveLock.current=true;
  setSaving(true);setFeedback(null);
  let profileSaved=false;
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||user?.id!==userId)throw new Error('Please sign in again.');
   if(!isCurrent())return;
   const fullPhone=nextPhone?getDialCode(countryIso)+digits:'';
   const {data,error}=await supabase.rpc('update_my_personal_information',{p_full_name:nextName,p_phone_number:fullPhone});
   if(error||data?.success!==true)throw new Error('Could not save');
   profileSaved=true;
   if(!isCurrent())return;
   const {data:{user:activeUser},error:activeUserError}=await supabase.auth.getUser();
   if(activeUserError||activeUser?.id!==userId)throw new Error('Please sign in again.');
   if(!isCurrent())return;
   const {error:authError}=await supabase.auth.updateUser({data:{full_name:nextName,phone_number:fullPhone,phone_country_code:getDialCode(countryIso),phone_country_iso:countryIso}});
   if(authError)throw authError;
   if(!isCurrent())return;
   setName(nextName);setPhone(nextPhone);setInitial({name:nextName,phone:nextPhone,countryIso});
   setFeedback({title:'Saved',detail:'Your personal information has been updated.',saved:true});
  }catch{
   if(isCurrent())setFeedback(profileSaved
    ?{title:'Profile saved. Account sync failed.',detail:'Save again to retry syncing your account.'}
    :{title:'Could not save',detail:'Please try again.'});
  }finally{
   saveLock.current=false;
   if(isCurrent())setSaving(false);
  }
 };
 return <View style={styles.page}><StatusBarCompat barStyle={dark?'light-content':'dark-content'} backgroundColor={colors.background}/><MainSettingsHeader title={accountCopy("copy_c4b37e84b553", "Personal Information")} onBack={onBack} /><View style={styles.stripe}/>{loading?<View style={styles.loading}><ActivityIndicator color={colors.ink}/><Text style={styles.muted}>{accountCopy("copy_dc371220304b", "Loading your profile…")}</Text></View>:loadFailed?
  <View style={styles.loading}>
   <Text accessibilityRole="alert" style={styles.muted}>{tx('Could not load personal information')}</Text>
   <Pressable accessibilityRole="button" onPress={()=>void load()} style={[styles.retryButton,dark&&{backgroundColor:colors.accent}]}>
    <Text style={[styles.saveText,dark&&{color:colors.background}]}>{tx('Retry')}</Text>
   </Pressable>
  </View>:<KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}><Text style={styles.intro}>{accountCopy("copy_15c43f6771f3", "Personal details")}</Text><Text style={styles.helper}>{accountCopy("copy_d72c6039fb33", "Keep your Wantiss account information accurate and up to date.")}</Text><Text style={styles.fieldLabel}>{accountCopy("copy_f13a64ba2fea", "Full name")}</Text><TextInput value={name} onChangeText={value=>{setName(value);setFeedback(null);}} editable={!saving} accessibilityLabel={accountCopy("copy_f13a64ba2fea", "Full name")} placeholder={accountCopy("copy_f13a64ba2fea", "Full name")} placeholderTextColor={dark?colors.muted:colors.placeholder} keyboardAppearance={dark?'dark':'light'} style={styles.input} autoCapitalize="words"/><Text style={styles.fieldLabel}>{accountCopy("copy_306f1bb20677", "Phone number")}</Text><View style={styles.phoneRow}><Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_6f332ef5ed05", "Choose country code")} disabled={saving} onPress={()=>setPicker(true)} style={styles.countryButton}><Text style={styles.countryText}>{selected.flag} {getDialCode(countryIso)}⌄</Text></Pressable><TextInput value={phone} onChangeText={value=>{setPhone(value);setFeedback(null);}} editable={!saving} accessibilityLabel={accountCopy("copy_306f1bb20677", "Phone number")} placeholder={accountCopy("copy_306f1bb20677", "Phone number")} placeholderTextColor={dark?colors.muted:colors.placeholder} keyboardAppearance={dark?'dark':'light'} keyboardType="phone-pad" style={[styles.input,styles.phoneInput]}/></View><Text style={styles.fieldLabel}>{accountCopy("copy_f2488fd4ef4a", "Email address")}</Text><View style={styles.readOnly}><Text numberOfLines={1} style={styles.readOnlyText}>{email||tx('Email not available')}</Text><Ionicons name="lock-closed-outline" size={16} color={colors.muted}/></View><Text style={styles.helper}>{tx('To change your email address, open Account & Security and follow the confirmation steps.')}</Text>
   {feedback&&<View accessibilityRole={feedback.saved?undefined:'alert'} accessibilityLiveRegion="polite">
    <Text style={styles.fieldLabel}>{tx(feedback.title)}</Text>
    <Text style={styles.helper}>{tx(feedback.detail)}</Text>
   </View>}
   <Pressable accessibilityRole="button" disabled={!dirty||saving} onPress={()=>void save()} style={[styles.saveButton,dark&&{backgroundColor:colors.accent},(!dirty||saving)&&styles.disabled]}><Text style={[styles.saveText,dark&&{color:colors.background}]}>{saving?accountCopy("copy_23e39291d613", "Saving…"):accountCopy("copy_dd0ae7a5cbcf", "Save changes")}</Text></Pressable></ScrollView></KeyboardAvoidingView>}<Modal visible={picker} transparent animationType="slide" onRequestClose={()=>setPicker(false)}><KeyboardAvoidingView style={styles.scrim} behavior={Platform.OS==='ios'?'padding':undefined}><Pressable style={StyleSheet.absoluteFill} onPress={()=>setPicker(false)}/><View style={[styles.countrySheet,{paddingBottom:Math.max(insets.bottom,16)}]}><View style={styles.sheetHead}><Text style={styles.sheetTitle}>{accountCopy("copy_6f332ef5ed05", "Choose country code")}</Text><Pressable onPress={()=>setPicker(false)}><Ionicons name="close" size={22} color={colors.muted}/></Pressable></View><TextInput value={search} onChangeText={setSearch} placeholder={accountCopy("copy_ea1a9c787afc", "Search country")} placeholderTextColor={dark?colors.muted:colors.placeholder} keyboardAppearance={dark?'dark':'light'} style={styles.input}/><ScrollView keyboardShouldPersistTaps="handled">{COUNTRIES.filter(c=>c.name.toLowerCase().includes(search.trim().toLowerCase())).map(c=><Pressable key={c.code} onPress={()=>{setCountryIso(c.code);setFeedback(null);setPicker(false);setSearch('');}} style={styles.countryOption}><Text style={styles.countryName}>{c.flag}  {c.name}</Text><Text style={styles.countryDial}>{getDialCode(c.code)}</Text></Pressable>)}</ScrollView></View></KeyboardAvoidingView></Modal></View>;
}
const lightStyles=StyleSheet.create({page:{flex:1,backgroundColor:'#FFFFFF'},stripe:{height:10,backgroundColor:PINK},content:{padding:18,paddingBottom:32},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:10},muted:{color:MUTED,fontSize:13},intro:{fontSize:18,fontWeight: '500',color:INK,marginBottom:6},helper:{fontSize:13,lineHeight:20,color:MUTED,marginBottom:16},fieldLabel:{fontSize:12,fontWeight: '500',color:MUTED,marginTop:12,marginBottom:6},input:{minHeight:48,borderWidth:1,borderColor:'#EAE5EB',borderRadius:10,paddingHorizontal:13,color:INK,fontSize:15,backgroundColor:'#FFFFFF'},phoneRow:{flexDirection:'row',alignItems:'center',gap:8},countryButton:{minHeight:48,paddingHorizontal:10,borderWidth:1,borderColor:'#EAE5EB',borderRadius:10,justifyContent:'center'},countryText:{color:INK,fontSize:13,fontWeight: '500'},phoneInput:{flex:1},readOnly:{minHeight:48,borderWidth:1,borderColor:LINE,borderRadius:10,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},readOnlyText:{color:INK,fontSize:14,flex:1},retryButton:{minHeight:44,paddingHorizontal:20,marginTop:12,backgroundColor:INK,borderRadius:10,justifyContent:'center'},saveButton:{minHeight:48,backgroundColor:INK,borderRadius:10,alignItems:'center',justifyContent:'center',marginTop:20},saveText:{color:'#FFFFFF',fontSize:14,fontWeight: '500'},disabled:{opacity:.45},scrim:{flex:1,backgroundColor:'rgba(30,27,58,.28)',justifyContent:'flex-end'},countrySheet:{maxHeight:'78%',backgroundColor:'#FFFFFF',borderTopLeftRadius:20,borderTopRightRadius:20,paddingHorizontal:20,paddingTop:18},sheetHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:14},sheetTitle:{fontSize:17,fontWeight: '500',color:INK},countryOption:{minHeight:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:LINE},countryName:{fontSize:14,color:INK},countryDial:{fontSize:13,color:MUTED}});
