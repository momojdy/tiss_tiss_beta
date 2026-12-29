import {noticeText,noticeDisplay} from '../../lib/notificationCopy';
import {useCommerceTheme} from '../../shared/appearance/commerceStyles';
import {MessageHeaderIcon} from '../../shared/messaging/MessageHeaderIcon';
import {MAIN_NOTIFICATION_FILTER} from '../../shared/inbox/notificationFilter';
import {loadKonsolissPreviewNotices,markKonsolissPreviewNoticeRead,warehouseNoticeTarget,WAREHOUSE_NOTICE,PREVIEW_WAREHOUSE_NOTICE} from '../../shared/inbox/konsolissWarehouseNotices';
import {konsolissDemoEnabled} from '../Konsoliss/konsolissPreviewScenarios';
import {notifyInboxReadChanged,subscribeInboxCursorRefresh} from '../../services/inboxReadState';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

import {additionalOriginColors, featureOrigin, originColors, originIndicator} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import {UnreadDot} from '../../shared/featurePalette/UnreadDot';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {WorkActivityModal} from './profilePreview/CreatorAnalytics';
import {creatorNoticeLabel,isCreatorNotice,notifyWorkNoticeRead,watchWorkNoticeRead,workNoticeId} from './profilePreview/creator-insights';

type NotificationRow = {
  id: string; title: string | null; body: string | null; read: boolean | null;
  feature_name: string | null; notification_type?: string | null; destination?: string | null;
  metadata?: Record<string, unknown> | null; created_at: string;
};
let nextCustomerNotificationChannel=0;
const PINK = '#FBE8EF', MAGENTA = '#BF008E', INK = '#302631', MUTED = '#827783';
const featureKey = (value?: string | null) => (value || 'general').trim().toLowerCase();
const destinationFor = (n: NotificationRow): string | null => {
  const raw = String(n.destination || n.metadata?.destination || n.metadata?.screen || n.metadata?.route || '').trim().toLowerCase();
  const key = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const routes: Record<string,string> = {
    messages:'messages', message:'messages', storechat:'messages', 'store chat':'messages', chat:'messages',
    notifications:'notifications', wallet:'wallet', 'wallet notifications':'walletNotifications',
    flyz:'flyz', 'flyz trips':'flyzMyTrips', 'flyz deals':'flyzDeals',
    goodies:'goodies', 'pumping goodies':'goodies', frenzies:'frenzies',
    konsoliss:'konsoliss', woulib:'woulib', gatherz:'gatherz',
    stayz:'stayz', glowz:'glowz', prezo:'prezo',
    orders:'goodies/orders', 'my orders':'goodies/orders', 'goodies/orders':'goodies/orders', 'goodies orders':'goodies/orders'
  };
  if (n.metadata?.conversation_id || n.notification_type === 'store_message') return 'messages';
  if (key) return routes[key] || null;
  return routes[featureKey(n.feature_name)] || null;
};
export default function NotificationsScreen({ onBack, onNavigate, embedded = false }: { onBack: () => void; onNavigate: (screen: string, conversationId?: string) => void; embedded?: boolean }) {
  const {styles:s,colors,dark}=useMessageTheme();
  const {t,locale}=useWantissLanguage();
  const nt = (source: string) => noticeText(locale,source);
  const [openWork,setOpenWork]=useState<string>();
  const MAGENTA=colors.accent;
  const palette = usePaletteDocument(), mode = dark ? 'dark' : 'light';
  const featureColor = (value: string | null, field: 'notificationIndicator' | 'unreadNotificationDot') => {
    const origin = featureOrigin(value);
    return originIndicator(palette, origin, mode, field, origin ? originColors[origin] ?? additionalOriginColors[origin] ?? MAGENTA : MAGENTA);
  };
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeq=useRef(0);
  const load = useCallback(async () => {
    const request=++requestSeq.current;
    try {
      const {data:auth,error:authError}=await supabase.auth.getUser();
      if(request!==requestSeq.current)return;
      if(!auth.user||authError){setItems([]);setLoading(false);setError('Sign in to view your notifications.');return;}
      const owner=auth.user.id;
      const [{data,error:queryError},preview]=await Promise.all([
        supabase.from('notifications').select('id,title,body,read,feature_name,notification_type,destination,metadata,created_at')
          .eq('user_id',owner).or(MAIN_NOTIFICATION_FILTER).order('created_at',{ascending:false}).limit(100),
        loadKonsolissPreviewNotices(owner).catch(()=>[]),
      ]);
      if(request!==requestSeq.current)return;
      if(queryError){setError('Could not load notifications.');setLoading(false);return;}
      let rows=[...((data||[]) as NotificationRow[]),...preview].sort((a,b)=>b.created_at.localeCompare(a.created_at));
      const accepted=rows.filter(n=>n.notification_type==='friend_accepted'&&typeof n.metadata?.sender_id==='string');
      if(accepted.length){
        const {data:profiles}=await supabase.rpc('wantiss_message_contact_profiles');
        const byId=new Map<string,string>((Array.isArray(profiles)?profiles:[]).map((p:any)=>[p.id,typeof p.full_name==='string'&&p.full_name.trim()?p.full_name.trim():'Wantiss member']));
        rows=rows.map(n=>n.notification_type==='friend_accepted'&&typeof n.metadata?.sender_id==='string'
          ? {...n,body:(byId.get(n.metadata.sender_id)||'Wantiss member')+' accepted your friend request.'}:n);
      }
      const session=await supabase.auth.getSession();
      if(request!==requestSeq.current||session.data.session?.user.id!==owner)return;
      setItems(rows);setError('');setLoading(false);
    }catch{if(request===requestSeq.current){setError('Could not load notifications.');setLoading(false);}}
  }, []);
  useEffect(() => {
    let channel:ReturnType<typeof supabase.channel>|undefined;
    let alive=true,bindSeq=0,owner:string|null=null;
    let unsubscribeInbox:(()=>void)|undefined;
    let pending:ReturnType<typeof setTimeout>|undefined;
    const disconnect=()=>{unsubscribeInbox?.();unsubscribeInbox=undefined;if(channel){void supabase.removeChannel(channel);channel=undefined;}};
    const bind=async()=>{
      const request=++bindSeq;
      const {data}=await supabase.auth.getUser();
      if(!alive||request!==bindSeq)return;
      const next=data.user?.id??null;
      if(next!==owner){disconnect();owner=next;requestSeq.current++;setItems([]);setLoading(true);}
      if(next&&!channel){
        unsubscribeInbox=subscribeInboxCursorRefresh(next,()=>{if(alive)void load();});
        // A fresh topic avoids binding again after subscribe() on a channel still being removed.
        channel=supabase.channel('customer-notifications-'+next+'-'+(++nextCustomerNotificationChannel))
          .on('postgres_changes',{event:'*',schema:'public',table:'notifications',filter:'user_id=eq.'+next},()=>{if(alive)void load();})
          .subscribe();
      }
      void load();
    };
    void bind();
    const auth=supabase.auth.onAuthStateChange((_event,session)=>{
      if((session?.user.id??null)===owner)return;
      requestSeq.current++;bindSeq++;setItems([]);setLoading(true);clearTimeout(pending);
      pending=setTimeout(()=>{if(alive)void bind();},0);
    });
    const stopReadSync=watchWorkNoticeRead(()=>void load());
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void load();});
    // Private broadcast normally updates immediately; test mode also has a bounded foreground fallback.
    const poll=konsolissDemoEnabled()?setInterval(()=>{if(AppState.currentState==='active')void load();},5000):undefined;
    return()=>{alive=false;requestSeq.current++;bindSeq++;clearTimeout(pending);if(poll)clearInterval(poll);foreground.remove();auth.data.subscription.unsubscribe();stopReadSync();disconnect();};
  }, [load]);
  const unread = useMemo(() => items.filter(n => !n.read).length, [items]);
  const markRead = async (n: NotificationRow) => {
    const warehouseRoute=warehouseNoticeTarget(n);
    if((n.notification_type===WAREHOUSE_NOTICE||n.notification_type===PREVIEW_WAREHOUSE_NOTICE)&&!warehouseRoute)return;
    if (!n.read) {
      const {data:auth}=await supabase.auth.getUser();
      if(!auth.user)return;
      if(n.notification_type===PREVIEW_WAREHOUSE_NOTICE){
        try{await markKonsolissPreviewNoticeRead(auth.user.id,n.id);}
        catch{setError('Could not mark notifications as read.');return;}
      }else{
        const {error:updateError}=await supabase.from('notifications').update({read:true,updated_at:new Date().toISOString()}).eq('id',n.id).eq('user_id',auth.user.id).or(MAIN_NOTIFICATION_FILTER);
        if(updateError){setError('Could not mark notifications as read.');return;}
      }
      const session=await supabase.auth.getSession();
      if(session.data.session?.user.id!==auth.user.id)return;
      setItems(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item));
      notifyInboxReadChanged(auth.user.id);
    }
    if (isCreatorNotice(n.notification_type)) {
      if (!n.read) notifyWorkNoticeRead();
      const id=workNoticeId(n.metadata?.work_id);
      if(id)setOpenWork(id);
      return;
    }
    if ((n.notification_type === 'friend_accepted' || n.notification_type === 'friend_request') && typeof n.metadata?.sender_id === 'string') { onNavigate('messages/profile', n.metadata.sender_id); return; }
    if(['general_price_drop','general_restock','general_promotion'].includes(n.notification_type??'')&&typeof n.metadata?.product_id==='string'){onNavigate('general/product',n.metadata.product_id);return;}
    if(warehouseRoute){onNavigate(warehouseRoute.screen,warehouseRoute.piece);return;}
    if(featureKey(n.feature_name)==='konsoliss'&&n.destination==='konsoliss'){
      onNavigate('konsoliss/notice',n.id);
      return;
    }
    const target = destinationFor(n);
    if (target) onNavigate(target, target === 'messages' && typeof n.metadata?.conversation_id === 'string' ? n.metadata.conversation_id : undefined);
  };
  const markAll = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user || unread === 0) return;
    const owner=auth.user.id;
    const [{error:updateError},previewError]=await Promise.all([
      supabase.from('notifications').update({read:true,updated_at:new Date().toISOString()}).eq('user_id',owner).eq('read',false).or(MAIN_NOTIFICATION_FILTER),
      konsolissDemoEnabled()?markKonsolissPreviewNoticeRead(owner,null).then(()=>null,e=>e):Promise.resolve(null),
    ]);
    const session=await supabase.auth.getSession();if(session.data.session?.user.id!==owner)return;
    if(updateError||previewError){setError('Could not mark notifications as read.');void load();}
    else{setItems(prev=>prev.map(n=>({...n,read:true})));notifyInboxReadChanged(auth.user.id);notifyWorkNoticeRead();}
  };
  return <View style={s.root}>
    {!embedded && <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={nt('Back')} onPress={onBack} hitSlop={12} style={s.back}><MessageHeaderIcon name="back" size={20} color={MAGENTA} /></Pressable>
      <View style={{ flex: 1, height: 38, justifyContent: "center" }}><Text style={s.title}>{nt("Notifications")}</Text></View>
      {unread > 0 && <Pressable onPress={markAll} style={s.markAllButton} hitSlop={8}><Text style={s.markAll}>{nt("Read all")}</Text></Pressable>}
    </View>}
    {embedded && unread > 0 && <Pressable onPress={markAll} style={[s.markAllButton,{alignSelf:'flex-end',marginRight:18,marginTop:12}]}><Text style={s.markAll}>{nt("Read all")}</Text></Pressable>}
    {loading ? <View style={s.center}><ActivityIndicator color={MAGENTA}/><Text style={s.emptyText}>{nt("Loading your notifications…")}</Text></View> :
      error ? <View style={s.center}><MaterialCommunityIcons name="alert-circle-outline" size={32} color={MAGENTA}/><Text style={s.emptyText}>{nt(error)}</Text><Pressable onPress={() => { setLoading(true); void load(); }} style={s.retry}><Text style={s.retryText}>{nt("Try again")}</Text></Pressable></View> :
      <ScrollView contentContainerStyle={s.list}>
        {items.length === 0 ? <View style={s.center}><View style={s.emptyIcon}><MessageHeaderIcon name="bell" size={30} color={MAGENTA}/></View><Text style={s.emptyTitle}>{nt("Nothing new yet")}</Text><Text style={s.emptyText}>{nt("Updates from your Wantiss features will appear here.")}</Text></View> :
          items.map(n => {
            const kind=n.notification_type;
            const creator=isCreatorNotice(kind);
            const indicator=creator?MAGENTA:featureColor(n.feature_name,'notificationIndicator');
            const dot=creator?MAGENTA:featureColor(n.feature_name,'unreadNotificationDot');
            return <Pressable key={n.id} onPress={() => void markRead(n)} style={[s.card, !n.read && s.unreadCard]}>
            <View style={[s.featureIcon, { backgroundColor: indicator + '1B' }]}><MessageHeaderIcon name="bell" size={21} color={indicator}/></View>
            <View style={{ flex: 1 }}><View style={s.cardTitleRow}><Text style={s.cardTitle}>{creator?creatorNoticeLabel(kind,t,n.metadata?.count,locale):noticeDisplay(locale,kind,n.title || 'Wantiss update')}</Text>{!n.read && <UnreadDot style={s.unreadDot} color={dot} label={nt('Unread')}/>}</View>
              {!!n.body && <Text style={s.body}>{noticeDisplay(locale,kind,n.body,true)}</Text>}
              <Text style={s.meta}>{(n.feature_name || 'Wantiss').replace(/^./, c => c.toUpperCase())} · {new Date(n.created_at).toLocaleString(locale)}</Text>
              
            </View>
          </Pressable>;})}
      </ScrollView>}
    {openWork?<WorkActivityModal work={openWork} close={()=>setOpenWork(undefined)}/>:null}
  </View>;
}
const lightMessagingPalette={ink:INK,muted:MUTED,accent:MAGENTA,pink:PINK,surface:'#FFFFFF',background:'#FFFFFF',line:'#EDE5E9'};
const useMessageTheme=()=>useCommerceTheme(s,lightMessagingPalette);
const s = StyleSheet.create({
 root:{flex:1,backgroundColor:'#FFF'},header:{height:100,paddingHorizontal:18,paddingTop:0,paddingBottom:12,backgroundColor:PINK,flexDirection:'row',alignItems:'flex-end',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},
 back:{width:38,height:38,alignItems:'center',justifyContent:'center',marginRight:8},title:{fontSize:19,fontWeight:'600',color:MAGENTA},subtitle:{fontSize:12,color:MUTED,marginTop:3},markAllButton:{height:38,justifyContent:'center',alignItems:'center',paddingHorizontal:8},markAll:{color:MAGENTA,fontSize:12,fontWeight:'700'},
 list:{padding:14,paddingBottom:30},card:{flexDirection:'row',padding:14,borderRadius:14,backgroundColor:'#FFF',borderWidth:0.5,borderColor:'#F0E8ED',marginBottom:10,gap:12},unreadCard:{backgroundColor:'#FFFAFC',borderColor:'#EBC9DC'},
 featureIcon:{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center'},cardTitleRow:{flexDirection:'row',alignItems:'center',gap:8},cardTitle:{flex:1,fontSize:14,fontWeight:'500',color:INK},body:{fontSize:13,lineHeight:19,color:'#655B66',marginTop:5},meta:{fontSize:10,color:MUTED,marginTop:8},unreadDot:{width:7,height:7,borderRadius:4},openLabel:{fontSize:11,color:MAGENTA,fontWeight:'600',marginTop:7},
 center:{flex:1,alignItems:'center',justifyContent:'center',padding:28},emptyIcon:{width:62,height:62,borderRadius:22,backgroundColor:PINK,alignItems:'center',justifyContent:'center',marginBottom:14},emptyTitle:{fontSize:17,fontWeight:'700',color:INK},emptyText:{fontSize:13,color:MUTED,textAlign:'center',marginTop:8,lineHeight:19},retry:{marginTop:14,backgroundColor:MAGENTA,borderRadius:10,paddingHorizontal:18,paddingVertical:10},retryText:{color:'#FFF',fontWeight:'700'}
});
