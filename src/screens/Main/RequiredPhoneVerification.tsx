import {regionLabel} from '../../lib/accountAccessText';
import {useAccountAccess} from '../../lib/useAccountAccess';
import React, {useRef, useState} from 'react';
import {KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {COUNTRIES} from '../../data/countries';
import {supabase} from '../../lib/supabase';
import {dialCode, hasVerifiedPhone, normalizedPhone} from '../../lib/verifiedPhone';
import {useMainStyles} from '../../shared/appearance/mainStyles';

export function RequiredPhoneVerification({userId, onVerified, onCancel}: {
  userId:string;
  onVerified:()=>Promise<void>;
  onCancel:()=>void;
}) {
  const {label,locale}=useAccountAccess();
  const [country,setCountry]=useState('HT');
  const [choosing,setChoosing]=useState(false);
  const [search,setSearch]=useState('');
  const [number,setNumber]=useState('');
  const [target,setTarget]=useState<string|null>(null);
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const locked=useRef(false);
  const styles=useMainStyles(lightStyles);
  const insets=useSafeAreaInsets();
  const selected=COUNTRIES.find(item=>item.code===country);
  const searchTerm=search.trim().toLowerCase();

  async function run(task:()=>Promise<void>, fallback:string) {
    if(locked.current)return;
    locked.current=true;
    setBusy(true);
    setError('');
    try {await task();}
    catch {setError(fallback);}
    finally {locked.current=false;setBusy(false);}
  }

  const send=()=>void run(async()=>{
    const digits=number.replace(/[\s().-]/g,'');
    const phone=target??normalizedPhone(dialCode(country)+digits);
    if(!phone){setError('Enter a valid mobile number.');return;}
    const {data:current,error:sessionError}=await supabase.auth.getUser();
    if(sessionError||current.user?.id!==userId)throw new Error('Session changed');
    const {data:quota,error:quotaError}=await supabase.rpc('request_account_security_action',{p_request_type:'phone_change'});
    if(quotaError)throw quotaError;
    if(quota?.allowed!==true){setError('You’ve reached the limit for SMS requests. Try again later.');return;}
    const {error:changeError}=await supabase.auth.updateUser({phone});
    if(changeError)throw changeError;
    setCode('');
    setTarget(phone);
  },'Could not send a code. Check the number and try again. A number already linked to another Wantiss account cannot be used.');

  const verify=()=>void run(async()=>{
    if(!target||!/^\d{6}$/.test(code))return;
    const {error:otpError}=await supabase.auth.verifyOtp({phone:target,token:code,type:'phone_change'});
    if(otpError)throw otpError;
    const {data:current,error:sessionError}=await supabase.auth.getUser();
    if(sessionError||current.user?.id!==userId||!hasVerifiedPhone(current.user)||normalizedPhone(current.user.phone)!==target)throw new Error('Phone verification unavailable');
    await onVerified();
  },'Could not verify this code. Try again or request a new code.');

  return <Modal visible transparent animationType="fade" onRequestClose={()=>{if(!locked.current)onCancel();}}>
    <KeyboardAvoidingView style={styles.scrim} behavior={Platform.OS==='ios'?'padding':undefined}>
      <View style={[styles.sheet,{paddingBottom:Math.max(insets.bottom,20)}]} accessibilityViewIsModal testID="required-phone-verification">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>{label('Verify your phone number')}</Text>
          <Text style={styles.copy}>{target?label('Enter the six-digit SMS code sent to {phone}.').replace('{phone}',target):label('Verify the mobile number you want to use for Wallet.')}</Text>
          {target?<TextInput testID="required-phone-code" autoComplete="sms-otp" textContentType="oneTimeCode" accessibilityLabel={label('SMS code')}
            keyboardType="number-pad" editable={!busy} maxLength={6} value={code} onChangeText={value=>setCode(value.replace(/\D/g,''))} style={styles.input}/>:
            <View style={styles.row}>
              <Pressable accessibilityRole="button" accessibilityLabel={label('Country calling code')} accessibilityState={{expanded:choosing}} disabled={busy}
                onPress={()=>setChoosing(value=>!value)} style={styles.country}><Text style={styles.label}>{selected?.flag} {dialCode(country)} ▾</Text></Pressable>
              <TextInput testID="required-phone-number" accessibilityLabel={label('Mobile number')} autoComplete="tel-national" keyboardType="phone-pad"
                editable={!busy} maxLength={24} value={number} onChangeText={setNumber} style={[styles.input,styles.grow]}/>
            </View>}
          {choosing&&!target?<View style={styles.countries}>
            <TextInput style={styles.input} placeholder={label('Search countries or calling codes')} accessibilityLabel={label('Search country calling codes')}
              value={search} onChangeText={setSearch}/>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.countryList}>
              {COUNTRIES.filter(item=>dialCode(item.code)&&(regionLabel(locale,item).toLowerCase().includes(searchTerm)||item.name.toLowerCase().includes(searchTerm)||dialCode(item.code).includes(searchTerm))).map(item=>
                <Pressable key={item.code} accessibilityRole="button" onPress={()=>{setCountry(item.code);setSearch('');setChoosing(false);}} style={styles.option}>
                  <Text style={styles.label}>{item.flag} {regionLabel(locale,item)} {dialCode(item.code)}</Text>
                </Pressable>)}
            </ScrollView>
          </View>:null}
          {error?<Text accessibilityRole="alert" style={styles.error}>{label(error)}</Text>:null}
          <Pressable accessibilityRole="button" disabled={busy||choosing||(target?code.length!==6:!number.trim())}
            onPress={target?verify:send} style={styles.primary}><Text style={styles.primaryText}>{label(busy?'Please wait…':target?'Verify and continue':'Send SMS code')}</Text></Pressable>
          {target?<View style={styles.row}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setTarget(null);setCode('');setError('');}} style={styles.link}><Text style={styles.linkText}>{label('Change number')}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={send} style={styles.link}><Text style={styles.linkText}>{label('Resend code')}</Text></Pressable>
          </View>:null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={styles.link}>
            <Text style={styles.linkText}>{label('Cancel')}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

const lightStyles=StyleSheet.create({
  scrim:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.5)'},
  sheet:{backgroundColor:'#FFFFFF',borderTopLeftRadius:22,borderTopRightRadius:22,maxHeight:'92%',width:'100%',maxWidth:550,alignSelf:'center'},
  content:{padding:20,gap:12},title:{fontSize:21,fontWeight:'500',color:'#1E1B3A'},
  copy:{fontSize:14,lineHeight:21,color:'#746F7D'},label:{color:'#1E1B3A',fontSize:14},
  row:{flexDirection:'row',gap:8},grow:{flex:1},
  input:{color:'#1E1B3A',borderWidth:StyleSheet.hairlineWidth,borderColor:'#DAD4DD',minHeight:46,borderRadius:10,paddingHorizontal:12},
  country:{minHeight:46,justifyContent:'center',paddingHorizontal:12,borderRadius:10,backgroundColor:'#FCE4F1'},
  countries:{gap:8},countryList:{maxHeight:170},option:{minHeight:44,justifyContent:'center',paddingHorizontal:8},
  primary:{minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:'#BF008E'},
  primaryText:{color:'#FFFFFF',fontSize:15,fontWeight:'500'},
  link:{minHeight:40,alignItems:'center',justifyContent:'center',paddingHorizontal:6},linkText:{color:'#BF008E'},
  error:{color:'#AD242F',fontSize:14,lineHeight:20},
});
