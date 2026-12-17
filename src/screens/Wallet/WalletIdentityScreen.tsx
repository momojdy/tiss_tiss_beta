import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, {useEffect, useRef, useState} from 'react';
import {Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {File} from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator, SaveFormat} from 'expo-image-manipulator';
import {WalletPageHeader} from '../../components/wallet/WalletPageHeader';
import {supabase} from '../../lib/supabase';
import {useWalletTheme} from '../../shared/appearance/walletStyles';

const FILES=[
  {key:'id-front.jpg',label:'Government ID front',camera:false},
  {key:'id-back.jpg',label:'Government ID back (if applicable)',camera:false},
  {key:'selfie.jpg',label:'Take a selfie',camera:true},
] as const;
type Identity = {status:'unverified'|'draft'|'submitted'|'approved'|'rejected'; id?:string; uploads?:string[]};

export default function WalletIdentityScreen({onBack}:{onBack:()=>void}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletidentityscreen");

  const {styles}=useWalletTheme(lightStyles);
  const [identity,setIdentity]=useState<Identity|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const active=useRef(true);
  const running=useRef(false);
  useEffect(()=>{
    active.current=true;
    void supabase.rpc('get_my_wallet_identity').then(({data,error:loadError})=>{
      if(!active.current)return;
      if(loadError||!data)setError('Identity verification is currently unavailable.');
      else setIdentity(data);
    });
    return ()=>{active.current=false;};
  },[]);

  async function run(operation:()=>Promise<void>) {
    if(running.current)return;
    running.current=true;
    setBusy(true);
    setError('');
    try {await operation();}
    catch(error) {
      if(active.current)setError(error instanceof Error?error.message:'Try again.');
    } finally {
      running.current=false;
      if(active.current)setBusy(false);
    }
  }

  const begin=()=>void run(async()=>{
    const {data,error}=await supabase.rpc('start_wallet_identity');
    if(error||!data)throw new Error('Could not start identity verification. Try again.');
    if(active.current)setIdentity(data);
  });

  const upload=(item:typeof FILES[number])=>void run(async()=>{
    const caseId=identity?.id;
    if(!caseId||identity?.status!=='draft')return;
    if(item.camera && (await ImagePicker.requestCameraPermissionsAsync()).status!=='granted') {
      throw new Error('Allow camera access to take your selfie.');
    }
    const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],allowsEditing:false,quality:1};
    const picked=item.camera?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
    if(picked.canceled)return;
    const asset=picked.assets[0];
    const context=ImageManipulator.manipulate(asset.uri);
    if(Math.max(asset.width,asset.height)>2200)context.resize(asset.width>=asset.height?{width:2200}:{height:2200});
    const rendered=await context.renderAsync();
    const photo=await rendered.saveAsync({format:SaveFormat.JPEG,compress:0.9});
    try {
      const bytes=Platform.OS==='web'?await (await fetch(photo.uri)).arrayBuffer():await new File(photo.uri).arrayBuffer();
      if(!bytes.byteLength||bytes.byteLength>8*1024*1024)throw new Error('Choose a photo smaller than 8 MB.');
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user||!active.current)throw new Error('Sign in again to upload your document.');
      const {error:uploadError}=await supabase.storage.from('wallet-identity-documents')
        .upload(user.id+'/'+caseId+'/'+item.key,bytes,{contentType:'image/jpeg',upsert:false});
      if(uploadError)throw new Error('Could not upload this photo. Try again.');
      if(active.current)setIdentity(previous=>previous?.id===caseId
        ? {...previous,uploads:[...new Set([...(previous.uploads??[]),item.key])]}:previous);
    } finally {
      if(Platform.OS!=='web') {
        try {new File(photo.uri).delete();} catch {/* The operating system can clear its cache. */}
      }
    }
  });

  const submit=()=>void run(async()=>{
    if(!identity?.id)return;
    const {data,error}=await supabase.rpc('submit_wallet_identity',{p_case_id:identity.id});
    if(error||!data)throw new Error(error?.message==='Wallet legal name required'?'Add your legal name in Wallet account details before submitting.':'Could not submit your identity check. Confirm both required photos are uploaded.');
    if(active.current)setIdentity(data);
  });

  const restart=()=>void run(async()=>{
    if(!identity?.id)return;
    const {data,error}=await supabase.rpc('restart_wallet_identity',{p_case_id:identity.id});
    if(error||!data)throw new Error('Could not start a new draft. Try again.');
    if(active.current)setIdentity(data);
  });

  const ready=identity?.uploads?.includes('id-front.jpg')&&identity.uploads.includes('selfie.jpg');
  return <View style={styles.page}>
    <WalletPageHeader title={accountCopy("copy_b207ae38ab70", "Identity verification")} onBack={()=>{if(!running.current)onBack();}} />
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.copy}>Identity verification is required before your cumulative Wallet activity can go above 1,000 HTG.</Text>
      {identity?.status==='approved'?<Text style={styles.heading}>{accountCopy("copy_99b52fb41be2", "Identity verified")}</Text>:null}
      {identity?.status==='submitted'?<Text style={styles.heading}>{accountCopy("copy_91e2da24c3e2", "Your documents were submitted for review.")}</Text>:null}
      {identity?.status==='rejected'?<Text style={styles.copy}>{accountCopy("copy_e0ea28aaae4e", "Your previous submission could not be verified. Start a new submission.")}</Text>:null}
      {identity?.status==='unverified'||identity?.status==='rejected'?<>
        <Text style={styles.copy}>{accountCopy("copy_ebc4862f8469", "When you continue, your documents and selfie are submitted privately for review by authorized identity reviewers. They may need to contact you for a live identity check.")}</Text>
        <Pressable style={styles.button} accessibilityRole="button" disabled={busy} onPress={begin}><Text style={styles.buttonText}>{accountCopy("copy_913ce1040731", "Start verification")}</Text></Pressable>
      </>:null}
      {identity?.status==='draft'?<>
        {FILES.map(item=><Pressable key={item.key} accessibilityRole="button" disabled={busy||identity.uploads?.includes(item.key)} onPress={()=>upload(item)} style={styles.row}>
          <Text style={styles.copy}>{item.label}</Text><Text style={styles.copy}>{identity.uploads?.includes(item.key)?accountCopy("copy_3cc3767e7032", "Uploaded"):accountCopy("copy_9fd728c66c9a", "Add")}</Text>
        </Pressable>)}
        <Pressable style={[styles.button,(!ready||busy)&&styles.disabled]} accessibilityRole="button" disabled={!ready||busy} onPress={submit}>
          <Text style={styles.buttonText}>{accountCopy("copy_40447e4493fb", "Submit for review")}</Text>
        </Pressable>
        {identity.uploads?.length?<Pressable style={styles.row} accessibilityRole="button" disabled={busy} onPress={restart}>
          <Text style={styles.copy}>{accountCopy("copy_70ecef44f968", "Start over with different photos")}</Text>
        </Pressable>:null}
      </>:null}
      {busy?<Text accessibilityLiveRegion="polite" style={styles.copy}>{accountCopy("copy_4660a983366f", "Please wait…")}</Text>:null}
      {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
    </ScrollView>
  </View>;
}

const lightStyles=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F5F8F3'},content:{padding:18,gap:15},
  copy:{fontSize:14,lineHeight:20,color:'#1A2517'},heading:{fontSize:17,fontWeight:'500',color:'#1A2517'},
  row:{minHeight:48,backgroundColor:'#FFFFFF',flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,paddingHorizontal:12,borderRadius:10},
  button:{minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:'#385F30'},
  buttonText:{color:'#FFFFFF',fontSize:15},disabled:{opacity:0.5},error:{color:'#AE2439',fontSize:14},
});
