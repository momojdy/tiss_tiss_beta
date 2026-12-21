import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../lib/supabase';
import {generalOperationId} from '../../lib/generalCommerce';
import {readMessageDisplayProfiles} from '../../screens/Main/profilePreview/connections';
import {acceptedFriendIds} from './conversationContacts';
import {ComposerIcon} from '../../screens/Main/home/discovery/PreviewChatComposerExtras';
import {canForwardMessage, messageQuoteText,type MessageInteractionRow} from './messageInteractions';
type Tone={ink:string;muted:string;surface:string;accent:string};
type Destination={id:string;name:string;avatar?:string;friendId?:string};
type Conversation={id:string;title:string|null;feature:string|null;participant_ids:string[];business_id:string|null;customer_id:string|null;customer_name:string|null;status:string};
export function ConversationSharePicker({source,ownerId,businessId,tone,translate,onClose,onSent}:{source:MessageInteractionRow;ownerId:string;businessId?:string;tone:Tone;translate:(s:string)=>string;onClose:()=>void;onSent:()=>void}){
 const insets=useSafeAreaInsets();
 const [rows,setRows]=useState<Destination[]>([]),[friends,setFriends]=useState<Destination[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(false),[query,setQuery]=useState('');
 const [multi,setMulti]=useState(false),[creating,setCreating]=useState(false),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState<string[]>([]);
 const [failed,setFailed]=useState(false);
 const lock=useRef(false),version=useRef(0),live=useRef(true),operation=useRef(generalOperationId());
 const reload=useCallback(async()=>{
  const token=++version.current;setLoading(true);setError(false);
  try{
   let request=supabase.from('conversations').select('id,title,feature,participant_ids,business_id,customer_id,customer_name,status').neq('status','closed').order('updated_at',{ascending:false}).limit(250);
   request=businessId?request.eq('business_id',businessId):request.contains('participant_ids',[ownerId]);
   const [result,profileResult,relations]=await Promise.all([request,businessId?Promise.resolve(null):readMessageDisplayProfiles(),businessId?Promise.resolve(null):supabase.from('user_friendships').select('requester_id,recipient_id,status').eq('status','accepted').or('requester_id.eq.'+ownerId+',recipient_id.eq.'+ownerId)]);
   if(result.error||profileResult?.error||relations?.error)throw result.error||profileResult?.error||relations?.error;
   const profiles=new Map<string,{full_name?:string|null;wantiss_number?:string|null;avatar_url?:string|null}>((profileResult?.data||[]).map((p:any)=>[p.id,p] as const));
   const profile=(id?:string)=>id?profiles.get(id):undefined;
   const list=((result.data||[]) as Conversation[]).filter(c=>businessId?c.business_id===businessId:(!c.business_id||c.customer_id===ownerId));
   const destinations=list.map(c=>{
    const peer=c.feature==='friends'?c.participant_ids.find(id=>id!==ownerId):undefined,p=profile(businessId?c.customer_id??undefined:peer);
    return {id:c.id,friendId:peer,name:businessId?c.customer_name||translate('Customer'):p?.full_name?.trim()||p?.wantiss_number?.trim()||c.title||translate('Wantiss conversation'),avatar:p?.avatar_url||undefined};
   });
   const contacts=businessId?[]:acceptedFriendIds(relations?.data||[],ownerId).map(id=>{const p=profile(id);return {id,friendId:id,name:p?.full_name?.trim()||p?.wantiss_number?.trim()||translate('Wantiss member'),avatar:p?.avatar_url||undefined};});
   if(live.current&&token===version.current){setRows(destinations);setFriends(contacts);}
  }catch{if(live.current&&token===version.current)setError(true);}
  finally{if(live.current&&token===version.current)setLoading(false);}
 },[ownerId,businessId,translate]);
 // Translation callback changes identity between parent renders; intentionally capture initial locale while modal is open.
 useEffect(()=>{live.current=true;void reload();return()=>{live.current=false;version.current++;};},[ownerId,businessId]); // eslint-disable-line react-hooks/exhaustive-deps
 const toggle=(id:string)=>{if(busy||lock.current)return;setFailed(false);setSelected(prev=>prev.includes(id)?prev.filter(v=>v!==id):multi?prev.length<10?[...prev,id]:prev:[id]);};
 const startChat=async(friend:Destination)=>{
  if(lock.current||businessId)return;
  lock.current=true;setBusy(true);
  try{
   const {data,error}=await supabase.rpc('wantiss_start_forward_friend_chat',{p_friend:friend.id});
   if(error||typeof data!=='string')throw error||new Error('Conversation unavailable');
   if(!live.current)return;
   setRows(prev=>[{...friend,id:data},...prev.filter(r=>r.id!==data)]);
   setCreating(false);setQuery('');
   setSelected(prev=>multi?[...new Set([...prev,data])].slice(0,10):[data]);
  }catch{if(live.current)Alert.alert(translate('Could not start chat'),translate('Please try again.'));}
  finally{lock.current=false;if(live.current)setBusy(false);}
 };
 const share=async()=>{
  if(lock.current||!selected.length||!canForwardMessage(source,ownerId,!businessId))return;
  lock.current=true;setBusy(true);setFailed(false);
  try{
   const {data,error}=await supabase.rpc('wantiss_forward_message',{p_source_conversation_id:source.conversation_id,p_message_id:source.id,p_destinations:selected,p_operation_id:operation.current});
   if(error||!Array.isArray(data))throw error||new Error('Share failed');
   const sent=new Set(data.filter((r:any)=>r.sent===true).map((r:any)=>r.destination_id));
   if(!live.current)return;
   const remaining=selected.filter(id=>!sent.has(id));
   if(sent.size)onSent();
   if(!remaining.length){onClose();return;}
   setSelected(remaining);setFailed(true);
  }catch{if(live.current)setFailed(true);}
  finally{lock.current=false;if(live.current)setBusy(false);}
 };
 const filtered=(creating?friends:rows).filter(r=>r.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const close=()=>{if(!lock.current)creating?(setCreating(false),setQuery('')):onClose();};
 return <Modal visible animationType="slide" onRequestClose={close}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,backgroundColor:tone.surface,paddingTop:insets.top,paddingBottom:Math.max(insets.bottom,8)}}>
   <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:14,minHeight:52,gap:8}}>
    <Pressable accessibilityRole="button" onPress={close} disabled={busy} style={{paddingVertical:10}}><Text style={{color:tone.accent,fontSize:14,fontWeight:'400'}}>{translate(creating?'Back':'Cancel')}</Text></Pressable>
    <Text style={{flex:1,color:tone.ink,fontSize:17,fontWeight:'400',textAlign:'center'}}>{translate(creating?'Choose a friend':'Share to chat')}</Text>
    {!creating?<Pressable accessibilityRole="button" onPress={()=>{setMulti(v=>!v);setSelected(v=>v.slice(0,1));}} disabled={busy} style={{paddingVertical:10}}><Text style={{color:tone.accent,fontSize:14}}>{translate(multi?'Single select':'Multi-select')}</Text></Pressable>:null}
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:12,paddingHorizontal:10,borderRadius:10,backgroundColor:tone.muted+'1C'}}>
    <ComposerIcon name="search" size={18} color={tone.muted}/><TextInput value={query} onChangeText={setQuery} placeholder={translate('Search chats')} placeholderTextColor={tone.muted} style={{flex:1,minHeight:42,color:tone.ink,fontSize:15}}/>
   </View>
   {!creating&&!businessId?<Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setCreating(true);setQuery('');}} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,minHeight:54}}><Text style={{color:tone.ink,fontSize:15,fontWeight:'400'}}>{translate('Create a new chat')}</Text><ComposerIcon name="plus" size={19} color={tone.accent}/></Pressable>:null}
   {!creating?<Text style={{color:tone.muted,fontSize:12,paddingHorizontal:14,paddingVertical:9}}>{translate('Recent conversations')}</Text>:null}
   {loading?<ActivityIndicator color={tone.accent} style={{marginTop:24}}/>:error?<Pressable onPress={()=>void reload()} style={{padding:16}}><Text style={{color:tone.accent}}>{translate('Could not load chats')} · {translate('Retry')}</Text></Pressable>:
    <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}}>
     {filtered.map(row=><Pressable key={row.id} accessibilityRole={creating?'button':'checkbox'} accessibilityState={creating?undefined:{checked:selected.includes(row.id)}} disabled={busy} onPress={()=>creating?void startChat(row):toggle(row.id)} style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:14,paddingVertical:9,minHeight:61}}>
      {row.avatar?<Image source={{uri:row.avatar}} style={{width:41,height:41,borderRadius:12}}/>:<View style={{width:41,height:41,borderRadius:12,backgroundColor:tone.accent+'19',alignItems:'center',justifyContent:'center'}}><Text style={{color:tone.accent,fontSize:17,fontWeight:'400'}}>{row.name.trim().slice(0,1).toUpperCase()}</Text></View>}
      <Text numberOfLines={2} style={{flex:1,color:tone.ink,fontSize:15,fontWeight:'400'}}>{row.name}</Text>
      {!creating?<View style={{width:21,height:21,borderRadius:11,borderWidth:1,borderColor:selected.includes(row.id)?tone.accent:tone.muted,backgroundColor:selected.includes(row.id)?tone.accent:'transparent',alignItems:'center',justifyContent:'center'}}>{selected.includes(row.id)?<Text style={{color:'#fff',fontSize:12}}>✓</Text>:null}</View>:null}
     </Pressable>)}
     {!filtered.length?<Text style={{color:tone.muted,textAlign:'center',padding:20}}>{translate(creating?'No accepted friends':'No matching chats')}</Text>:null}
    </ScrollView>}
   {!creating?<View style={{paddingHorizontal:12,paddingTop:8,gap:6}}>
    <Text numberOfLines={2} style={{color:tone.muted,fontSize:12}}>{messageQuoteText(source,translate)}</Text>
    {failed?<Text accessibilityRole="alert" style={{color:tone.accent,fontSize:12}}>{translate('Some messages could not be shared. Retry the remaining chats.')}</Text>:null}
    <Pressable accessibilityRole="button" testID="share-confirm" disabled={!selected.length||busy||loading||error} onPress={()=>void share()} style={{minHeight:45,backgroundColor:tone.accent,opacity:!selected.length||busy||loading||error?0.45:1,borderRadius:10,alignItems:'center',justifyContent:'center'}}>
     {busy?<ActivityIndicator size="small" color="#fff"/>:<Text style={{color:'#fff',fontSize:15,fontWeight:'400'}}>{translate('Share')}{selected.length?' ('+selected.length+')':''}</Text>}
    </Pressable>
   </View>:null}
  </KeyboardAvoidingView>
 </Modal>;
}
