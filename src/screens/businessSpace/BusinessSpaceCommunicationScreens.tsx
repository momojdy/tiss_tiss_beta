import {businessNoticeCopy} from './businessNoticeCopy';
import {noticeDisplay,noticeText} from '../../lib/notificationCopy';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {GeneralInquiryCard} from '../../shared/messaging/GeneralInquiryCard';
import {GeneralChatProductOverlay,type GeneralChatOverlayDestination} from '../Main/home/GeneralChatProductOverlay';
import {decodeGeneralInquiry,generalInquiryPreview,GENERAL_INQUIRY_PREFIX} from '../../lib/generalInquiry';
import {contrastInk, featureOrigin, featurePalette, originIndicator} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import {businessSearch} from '../../services/goodiesWorkspace';
import {goodiesBusinessNotificationTarget} from '../../features/Goodies/notifications';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, BackHandler, Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, G, Line, Polyline, Rect, SvgXml, Text as SvgText } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { decode } from 'base64-arraybuffer';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../../lib/supabase';
import {notifyInboxReadChanged,subscribeInboxCursorRefresh} from '../../services/inboxReadState';
import {WantissStickerPicker,StickerMessage,stickerMessagePreview} from '../../shared/messaging/WantissStickerPicker';
import {decodeStickerMessage,encodeStickerMessage,STICKER_BODY_PREFIX} from '../../shared/messaging/stickerCatalogue';
import {ComposerIcon} from '../Main/home/discovery/PreviewChatComposerExtras';
import {Keyboard} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {conversationText} from '../../lib/conversationText';
import {canRecallMessage,canCopyMessage,canForwardMessage,quotedMessage,messageQuoteText,SERVICE_SATISFACTION,type MessageInteractionRow} from '../../shared/messaging/messageInteractions';
import {MessageActionMenu,QuotePreview,RecalledMessage,MessageSelectionToggle,MessageBulkToolbar,type MessageMenuAnchor} from '../../shared/messaging/ConversationMessageActions';
import {reportMessageToSupport} from '../../shared/messaging/reportMessage';
import {ConversationSharePicker} from '../../shared/messaging/ConversationSharePicker';
import {useShopConversationRating} from '../../shared/messaging/useShopConversationRating';
import {VoiceRecorder,VoiceMessage} from '../../shared/messaging/VoiceNote';
import {sendVoiceNote,VOICE_PREFIX} from '../../shared/messaging/voiceNotes';

import { FX, FM, useTheme, useS, errText, rpc, useQ, useApp, useArg, Icon, Btn, Chips, Empty, Skel, ErrBox, Loading, Avatar, FIcon, Row, Divided, Pg, q } from "./BusinessSpaceShared";

export function MessagesPage() {
  const app = useApp(), s = useS(), t = useTheme(), [f, setF] = useState('All'), [statusFilter, setStatusFilter] = useState('All');
  const palette=usePaletteDocument();
  const mode=app.dark?'dark':'light';
  const [page,setPage]=useState(0);
  const c = useQ(() => q<any[]>(supabase.from('conversations').select('*').eq('business_id', app.biz.id).order('updated_at', { ascending: false }).order('id',{ascending:false}).range(page*100,page*100+99)), [app.biz.id, app.tick,page]);
  useEffect(() => {
    const channel = supabase.channel('business-goodies-conversations-' + app.biz.id)
      .on('postgres_changes', {event: '*', schema: 'public', table: 'conversations', filter: 'business_id=eq.' + app.biz.id}, () => app.bump())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [app.biz.id, app.bump]);
  useEffect(()=>subscribeInboxCursorRefresh(app.userId,()=>{if(AppState.currentState==='active')app.bump();}),[app.userId,app.bump]);
  const previewIds=(c.d??[]).map(x=>x.id);
  const previews=useQ(()=>previewIds.length?q<{conversation_id:string;body:string}[]>(supabase.rpc('wantiss_visible_conversation_previews',{p_conversation_ids:previewIds})):Promise.resolve([]),[previewIds.join(','),app.tick]);
  const previewMap=new Map((previews.d??[]).map(row=>[row.conversation_id,row.body]));
  const rows = (c.d ?? []).filter(x =>
    (statusFilter === 'All' || (statusFilter === 'Needs reply' && x.status === 'pending_vendor') ||
      (statusFilter === 'Active' && x.status === 'active') || (statusFilter === 'Closed' && x.status === 'closed')) &&
    (f === 'All' || x.feature === f)
  );
  return (
    <Pg title="Messages" onBack={app.back} refreshing={c.l && !!c.d} onRefresh={app.bump}>
      <Chips items={['All', 'Needs reply', 'Active', 'Closed'].map(k => ({ k, l: k }))} value={statusFilter} onChange={setStatusFilter} />
      <Chips items={['All', ...app.meta.feats.map(x => x.feature)].map(k => ({ k, l: k === 'All' ? 'All topics' : FX.FM[k]?.name }))} value={f} onChange={setF} />
      {c.e ? <ErrBox e={c.e} retry={c.reload} /> : c.l && !c.d ? <Loading /> : rows.length ? (
        <View style={s.cardFlat}><Divided>{rows.map(x => {
        const color=originIndicator(palette,x.feature,mode,'messageIndicator',t.blue);
        return <Row key={x.id} onPress={() => app.go('conversation', { id: x.id })} left={<Avatar text={(x.customer_name ?? '?')[0]} size={40} radius={20} bg={t.soft} />} title={x.customer_name ?? 'Customer'} sub={stickerMessagePreview(generalInquiryPreview(previews.l?'…':previews.e?'Preview unavailable':previewMap.get(x.id)??'No messages yet'))} sub2={`${x.status === 'pending_vendor' ? 'NEEDS REPLY · ' : x.status === 'active' ? 'ACTIVE · ' : x.status === 'closed' ? 'CLOSED · ' : ''}${x.feature ? FX.FM[x.feature]?.name : ''}${x.ref_label ? ` · ${x.ref_label}` : ''}`} right={x.unread_business > 0 ? <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: color, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}><Text style={{ color: contrastInk(color), fontSize: 11, fontWeight: '500' }}>{x.unread_business}</Text></View> : null} />;})}</Divided></View>
      ) : <View style={s.card}><Empty icon="chat-outline" title="No conversations yet" hint="Customer messages about your listings and orders appear here." /></View>}
      <View style={s.row}>{page>0?<Btn label="Previous" kind="soft" disabled={c.l} onPress={()=>setPage(p=>p-1)}/>:null}{c.d?.length===100?<Btn label="Next" kind="soft" disabled={c.l} onPress={()=>setPage(p=>p+1)}/>:null}</View>
    </Pg>
  );
}
export function ConversationPage() {
  const app = useApp(), s = useS(), t = useTheme(), { id } = useArg() as { id: string };
  const [text, setText] = useState(''), [sending, setSending] = useState(false), ref = useRef<ScrollView>(null);
  const {locale}=useWantissLanguage();
  const msg=(source:string)=>conversationText(locale,source);
  const [stickersOpen,setStickersOpen]=useState(false),[voiceOpen,setVoiceOpen]=useState(false);
  const [menu,setMenu]=useState<MessageInteractionRow|null>(null);
  const [anchor,setAnchor]=useState<MessageMenuAnchor>();
  const [share,setShare]=useState<MessageInteractionRow|null>(null);
  const [selectedIds,setSelectedIds]=useState<string[]|null>(null);
  const [deleteBusy,setDeleteBusy]=useState(false);
  const deleteLock=useRef(false);
  const toggleMessage=(id:string)=>setSelectedIds(prev=>prev===null?prev:prev.includes(id)?prev.filter(x=>x!==id):prev.length<100?[...prev,id]:prev);
  const messageTargets=useRef<Record<string,View|null>>({});
  const openMenu=(message:MessageInteractionRow,event?:{nativeEvent:{pageX:number;pageY:number;locationY?:number}})=>{
   if(selectedIds!==null){toggleMessage(message.id);return;}
   const fallback=event?{x:event.nativeEvent.pageX,y:event.nativeEvent.pageY-(event.nativeEvent.locationY??0),bottom:event.nativeEvent.pageY}:undefined;
   const show=(value:MessageMenuAnchor|undefined)=>{if(threadRef.current!==message.conversation_id)return;setAnchor(value);setMenu(message);};
   const target=messageTargets.current[message.id];
   if(target?.measureInWindow)target.measureInWindow((x,y,w,h)=>show(w>0&&h>0?{x:x+w/2,y,bottom:y+h}:fallback));else show(fallback);
  };
  const [reply,setReply]=useState<{conversationId:string;id:string}|null>(null);
  const recallLock=useRef(false);
  const threadRef=useRef(id);threadRef.current=id;
  const tone={ink:t.ink,muted:t.mute,surface:t.chip,accent:t.blue};
  const [inquiryPanel,setInquiryPanel]=useState<GeneralChatOverlayDestination>();
  const sendingRef=useRef(false),input=useRef<TextInput>(null);
  useEffect(()=>{setStickersOpen(false);setVoiceOpen(false);setText('');setInquiryPanel(undefined);setMenu(null);setReply(null);setShare(null);setSelectedIds(null);},[id,app.userId]);
  const conv = useQ(() => q<any>(supabase.from('conversations').select('*').eq('id', id).single()), [id,app.tick]);
  const ms = useQ(() => q<MessageInteractionRow[]>(supabase.rpc('wantiss_secure_messages_v2',{p_conversation_id:id})), [id, app.tick]);
  const [hidden,setHidden]=useState<{id:string;ids:string[]}>({id,ids:[]});
  const rows=(ms.d??[]).filter(m=>m.conversation_id===id&&(hidden.id!==id||!hidden.ids.includes(m.id)));
  useEffect(()=>{setHidden({id,ids:[]});},[id,app.userId]);
  const original=reply?.conversationId===id?quotedMessage(rows,id,reply.id):undefined;
  const selected=menu?quotedMessage(rows,id,menu.id):undefined;
  const shopRating=useShopConversationRating(conv.d?.id===id&&conv.d?.business_id===app.biz.id&&['general','goodies'].includes(conv.d.feature)?id:undefined,app.userId,app.tick);
  const nameFor=(message:MessageInteractionRow)=>message.sender_id===app.userId?msg('You'):message.sender_id===conv.d?.customer_id?conv.d?.customer_name??msg('Customer'):msg('Shop team');
  const jumpTo=(messageId:string)=>{Keyboard.dismiss();requestAnimationFrame(()=>ref.current?.scrollTo({y:Math.max(0,(offsets.current[messageId]??0)-8),animated:true}));};
  const offsets=useRef<Record<string,number>>({});
  const hideMessages=(ids:string[])=>{
   if(!ids.length||deleteLock.current)return;
   Alert.alert(msg('Delete messages?'),msg('These messages will be removed only from your chat history.'),[
    {text:msg('Cancel'),style:'cancel'},
    {text:msg('Delete'),style:'destructive',onPress:()=>{if(deleteLock.current||threadRef.current!==id)return;deleteLock.current=true;setDeleteBusy(true);void (async()=>{
     try{const data=await q<number>(supabase.rpc('wantiss_hide_messages',{p_conversation_id:id,p_message_ids:ids}));if(data!==ids.length)throw new Error('Delete failed');
      if(threadRef.current===id){setHidden(prev=>({id,ids:[...new Set([...(prev.id===id?prev.ids:[]),...ids])]}));setSelectedIds(null);setReply(prev=>prev?.conversationId===id&&ids.includes(prev.id)?null:prev);}
      notifyInboxReadChanged(app.userId);ms.reload();conv.reload();app.bump();
     }catch(e){app.toast(errText(e));}finally{deleteLock.current=false;setDeleteBusy(false);}
    })();}}
   ]);
  };
  const recall=(message:MessageInteractionRow)=>{
   if(!canRecallMessage(message,app.userId)||message.conversation_id!==id||recallLock.current)return;
   Alert.alert(msg('Recall message?'),msg('This removes the text from both sides of the conversation.'),[
    {text:msg('Cancel'),style:'cancel'},
    {text:msg('Recall'),style:'destructive',onPress:()=>{if(recallLock.current||threadRef.current!==id)return;recallLock.current=true;void (async()=>{
     try{await q(supabase.rpc('wantiss_recall_message',{p_conversation_id:id,p_message_id:message.id}));setReply(prev=>prev?.id===message.id?null:prev);ms.reload();conv.reload();app.bump();}
     catch(e){app.toast(errText(e));}finally{recallLock.current=false;}
    })();}}
   ]);
  };
  useEffect(() => {
    const channel = supabase.channel('business-goodies-thread-' + id)
      .on('postgres_changes', {event: '*', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + id}, () => app.bump())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, app.bump]);
  useEffect(()=>subscribeInboxCursorRefresh(app.userId,()=>{if(AppState.currentState==='active')app.bump();}),[app.userId,app.bump]);
  const [foreground,setForeground]=useState(AppState.currentState==='active'||AppState.currentState===null);
  useEffect(()=>{const listener=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>listener.remove();},[]);
  const lastUnread=ms.d?.filter(m=>m.conversation_id===id&&m.sender_id===conv.d?.customer_id&&!m.read_at).map(m=>m.id).join(',')||'';
  const lastReadAttempt=useRef('');
  useEffect(()=>{
    if(!foreground||ms.l||ms.e||!ms.d||conv.d?.id!==id||conv.d?.business_id!==app.biz.id||(!lastUnread&&!conv.d?.unread_business))return;
    const key=id+':'+lastUnread+':'+conv.d.unread_business;
    if(lastReadAttempt.current===key)return;
    lastReadAttempt.current=key;
    void rpc('mark_conversation_read',{p_conv:id}).then(()=>{notifyInboxReadChanged(app.userId);app.bump();}).catch(()=>{lastReadAttempt.current='';});
  },[id,lastUnread,conv.d?.id,conv.d?.unread_business,conv.d?.business_id,app.biz.id,app.bump,foreground,ms.l,ms.e,ms.d]);
  const send = async (stickerKey?:string):Promise<boolean> => {
    const body = stickerKey?encodeStickerMessage(stickerKey):text.trim(); if (!body || sending || sendingRef.current || !c || c.status==='closed' || c.business_id!==app.biz.id) return false;
    if(!stickerKey&&(body.startsWith(STICKER_BODY_PREFIX)||body.startsWith(GENERAL_INQUIRY_PREFIX)||body.startsWith(VOICE_PREFIX))){app.toast('Use the sticker picker to send Wantiss stickers.');return false;}
    sendingRef.current=true;setSending(true);
    try {
      const target=reply?.conversationId===id?reply.id:undefined;
      if(target){
        await q(supabase.rpc('wantiss_send_quoted_message',{p_conversation_id:id,p_body:body,p_reply_to_id:target}));
        setReply(prev=>prev?.conversationId===id&&prev.id===target?null:prev);
      }else if (c?.feature === 'goodies') {
        await q(supabase.rpc('goodies_vendor_reply', { p_conversation_id: id, p_body: body }));
      } else {
        await q(supabase.from('messages').insert({ conversation_id: id, sender_id: app.userId, body }));
      }
      if(!stickerKey&&threadRef.current===id)setText(''); ms.reload(); conv.reload(); app.bump();return true;
    } catch (e) { app.toast(errText(e));return false; } finally { sendingRef.current=false;setSending(false); }
  };
  const c = conv.d;
  return (
    <Pg title={c?.customer_name ?? 'Conversation'} onBack={app.back} scroll={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {conv.e?<ErrBox e={conv.e} retry={conv.reload}/>:null}
        {c ? <Pressable onPress={() => c.feature && app.go('feature', { k: c.feature, focus: c.ref_id })} style={[s.card, { padding: 12, marginBottom: 10 }]}><Text style={s.mut}>About</Text><Text style={s.rt}>{c.ref_label ?? 'Conversation'}{c.feature ? ` · ${FX.FM[c.feature]?.name} ›` : ''}</Text></Pressable> : null}
        {shopRating.ready&&shopRating.score!==null?<Text style={{color:t.mute,fontSize:12,fontWeight:'400',paddingVertical:5}}>{msg('Service rating')} · {msg(SERVICE_SATISFACTION[shopRating.score-1])}</Text>:null}
        <ScrollView ref={ref} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          {ms.e ? <ErrBox e={ms.e} retry={ms.reload} /> : ms.l && !ms.d ? <Loading n={3} h={44} /> : rows.length ? rows.map(m => {
            const mine=m.sender_id===app.userId, inquiry=c?.feature==='general'?decodeGeneralInquiry(m.body):null, quoted=quotedMessage(rows,id,m.reply_to_id);
            if(m.recalled_at)return <View key={m.id} onLayout={e=>{offsets.current[m.id]=e.nativeEvent.layout.y;}} style={{flexDirection:'row',alignItems:'center'}}>{selectedIds!==null?<MessageSelectionToggle tone={tone} translate={msg} checked={selectedIds.includes(m.id)} onPress={()=>toggleMessage(m.id)}/>:null}<Pressable ref={node=>{messageTargets.current[m.id]=node;}} onLongPress={event=>openMenu(m,event)} style={{flex:1}}><RecalledMessage mine={mine} tone={tone} translate={msg}/></Pressable></View>;
            return <View key={m.id} onLayout={e=>{offsets.current[m.id]=e.nativeEvent.layout.y;}} style={{flexDirection:'row',alignItems:'center',alignSelf:mine?'flex-end':'flex-start',maxWidth:'100%',gap:4}}>
              {selectedIds!==null?<MessageSelectionToggle tone={tone} translate={msg} checked={selectedIds.includes(m.id)} onPress={()=>toggleMessage(m.id)}/>:null}
              <View pointerEvents={selectedIds!==null?'none':'auto'} style={{maxWidth:inquiry?'100%':selectedIds!==null?'70%':'78%',gap:4}}>
              {inquiry?<Pressable ref={node=>{messageTargets.current[m.id]=node;}} onLongPress={event=>openMenu(m,event)} delayLongPress={350}><GeneralInquiryCard inquiry={inquiry} dark={app.dark} merchant onService={item=>{Keyboard.dismiss();setStickersOpen(false);setInquiryPanel({kind:'service',marketId:item.market_id,productId:item.product_id,title:item.title});}}/></Pressable>:
               <Pressable ref={node=>{messageTargets.current[m.id]=node;}} accessibilityRole="button" accessibilityHint={msg('Hold for message actions')} onLongPress={event=>openMenu(m,event)} delayLongPress={350} accessibilityActions={[{name:'longpress',label:msg('Message actions')}]} onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='longpress')openMenu(m);}} style={{backgroundColor:decodeStickerMessage(m.body)?'transparent':mine?t.blue:t.chip,borderRadius:14,paddingHorizontal:13,paddingVertical:10}}>
                {m.body.startsWith(VOICE_PREFIX)?<VoiceMessage body={m.body} conversationId={id} senderId={m.sender_id} messageId={m.id} tone={{...tone,ink:mine?'#fff':t.ink}} translate={msg}/>:decodeStickerMessage(m.body)?<StickerMessage body={m.body}/>:<Text style={{color:mine?'#fff':t.ink,fontSize:13,fontWeight:'400'}}>{m.body}</Text>}
               </Pressable>}
              {m.reply_to_id?<View style={{minWidth:150}}><QuotePreview tone={tone} translate={msg} name={quoted?nameFor(quoted):undefined} body={messageQuoteText(quoted,msg)} onJump={quoted?()=>jumpTo(quoted.id):undefined}/></View>:null}
              {mine&&['general','goodies'].includes(c?.feature)?<Text style={{color:m.read_at?t.mute:t.blue,fontSize:10,fontWeight:'400',textAlign:'right'}}>{msg(m.read_at?'Read':'Unread')}</Text>:null}
              </View>
            </View>;
          }) : <Empty icon="message-text-outline" title="No messages yet" />}
        </ScrollView>
        {selectedIds!==null?<MessageBulkToolbar tone={tone} translate={msg} count={selectedIds.length} busy={deleteBusy} onCancel={()=>setSelectedIds(null)} onDelete={()=>hideMessages(selectedIds)}/>:null}
        {selectedIds===null&&reply?.conversationId===id?<QuotePreview tone={tone} translate={msg} name={original?nameFor(original):undefined} body={messageQuoteText(original,msg)} onDismiss={()=>setReply(null)}/>:null}
        {selected?<MessageActionMenu tone={tone} dark={app.dark} translate={msg} anchor={anchor} onClose={()=>setMenu(null)}
         onReply={!selected.recalled_at?()=>{setReply({conversationId:id,id:selected.id});setStickersOpen(false);requestAnimationFrame(()=>input.current?.focus());}:undefined}
         onShare={canForwardMessage(selected,app.userId)?()=>{Keyboard.dismiss();requestAnimationFrame(()=>setShare(selected));}:undefined}
         onReport={!selected.recalled_at&&selected.sender_id!==app.userId?()=>Alert.alert(msg('Report this message?'),msg('This sends the selected message to Wantiss support for review.'),[{text:msg('Cancel'),style:'cancel'},{text:msg('Report'),onPress:()=>{void reportMessageToSupport(selected).then(code=>Alert.alert(msg('Report submitted'),code)).catch(()=>Alert.alert(msg('Could not submit report'),msg('Please try again.')));}}]):undefined}
         onDelete={()=>hideMessages([selected.id])} onBulkDelete={()=>{Keyboard.dismiss();setStickersOpen(false);setVoiceOpen(false);setSelectedIds([selected.id]);}}
         onCopy={canCopyMessage(selected)?()=>{void Clipboard.setStringAsync(selected.body).catch(()=>app.toast(msg('Could not copy message')));}:undefined}
         onRecall={canRecallMessage(selected,app.userId)?()=>recall(selected):undefined}/>:null}
        {share&&share.conversation_id===id?<ConversationSharePicker source={share} ownerId={app.userId} businessId={app.biz.id} tone={tone} translate={msg} onClose={()=>setShare(null)} onSent={()=>{ms.reload();app.bump();}}/>:null}
        <View style={{display:selectedIds===null?'flex':'none'}}><View style={[s.row, { paddingTop: 8 }]}><Pressable accessibilityRole="button" accessibilityLabel="Voice input" onPress={()=>{Keyboard.dismiss();setStickersOpen(false);setVoiceOpen(v=>!v);}} style={{padding:8}}><ComposerIcon name={voiceOpen?"keyboard":"mic"} color={t.ink}/></Pressable><TextInput ref={input} editable={!voiceOpen} onFocus={()=>{setStickersOpen(false);setVoiceOpen(false);}} style={[s.fld, { flex: 1 }]} value={text} onChangeText={setText} maxLength={c?.feature === 'goodies' ? 2000 : undefined} placeholder="Write a reply" placeholderTextColor={t.mute} onSubmitEditing={()=>void send()} returnKeyType="send" /><Pressable accessibilityRole="button" accessibilityLabel={stickersOpen?"Phone keyboard":"Wantiss stickers"} onPress={()=>{if(stickersOpen){setStickersOpen(false);requestAnimationFrame(()=>input.current?.focus());}else{Keyboard.dismiss();setVoiceOpen(false);setStickersOpen(true);}}} style={{padding:10}}><ComposerIcon name={stickersOpen?"keyboard":"smile"} color={t.ink}/></Pressable><Btn label="Send" small busy={sending} disabled={voiceOpen || !text.trim() || !c || c.status==='closed'} onPress={()=>void send()} style={{ minHeight: 46 }} /></View>
        {voiceOpen&&selectedIds===null?<VoiceRecorder key={id+':'+app.userId} tone={tone} translate={msg} disabled={sending||!c||c.status==='closed'} onClose={()=>setVoiceOpen(false)} onSend={async note=>{
 if(!c||c.business_id!==app.biz.id||c.status==='closed'||threadRef.current!==id||sendingRef.current)return false;
 sendingRef.current=true;setSending(true);try{await sendVoiceNote(id,app.userId,note,reply?.conversationId===id?reply.id:undefined);if(threadRef.current===id){setReply(null);ms.reload();conv.reload();app.bump();}return true;}catch{return false;}finally{sendingRef.current=false;setSending(false);}
 }}/>:null}
        {stickersOpen?<WantissStickerPicker key={id+':'+app.userId} owner={app.userId} disabled={sending||!c||c.status==='closed'} onSend={send} onKeyboard={()=>{setStickersOpen(false);requestAnimationFrame(()=>input.current?.focus());}} ink={t.ink} surface={t.chip} muted={t.mute}/>:null}
        </View>
        {inquiryPanel?<GeneralChatProductOverlay destination={inquiryPanel} dark={app.dark} onClose={()=>setInquiryPanel(undefined)}/>:null}
      </KeyboardAvoidingView>
    </Pg>
  );
}

/* ---------- notifications ---------- */
export function NotificationsPage() {
 const {locale}=useWantissLanguage();
 const copy=(source:string)=>businessNoticeCopy(locale,source);
  const app = useApp(), s = useS(), t = useTheme();
  const palette=usePaletteDocument();
  const mode=app.dark?'dark':'light';
  const [page,setPage]=useState(0);
  const n = useQ(() => q<any[]>(supabase.from('notifications').select('*')
    .eq('user_id', app.userId).contains('metadata', { business_id: app.biz.id })
    .order('created_at', { ascending: false }).order('id',{ascending:false}).range(page*80,page*80+79)), [app.biz.id, app.userId, app.tick,page]);
  useEffect(() => {
    const channel = supabase.channel('business-goodies-notifications-' + app.userId)
      .on('postgres_changes', {event: '*', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + app.userId}, () => app.bump())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [app.userId, app.bump]);
  const open = async (x: any) => {
    if (!x.read) {
      try {
        await q(supabase.from('notifications').update({ read: true }).eq('id', x.id).eq('user_id', app.userId));
        app.bump();
      } catch { /* read state is not critical */ }
    }
    const metadata = x.metadata ?? {};
    if (x.notification_type === 'store_message' && metadata.conversation_id) {
      app.go('conversation', { id: String(metadata.conversation_id) });
      return;
    }
    if(metadata.business_id&&String(metadata.business_id)!==app.biz.id)return;
    if (x.destination === 'business_general' && String(x.notification_type || '').startsWith('general_import_') && String(metadata.business_id) === app.biz.id) { app.go('feature', { k: 'general', section: 'access' }); return; }
    const goodiesTarget = goodiesBusinessNotificationTarget(x, app.biz.id);
    if (goodiesTarget) {if(goodiesTarget.page==='payouts')app.panel('payouts');else app.go(goodiesTarget.page,goodiesTarget.arg);return;}
    const l = x.link ?? {};
    if (l.view === 'feat' && l.arg) app.go('feature', { k: l.arg, focus: l.arg }); else if (l.view === 'wallet') app.panel('payouts'); else if (l.view === 'onboard') app.go('registration'); else if (l.view === 'promo') app.go('promotions');
  };
  return (
    <Pg title={copy('Notifications')} onBack={app.back} refreshing={n.l && !!n.d} onRefresh={app.bump} right={n.d?.some(x => !x.read) ? <Pressable onPress={async () => { try { await q(supabase.from('notifications').update({ read: true }).eq('user_id', app.userId).contains('metadata', { business_id: app.biz.id }).eq('read', false)); app.bump(); } catch { app.toast(noticeText(locale,'Could not mark notifications as read.')); } }}><Text style={s.link}>{copy('Mark all as read')}</Text></Pressable> : null}>
      {n.e ? <ErrBox e={n.e} retry={n.reload} /> : n.l && !n.d ? <Loading /> : (n.d ?? []).length ? <View style={s.cardFlat}><Divided>{(n.d ?? []).map(x => {
          const origin=featureOrigin(x.feature_name??x.feature);
          const colors=featurePalette(palette,origin,mode);
          const iconKey=origin==='artslits'?'arts':origin;
          return <Row key={x.id} onPress={() => open(x)} left={iconKey ? <FIcon k={iconKey} indicatorColor={colors.notificationIndicator??colors.primary} /> : <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell-outline" size={18} color={t.blue} /></View>} title={noticeDisplay(locale,x.notification_type,String(x.title??''))} sub={new Date(x.created_at).toLocaleString(locale)} right={!x.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: originIndicator(palette,origin,mode,'unreadNotificationDot',t.blue) }} /> : null} />;})}</Divided></View>
        : <View style={s.card}><Empty icon="bell-outline" title={copy('No notifications yet')} /></View>}
      <View style={s.row}>{page>0?<Btn label={copy('Previous')} kind="soft" disabled={n.l} onPress={()=>setPage(p=>p-1)}/>:null}{n.d?.length===80?<Btn label={copy('Next')} kind="soft" disabled={n.l} onPress={()=>setPage(p=>p+1)}/>:null}</View>
    </Pg>
  );
}

/* ---------- search ---------- */
export function SearchPage() {
  const app = useApp(), s = useS(), t = useTheme();
  const { query, scope } = app.searchDraft;
  const { biz, meta: { feats }, workspaceFeature } = app;
  const search = query.trim();
  const key = JSON.stringify([biz.id, workspaceFeature, search]);
  const [response, setResponse] = useState<{ key: string; rows: any[] | null } | null>(null);
  useEffect(() => {
    if (search.length < 2) return;
    let active = true;
    const pending = setTimeout(async () => {
      try {
        const rows = await businessSearch({ biz, meta: { feats }, workspaceFeature }, search);
        if (active) setResponse({ key, rows });
      } catch {
        if (active) setResponse({ key, rows: null });
      }
    }, 250);
    return () => { active = false; clearTimeout(pending); };
  }, [search, key, biz, feats, workspaceFeature]);
  const go = (r: any) => { if(r.page){app.go(r.page,{focus:r.rec_id});return;} if (r.target === 'wallet') app.panel('payouts'); else if (r.target === 'promo') app.go('promotions'); else app.go('feature', { k: r.feature, focus: r.rec_id }); };
  const current = response?.key === key ? response : null;
  const results = current?.rows?.filter(row => scope === 'All' || row.scope === scope) ?? [];
  return (
    <Pg title="Search" onBack={app.back}>
      <TextInput autoFocus style={s.fld} value={query} onChangeText={value => app.setSearchDraft({ query: value, scope })} placeholder="Listings, orders, customers, payouts" placeholderTextColor={t.mute} returnKeyType="search" />
      <Chips items={['All', 'Listings', 'Orders', 'Customers', 'Promotions', 'Money']} value={scope} onChange={(value: string) => app.setSearchDraft({ query, scope: value })} />
      <View style={s.cardFlat}>
        {search.length < 2 ? <Empty icon="magnify" title="Search this business" hint="Type at least two letters." /> : !current ? <View style={{ padding: 12 }}><Skel h={90} /></View> : !current.rows ? <Empty icon="wifi-off" title="Search failed" hint="Check your connection and try again." /> : results.length ? <Divided>{results.map((r, i) => <Row key={i} onPress={() => go(r)} left={<FIcon k={r.feature} />} title={r.title} sub={r.sub} right={<Icon name="chevron-right" size={18} color={t.mute} />} />)}</Divided> : <Empty icon="magnify-close" title="No matches" hint="Try another word or filter." />}
      </View>
    </Pg>
  );
}
/** Edge handle: arrow tab, tap to reveal the search icon, tap again to open search. Drag it; it rests only on the left or right edge. */
export function SearchHandle({ onOpen }: { onOpen: () => void }) {
  const t = useTheme(), ins = useSafeAreaInsets(), { width: W, height: H } = useWindowDimensions();
  const [side, setSide] = useState<'l' | 'r'>('r'), [open, setOpen] = useState(false), [drag, setDrag] = useState(false);
  const pos = useRef(new Animated.ValueXY({ x: 0, y: H * 0.45 })).current, timer = useRef<any>(null), sideRef = useRef<'l' | 'r'>('r'), openRef = useRef(false), y0 = useRef(H * 0.45), x0 = useRef(0);
  const reveal = () => { openRef.current = true; setOpen(true); clearTimeout(timer.current); timer.current = setTimeout(() => { openRef.current = false; setOpen(false); }, 2800); };
  const SZ = 50, TAB = 22;
  const xFor = (sd: 'l' | 'r', o: boolean) => (sd === 'r' ? W - (o ? SZ + 10 : TAB) : o ? 10 : 0);
  useEffect(() => { pos.setValue({ x: xFor(side, open), y: y0.current }); }, [side, open, W]); // eslint-disable-line react-hooks/exhaustive-deps
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { pos.stopAnimation((v: any) => { x0.current = v.x; y0.current = v.y; }); setDrag(false); },
    onPanResponderMove: (_: any, g: any) => {
      if (!drag && Math.hypot(g.dx, g.dy) < 6) return;
      setDrag(true); clearTimeout(timer.current);
      const nx = Math.max(0, Math.min(W - SZ, x0.current + g.dx)), ny = Math.max(ins.top + 80, Math.min(H - ins.bottom - 150, y0.current + g.dy));
      pos.setValue({ x: nx, y: ny });
    },
    onPanResponderRelease: (_: any, g: any) => {
      if (Math.hypot(g.dx, g.dy) < 6) { if (!openRef.current) reveal(); else { openRef.current = false; setOpen(false); onOpen(); } return; }
      const cx = Math.max(0, Math.min(W - SZ, x0.current + g.dx)) + SZ / 2, sd: 'l' | 'r' = cx < W / 2 ? 'l' : 'r';
      y0.current = Math.max(ins.top + 80, Math.min(H - ins.bottom - 150, y0.current + g.dy));
      sideRef.current = sd; setSide(sd); setDrag(false); reveal();
      Animated.spring(pos, { toValue: { x: xFor(sd, true), y: y0.current }, useNativeDriver: false, bounciness: 6 }).start();
    },
  })).current;
  const round = open || drag;
  return (
    <Animated.View {...pan.panHandlers} accessibilityLabel="Search" style={{ position: 'absolute', zIndex: 15, width: round ? SZ : TAB, height: round ? SZ : 58, backgroundColor: t.blue, alignItems: 'center', justifyContent: 'center', borderRadius: round ? SZ / 2 : 14, borderTopRightRadius: round ? SZ / 2 : side === 'l' ? 14 : 0, borderBottomRightRadius: round ? SZ / 2 : side === 'l' ? 14 : 0, borderTopLeftRadius: round ? SZ / 2 : side === 'r' ? 14 : 0, borderBottomLeftRadius: round ? SZ / 2 : side === 'r' ? 14 : 0, transform: pos.getTranslateTransform(), shadowColor: t.blue, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
      <MaterialCommunityIcons name={round ? 'magnify' : side === 'r' ? 'chevron-left' : 'chevron-right'} size={round ? 24 : 20} color="#fff" />
    </Animated.View>
  );
}

/* ---------- promotions ---------- */
