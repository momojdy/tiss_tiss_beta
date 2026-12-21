import {bottomNavAnchor, bottomNavBackground, bottomNavFrame} from '../../shared/ui/bottomNavigation';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
import { WebView } from 'react-native-webview';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { CreatorSignature } from '../../shared/member/CreatorSignature';
import { useWantissLanguage } from '../../lib/wantissLanguage';
import { CommentButton, DiscussionModal } from '../Main/profilePreview/ContentDiscussion';
import { palette } from '../Main/profilePreview/profilePrimitives';

type Moment = { id:string; user_id:string; media_url:string; display_url?:string; media_type:'image'|'video'; caption:string; visibility:'public'|'friends'|'private'; created_at:string; creator_signature?:string|null };
type Props = { onBack:()=>void; profileUserId?:string; profileName?:string; initialMomentId?:string; onPrivacyPress?:()=>void; onHomePress?:()=>void; onDealsPress?:()=>void; onWalletPress?:()=>void; onMorePress?:()=>void };

export default function FlyzMomentsScreen({onBack,profileUserId,profileName,initialMomentId,onPrivacyPress,onHomePress,onDealsPress,onWalletPress,onMorePress}:Props) {
 const {t}=useWantissLanguage();
 const [discussion,setDiscussion]=useState<string>();
 const [viewerId,setViewerId]=useState<string|null>(null);
 const [items,setItems]=useState<Moment[]>([]);
 const [selectedMoment,setSelectedMoment]=useState<Moment|null>(null);
 const [loading,setLoading]=useState(true);
 const [publishing,setPublishing]=useState(false);
 const [caption,setCaption]=useState('');
 const [signatureInk,setSignatureInk]=useState<string|null>(null);
 const [includeSignature,setIncludeSignature]=useState(false);
 const [visibility,setVisibility]=useState<'public'|'friends'|'private'>('public');
 const isOwner=!!viewerId && (!profileUserId || profileUserId===viewerId);
 const load=async()=>{
  setLoading(true);
  try {
   const {data:auth}=await supabase.auth.getUser(); const uid=auth.user?.id??null; setViewerId(uid);
   const owner=profileUserId??uid;
   if(!owner){setItems([]);return;}
   const [{data,error}, profile] = await Promise.all([
    supabase.from('flyz_moments').select('id,user_id,media_url,media_type,caption,visibility,created_at,creator_signature').eq('user_id',owner).order('created_at',{ascending:false}).limit(60),
    uid && uid === owner ? supabase.from('profiles').select('profile_signature_ink').eq('id',uid).maybeSingle() : null,
   ]);
   setSignatureInk(profile?.data?.profile_signature_ink??null);
   if(error) throw error;
   const rows=(data??[]) as Moment[];
   const withUrls=await Promise.all(rows.map(async item=>{const {data:signed}=await supabase.storage.from('flyz-moments').createSignedUrl(item.media_url,300);return {...item,display_url:signed?.signedUrl};}));
   setItems(withUrls);
  } catch(e){Alert.alert('Moments unavailable',e instanceof Error?e.message:'Please try again.');}
  finally{setLoading(false);}
 };
 useEffect(()=>{void load();},[profileUserId]);
 useEffect(()=>{if(initialMomentId && items.length){const found=items.find(item=>item.id===initialMomentId);if(found)setSelectedMoment(found);}},[initialMomentId,items]);
 const publish=async()=>{
  if(!viewerId){Alert.alert('Sign in required','Sign in to share a Flyz Moment.');return;}
  setPublishing(true);
  try {
   const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
   if(!permission.granted){Alert.alert('Photo permission needed','Allow access to choose a photo or video for your Moment.');return;}
   const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],allowsEditing:false,quality:0.85,videoMaxDuration:45});
   if(picked.canceled||!picked.assets?.[0])return;
   const asset=picked.assets[0];
   const isVideo=asset.type==='video'||asset.mimeType?.startsWith('video/')===true;
   const duration=isVideo?asset.duration:null;
   if(isVideo&&(typeof duration!=='number'||!Number.isFinite(duration)||duration<=0||duration>45000)){
    throw new Error(t('Choose a video that is 45 seconds or shorter.'));
   }
   const mime=asset.mimeType??(asset.type==='video'?'video/mp4':'image/jpeg');
   const allowed=['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime'];
   if(!allowed.includes(mime))throw new Error('Choose a JPG, PNG, WebP, GIF, MP4 or QuickTime video.');
   if(typeof asset.fileSize==='number' && asset.fileSize>50*1024*1024)throw new Error('Choose a media file smaller than 50 MB.');
   const base64=await FileSystem.readAsStringAsync(asset.uri,{encoding:FileSystem.EncodingType.Base64});
   if(!base64)throw new Error('Could not read this media file. Please choose another photo or video.');
   const ext=mime.split('/')[1]?.replace('quicktime','mov')??'jpg';
   const path=viewerId+'/'+Date.now()+'.'+ext;
   const {error:uploadError}=await supabase.storage.from('flyz-moments').upload(path,decode(base64),{contentType:mime,upsert:false});
   if(uploadError)throw uploadError;
   const {error}=await supabase.from('flyz_moments').insert({user_id:viewerId,media_url:path,media_type:isVideo?'video':'image',duration_ms:duration==null?null:Math.ceil(duration),caption:caption.trim(),visibility,include_creator_signature:!!signatureInk&&includeSignature});
   if(error){await supabase.storage.from('flyz-moments').remove([path]);throw error;}
   setCaption(''); setIncludeSignature(false); await load(); Alert.alert('Moment shared','Your Moment is now on Flyz.');
  } catch(e){Alert.alert('Could not publish Moment',e instanceof Error?e.message:'Please try again.');}
  finally{setPublishing(false);}
 };
 const [changingPrivacy,setChangingPrivacy]=useState(false);
 function editPrivacy(moment:Moment) {
  if(!isOwner||changingPrivacy)return;
  const change=async(visibility:'public'|'private')=>{
   setChangingPrivacy(true);
   try{
    const {data,error}=await supabase.from('flyz_moments').update({visibility})
      .eq('id',moment.id).eq('user_id',viewerId).select('id').maybeSingle();
    if(error||!data)throw error??new Error('Moment is unavailable');
    setItems(previous=>previous.map(item=>item.id===moment.id?{...item,visibility}:item));
    setSelectedMoment(previous=>previous?.id===moment.id?{...previous,visibility}:previous);
   }catch{Alert.alert(t('Could not change Moment privacy.'));}
   finally{setChangingPrivacy(false);}
  };
  Alert.alert(t('Moment privacy'),undefined,[
   {text:t('Cancel'),style:'cancel'},
   ...(moment.visibility!=='public'?[{text:t('Make public'),onPress:()=>void change('public')}]:[]),
   ...(moment.visibility!=='private'?[{text:t('Make private'),onPress:()=>void change('private')}]:[]),
  ]);
 }
 const remove=async(item:Moment)=>{
  Alert.alert('Delete this Moment?','This removes it from your profile.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{void(async()=>{const {error}=await supabase.from('flyz_moments').delete().eq('id',item.id);if(error){Alert.alert('Could not delete',error.message);return;}const {error:mediaError}=await supabase.storage.from('flyz-moments').remove([item.media_url]);if(mediaError)console.warn('Moment media cleanup failed',mediaError.message);setItems(v=>v.filter(x=>x.id!==item.id));})();}}]);
 };
 return <View style={s.page}>
  <View style={s.header}><Pressable onPress={onBack} style={s.back} accessibilityLabel="Back"><Ionicons name="chevron-back" size={23} color="#102047"/></Pressable><View style={{flex:1}}><Text style={s.brand}>Flyz.</Text><Text style={s.headerTitle}>{isOwner?'Moments':'Moments by '+(profileName||'Wantiss member')}</Text></View>{isOwner?<Pressable onPress={onPrivacyPress} style={s.brandIcon} accessibilityLabel="Profile privacy"><Ionicons name="settings-outline" size={19} color="#28469E"/></Pressable>:<View style={s.brandIcon}><MaterialCommunityIcons name="star-four-points" size={19} color="#28469E"/></View>}</View>
  <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
   <View style={s.intro}><View style={{flex:1}}><Text style={s.introTitle}>{isOwner?'Keep the little moments.':'A little window into their world.'}</Text><Text style={s.introSub}>{isOwner?'Share photos and short videos from your journeys, stays and everyday discoveries.':'Moments they have chosen to share on Flyz.'}</Text></View><View style={s.introIcon}><MaterialCommunityIcons name="airplane" size={30} color="#28469E"/></View></View>
   {isOwner?<View style={s.compose}><Text style={s.composeTitle}>Create a Moment</Text><TextInput value={caption} onChangeText={setCaption} placeholder="Add a caption (optional)" placeholderTextColor="#7B88A6" style={s.captionInput} maxLength={400}/>
    <View style={s.visibilityRow}>{(['public','friends','private'] as const).map(v=><Pressable key={v} onPress={()=>setVisibility(v)} style={[s.visibilityChip,visibility===v&&s.visibilityActive]}><Ionicons name={v==='public'?'earth-outline':v==='friends'?'people-outline':'lock-closed-outline'} size={14} color={visibility===v?'#FFF':'#405781'}/><Text style={[s.visibilityText,visibility===v&&{color:'#FFF'}]}>{v==='public'?'Everyone':v==='friends'?'Friends':'Only me'}</Text></Pressable>)}</View>
    {signatureInk?<View style={s.signatureSetting}><Text style={s.visibilityText}>Add creator signature</Text><Switch accessibilityLabel="Add creator signature" disabled={publishing} value={includeSignature} onValueChange={setIncludeSignature}/></View>:null}
    {includeSignature?<CreatorSignature path={signatureInk} inline/>:null}
    <Pressable onPress={publish} disabled={publishing} style={[s.publish,publishing&&{opacity:.65}]}>{publishing?<ActivityIndicator color="#FFF"/>:<Ionicons name="add-circle-outline" size={19} color="#FFF"/>}<Text style={s.publishText}>{publishing?'Sharing…':'Choose photo or video'}</Text></Pressable>
   </View>:null}
   <View style={s.feedHeading}><View><Text style={s.feedTitle}>{isOwner?'Your Moments':'Shared Moments'}</Text><Text style={s.feedSub}>{items.length?items.length+' shared highlight'+(items.length===1?'':'s'):'Your highlights, all in one place'}</Text></View><View style={s.feedIcon}><Ionicons name="sparkles" size={17} color="#28469E"/></View></View>
   {loading?<ActivityIndicator color="#28469E" style={{padding:35}}/>:items.length===0?<View style={s.empty}><View style={s.emptyIcon}><MaterialCommunityIcons name="image-multiple-outline" size={30} color="#28469E"/></View><Text style={s.emptyTitle}>{isOwner?'Your next memory starts here':'No Moments shared yet'}</Text><Text style={s.emptyText}>{isOwner?'Choose a photo or video above to share a little piece of your journey.':'When they share a Moment publicly or with friends, it will appear here.'}</Text></View>:
    <View style={s.grid}>{items.map(item=><View key={item.id} style={s.card}><Pressable onPress={()=>setSelectedMoment(item)}><View style={s.media}>{item.media_type==='image'?<Image source={{uri:item.display_url}} style={s.image}/>:<View style={s.video}><Ionicons name="play-circle" size={42} color="#FFF"/><Text style={s.videoLabel}>VIDEO MOMENT</Text></View>}<CreatorSignature path={item.creator_signature}/><View style={s.visibilityBadge}><Ionicons name={item.visibility==='public'?'earth-outline':item.visibility==='friends'?'people-outline':'lock-closed-outline'} size={12} color="#FFF"/></View></View><View style={s.cardText}><Text style={s.caption} numberOfLines={3}>{item.caption||'A little moment worth keeping ✨'}</Text><Text style={s.date}>{new Date(item.created_at).toLocaleDateString()}</Text></View></Pressable>{isOwner?<Pressable onPress={()=>remove(item)} style={s.delete}><Ionicons name="trash-outline" size={14} color="#9C4765"/><Text style={s.deleteText}>Delete</Text></Pressable>:null}</View>)}</View>}
   <Text style={s.privacyNote}><Ionicons name="shield-checkmark-outline" size={14} color="#28469E"/>  Your account’s Moments privacy also applies.</Text>
  </ScrollView>
  <Modal visible={!!selectedMoment} transparent animationType="fade" onRequestClose={()=>setSelectedMoment(null)}><View style={s.modalBackdrop}><View style={s.viewerCard}><View style={s.viewerHeader}><Text style={s.viewerTitle}>Flyz Moment</Text><Pressable onPress={()=>setSelectedMoment(null)} style={s.viewerClose}><Ionicons name="close" size={22} color="#0E1A3A"/></Pressable></View><View>{selectedMoment?.media_type==='image'&&selectedMoment.display_url?<Image source={{uri:selectedMoment.display_url}} resizeMode="contain" style={s.viewerImage}/>:<WebView style={s.viewerVideo} originWhitelist={['about:blank']} onShouldStartLoadWithRequest={request=>request.url==='about:blank'} setSupportMultipleWindows={false} allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction source={{html:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"></head><body style="margin:0;background:#28469E;display:flex;align-items:center;justify-content:center;height:100vh"><video controls playsinline style="width:100%;max-height:100vh" src="'+String(selectedMoment?.display_url??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"></video></body></html>'}} />}<CreatorSignature path={selectedMoment?.creator_signature}/></View><Text style={s.viewerCaption}>{selectedMoment?.caption||'A little moment worth keeping ✨'}</Text>{selectedMoment?<Text style={s.viewerDate}>{new Date(selectedMoment.created_at).toLocaleDateString()}</Text>:null}{selectedMoment&&viewerId?<CommentButton c={palette(false)} label={t('Comments')} onPress={()=>setDiscussion(selectedMoment.id)}/>:null}{isOwner&&selectedMoment?<Pressable accessibilityRole="button" disabled={changingPrivacy}
    onPress={()=>editPrivacy(selectedMoment)} style={s.delete}><Text style={s.deleteText}>{t('Moment privacy')}</Text></Pressable>:null}<Pressable onPress={()=>setSelectedMoment(null)} style={s.viewerDone}><Text style={s.viewerDoneText}>Done</Text></Pressable>{discussion?<DiscussionModal kind="flyz_moment" id={discussion} close={()=>setDiscussion(undefined)}/>:null}</View></View></Modal>
  <View style={s.bottomNav}><Pressable style={s.navItem} onPress={onHomePress}><Ionicons name="home-outline" size={23} color="#5F6E94"/><Text style={s.navLabel}>Home</Text></Pressable><Pressable style={s.navItem} onPress={onDealsPress}><Ionicons name="pricetag-outline" size={23} color="#5F6E94"/><Text style={s.navLabel}>Deals</Text></Pressable><View style={s.navItem}><View style={s.navActive}><MaterialCommunityIcons name="star-four-points" size={23} color="#28469E"/></View><Text style={[s.navLabel,{color:'#28469E'}]}>Moments</Text></View><Pressable style={s.navItem} onPress={onWalletPress}><Ionicons name="wallet-outline" size={23} color="#5F6E94"/><Text style={s.navLabel}>Wallet</Text></Pressable><Pressable style={s.navItem} onPress={onMorePress}><Ionicons name="ellipsis-horizontal-circle-outline" size={23} color="#5F6E94"/><Text style={s.navLabel}>More</Text></Pressable></View>
 </View>;
}
const s=StyleSheet.create({
 signatureSetting:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 page:{flex:1,backgroundColor:'#F5F9FC'},header:{height:100,paddingHorizontal:14,paddingBottom:9,flexDirection:'row',alignItems:'flex-end',backgroundColor:'#FFF',borderBottomWidth:1,borderBottomColor:'#D7E5EC'},back:{width:38,height:38,borderRadius:13,backgroundColor:'#EAF2FA',alignItems:'center',justifyContent:'center'},brand:{fontSize:21,fontWeight:'900',letterSpacing:-.6,color:'#28469E',marginLeft:10},headerTitle:{fontSize:12,fontWeight:'700',color:'#5F6E94',marginLeft:10,marginTop:1},brandIcon:{width:35,height:35,borderRadius:13,backgroundColor:'#DDEFF3',alignItems:'center',justifyContent:'center',marginBottom:1},
 content:{padding:16,paddingBottom:110,gap:16},intro:{flexDirection:'row',alignItems:'center',padding:19,borderRadius:22,backgroundColor:'#EAF4F8',borderWidth:1,borderColor:'#C4D6DD'},introTitle:{fontSize:20,fontWeight:'900',color:'#0E1A3A'},introSub:{fontSize:12,lineHeight:18,color:'#5F6E94',marginTop:6},introIcon:{width:56,height:56,borderRadius:20,backgroundColor:'#FFF',alignItems:'center',justifyContent:'center',marginLeft:12},
 compose:{padding:16,borderRadius:20,backgroundColor:'#FFF',borderWidth:1,borderColor:'#C4D6DD',gap:11},composeTitle:{fontSize:16,fontWeight:'900',color:'#0E1A3A'},captionInput:{minHeight:45,borderWidth:1,borderColor:'#D5E1E7',borderRadius:12,paddingHorizontal:12,color:'#0E1A3A'},visibilityRow:{flexDirection:'row',gap:7,flexWrap:'wrap'},visibilityChip:{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:8,paddingHorizontal:10,borderRadius:99,backgroundColor:'#F0F5F8'},visibilityActive:{backgroundColor:'#28469E'},visibilityText:{fontSize:11,fontWeight:'800',color:'#405781'},publish:{minHeight:45,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,borderRadius:13,backgroundColor:'#28469E'},publishText:{fontSize:13,fontWeight:'800',color:'#FFF'},
 feedHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},feedTitle:{fontSize:19,fontWeight:'900',color:'#0E1A3A'},feedSub:{fontSize:11,color:'#5F6E94',marginTop:4},feedIcon:{width:35,height:35,borderRadius:13,backgroundColor:'#DDEFF3',alignItems:'center',justifyContent:'center'},empty:{padding:26,alignItems:'center',backgroundColor:'#FFF',borderRadius:20,borderWidth:1,borderColor:'#D7E5EC'},emptyIcon:{width:60,height:60,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:'#EAF4F8'},emptyTitle:{fontSize:15,fontWeight:'900',color:'#0E1A3A',marginTop:14,textAlign:'center'},emptyText:{fontSize:12,lineHeight:18,color:'#5F6E94',textAlign:'center',marginTop:7},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:10},card:{width:'48%',backgroundColor:'#FFF',borderRadius:17,overflow:'hidden',borderWidth:1,borderColor:'#D7E5EC'},media:{height:155,backgroundColor:'#DCEBF2'},image:{width:'100%',height:'100%'},video:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#28469E'},videoLabel:{fontSize:9,fontWeight:'900',color:'#FFF',letterSpacing:1,marginTop:4},visibilityBadge:{position:'absolute',top:8,right:8,width:25,height:25,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(14,26,58,.7)'},cardText:{padding:10},caption:{fontSize:12,lineHeight:17,fontWeight:'700',color:'#0E1A3A'},date:{fontSize:10,color:'#71809D',marginTop:7},delete:{marginTop:8,flexDirection:'row',alignItems:'center',gap:5},deleteText:{fontSize:10,fontWeight:'800',color:'#9C4765'},privacyNote:{fontSize:11,color:'#5F6E94',textAlign:'center',marginVertical:5},modalBackdrop:{flex:1,backgroundColor:'rgba(10,20,43,.58)',justifyContent:'center',padding:18},viewerCard:{backgroundColor:'#FFF',borderRadius:22,padding:14,gap:10},viewerHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},viewerTitle:{fontSize:16,fontWeight:'900',color:'#0E1A3A'},viewerClose:{width:34,height:34,borderRadius:12,backgroundColor:'#EAF4F8',alignItems:'center',justifyContent:'center'},viewerImage:{width:'100%',height:350,backgroundColor:'#EDF4F7',borderRadius:14},viewerVideo:{height:250,backgroundColor:'#28469E',borderRadius:14,alignItems:'center',justifyContent:'center'},viewerVideoText:{fontSize:14,fontWeight:'900',color:'#FFF',marginTop:7},viewerVideoSub:{fontSize:11,color:'#DDE8F5',marginTop:6},viewerCaption:{fontSize:14,lineHeight:20,fontWeight:'700',color:'#0E1A3A'},viewerDate:{fontSize:11,color:'#71809D'},viewerDone:{minHeight:42,borderRadius:12,backgroundColor:'#28469E',alignItems:'center',justifyContent:'center'},viewerDoneText:{fontSize:13,fontWeight:'900',color:'#FFF'},bottomNav:{...bottomNavAnchor,...bottomNavFrame,paddingTop:9,paddingBottom:8,backgroundColor:bottomNavBackground(),borderWidth:1,borderColor:'#D7E5EC',flexDirection:'row',justifyContent:'space-around'},navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:3},navLabel:{fontSize:10,fontWeight:'700',color:'#5F6E94'},navActive:{width:36,height:31,borderRadius:14,backgroundColor:'#DDEFF3',alignItems:'center',justifyContent:'center'}
});