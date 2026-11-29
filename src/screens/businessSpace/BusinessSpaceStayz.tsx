import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, Pressable, RefreshControl, ScrollView, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useStayzBusinessPages} from './BusinessSpaceStayzPagination';
import {StayzRoomEditor} from '../../shared/StayzRoomEditor';
import {supabase} from '../../lib/supabase';
import {Btn, Empty, ErrBox, Loading, Pg, Pill, Section, useApp, useQ, useS, useTheme} from './BusinessSpaceShared';

type Adjustment = {status:string;start?:string;end?:string;diff?:number;price?:number;units?:number;unit?:string};
type Reservation = {id:string;created_at:string; title:string; start:string; end:string; mode:string; guests:number; status:string; total:number; currency:string; special?:string; specialStatus?:string; checkedInAt?:string; refund?:{amount:number};change?:Adjustment;extension?:Adjustment};
type Notice = {id:string;created_at:string; title:string; body:string; bookingId?:string; threadId?:string; read:boolean};
type Property = {id:string;title:string;status:string;price:number};
type Thread = {id:string;title:string;last:string;unread:boolean};
async function call<T>(name:string, args:Record<string,unknown>):Promise<T> {
 const {data,error}=await supabase.rpc(name,args);
 if(error) throw new Error('Stayz could not load. Please try again.');
 return data as T;
}
export function StayzMerchantPage(){const app=useApp();return <StayzMerchantContent key={`${app.userId}:${app.biz.id}`}/>;}
function StayzMerchantContent() {
 const app=useApp(), s=useS(), theme=useTheme(),insets=useSafeAreaInsets();
 const [busy,setBusy]=useState(''),[focus,setFocus]=useState(''),[now,setNow]=useState(()=>Date.now());
 const mutation=useRef(false),active=useRef(true),scroll=useRef<ScrollView>(null),bookingPositions=useRef(new Map<string,number>()),pendingScroll=useRef<string|null>(null),focusedBooking=useRef<string|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 const bookings=useStayzBusinessPages<Reservation>('stayz_merchant_booking_page',app.biz.id);
 const notices=useStayzBusinessPages<Notice>('stayz_merchant_notice_page',app.biz.id);
 const unreadCount=useQ(()=>call<number>('stayz_merchant_unread_count',{p_business:app.biz.id}),[app.biz.id,app.tick]);
 const properties=useQ(()=>call<Property[]>('stayz_merchant_properties',{p_business:app.biz.id}),[app.biz.id,app.tick]);
 const threads=useQ(()=>call<Thread[]>('stayz_merchant_threads',{p_business:app.biz.id}),[app.biz.id,app.tick]);
 const readBooking=useCallback(async(id:string)=>{
  const next=await call<Reservation>('stayz_merchant_booking',{p_business:app.biz.id,p_id:id});
  if(!next||next.id!==id||typeof next.created_at!=='string')throw new Error('Booking unavailable');
  if(active.current)bookings.mergeRow(next);return next;
 },[app.biz.id,bookings.mergeRow]);
 const refreshBookings=useCallback(async()=>{await bookings.reload();const id=focusedBooking.current;if(id&&active.current){try{await readBooking(id)}catch{app.toast('The selected booking could not refresh. Open it again from Stayz.')}}},[bookings.reload,readBooking,app.toast]);
 const refreshNotices=useCallback(async()=>{await Promise.all([notices.reload(),unreadCount.reload()]);},[notices.reload,unreadCount.reload]);
 const refreshThreads=threads.reload;
 useEffect(()=>{const timer=setInterval(()=>{setNow(Date.now());void refreshBookings();void refreshNotices();void refreshThreads();},15000);return()=>clearInterval(timer)},[refreshBookings,refreshNotices,refreshThreads]);
 const refresh=async()=>{await Promise.all([refreshBookings(),refreshNotices(),properties.reload(),refreshThreads()]);};
 const act=async(id:string,action:string)=>{
   if(mutation.current||!active.current)return;mutation.current=true;setBusy(id);
   try {await call('stayz_merchant_action',{p_id:id,p_action:action});if(active.current){focusedBooking.current=id;await readBooking(id);await refreshNotices();app.toast('Booking updated')}}
   catch {if(active.current)app.toast('Could not confirm the booking update. Refresh before retrying.')}
   finally {mutation.current=false;if(active.current)setBusy('')}
 };
 const openNotice=async(n:Notice)=>{
   if(n.threadId)app.go('stayzChat',{id:n.threadId,title:n.title});
   else if(n.bookingId){
    try{
     const loaded=bookings.d?.some(row=>row.id===n.bookingId);await readBooking(n.bookingId);if(!active.current)return;
     focusedBooking.current=n.bookingId;setFocus(n.bookingId);const y=bookingPositions.current.get(n.bookingId);
     if(loaded&&y!==undefined){pendingScroll.current=null;scroll.current?.scrollTo({y:Math.max(0,y-12),animated:true});}
     else pendingScroll.current=n.bookingId;
    }catch{if(active.current)app.toast('This booking could not be opened. Refresh and try again.');return;}
   }
   const {error}=await supabase.from('stayz_notices').update({read:true}).eq('id',n.id);
   if(error)app.toast('Could not mark the notification read.');else if(active.current)void refreshNotices();
 };
 const decideRequest=async(id:string,kind:string,approve:boolean)=>{
   if(mutation.current||!active.current)return;mutation.current=true;setBusy(id);
   try{const result=await call<{ok:boolean;reason?:string}>('stayz_decide_adjustment',{p_id:id,p_kind:kind,p_approve:approve});if(active.current){if(!result.ok)app.toast('The guest needs to top up Wallet. They have been notified.');else{focusedBooking.current=id;await readBooking(id);await refreshNotices();app.toast('Request updated')}}}catch{if(active.current)app.toast('Could not update the request. Refresh and check availability.')}finally{mutation.current=false;if(active.current)setBusy('')}
 };
 return <Pg title="Stayz" onBack={app.back} scroll={false}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:insets.bottom+44}} refreshControl={<RefreshControl refreshing={bookings.l&&!!bookings.d} onRefresh={()=>void refresh()} tintColor={theme.blue}/>}>
   <Section title="Properties" right={String((properties.d??[]).length)} />
   {['owner','admin'].includes(app.biz.role)?<Btn label="Add a stay" onPress={()=>app.wizard('stayz')}/>:null}
   {properties.e?<ErrBox e={properties.e} retry={properties.reload}/>:properties.l&&!properties.d?<Loading n={2}/>:!(properties.d??[]).length?<Empty title="No Stayz properties"/>:(properties.d??[]).map(p=><View key={p.id} style={s.card}><Text style={s.title}>{p.title}</Text><Text style={s.mut}>{p.status} · USD {Number(p.price).toFixed(2)}</Text>{['owner','admin'].includes(app.biz.role)?<Btn small kind="soft" label="Edit property" onPress={()=>app.wizard('stayz',p.id)}/>:null}<StayzRoomEditor listingId={p.id} rpc={call} canEdit={['owner','admin'].includes(app.biz.role)} color={theme.ink} border={theme.blue} onSaved={()=>void properties.reload()}/></View>)}
   <Section title="Notifications" right={unreadCount.e?'—':String(unreadCount.d??0)} />
   {notices.e?<ErrBox e={notices.e} retry={refreshNotices}/>:notices.l&&!notices.d?<Loading n={2}/>:!(notices.d??[]).length?<Empty title="No Stayz notifications"/>:(notices.d??[]).map(n=><Pressable key={n.id} accessibilityRole="button" onPress={()=>void openNotice(n)} style={s.card}>
     <View style={s.row}><Text style={[s.rt,s.g]}>{n.title}</Text>{!n.read?<Pill tone="blue">New</Pill>:null}</View><Text style={s.mut}>{n.body}</Text>
   </Pressable>)}
   {notices.more?<Btn small kind="soft" label="Load more notifications" busy={notices.l} disabled={notices.l} onPress={()=>void notices.loadMore()}/>:null}
   <Section title="Messages"/>
   {threads.e?<ErrBox e={threads.e} retry={threads.reload}/>:threads.l&&!threads.d?<Loading n={2}/>:!(threads.d??[]).length?<Empty title="No property messages"/>:(threads.d??[]).map(thread=><Pressable key={thread.id} accessibilityRole="button" onPress={()=>app.go('stayzChat',{id:thread.id,title:thread.title})} style={s.card}><View style={s.row}><Text style={[s.title,s.g]}>{thread.title}</Text>{thread.unread?<Pill tone="blue">Unread</Pill>:null}</View><Text style={s.mut}>{thread.last}</Text></Pressable>)}
   <Section title="Bookings" right={String((bookings.d??[]).length)}/>
   {bookings.e?<ErrBox e={bookings.e} retry={refreshBookings}/>:bookings.l&&!bookings.d?<Loading n={3}/>:!(bookings.d??[]).length?<Empty title="No Stayz bookings"/>:(bookings.d??[]).map(b=><View key={b.id} onLayout={event=>{const y=event.nativeEvent.layout.y;bookingPositions.current.set(b.id,y);if(pendingScroll.current===b.id){pendingScroll.current=null;scroll.current?.scrollTo({y:Math.max(0,y-12),animated:true});}}} style={[s.card,focus===b.id?{borderColor:theme.blue,borderWidth:2}:null]}>
     <View style={s.row}><Text style={[s.title,s.g]}>{b.title}</Text><Pill tone={b.status==='cancelled'?'bad':b.status==='pending'?'warn':'good'}>{b.status}</Pill></View>
     <Text style={s.mut}>{new Date(b.start).toLocaleString()} → {new Date(b.end).toLocaleString()}</Text>
     <Text style={s.rt}>{b.guests} guests · {b.mode.replace('_',' ')} · {b.currency} {Number(b.total).toFixed(2)}</Text>
     {b.special?<View style={{gap:8,marginVertical:12}}><Text style={s.rt}>Special request</Text><Text style={s.title}>{b.special}</Text><Text style={s.mut}>Subject to availability. Not guaranteed.</Text><Pill tone="mute">{b.specialStatus??'pending'}</Pill>
       {['pending','confirmed'].includes(b.status)?<View style={[s.row,{gap:8}]}><Btn small label="Available" busy={busy===b.id} disabled={!!busy} onPress={()=>void act(b.id,'request_available')}/><Btn small kind="soft" label="Unavailable" busy={busy===b.id} disabled={!!busy} onPress={()=>void act(b.id,'request_unavailable')}/></View>:null}
     </View>:null}
     {b.refund?<Text style={s.mut}>Refunded USD {Number(b.refund.amount).toFixed(2)}</Text>:null}
     {(['change','extension'] as const).map(kind=>{const request=b[kind];return request?<View key={kind} style={{gap:8,marginTop:12}}><Text style={s.title}>{kind==='change'?'Date change':'Extension'} · {request.status}</Text>{request.start?<Text style={s.mut}>{new Date(request.start).toLocaleString()} → {new Date(request.end!).toLocaleString()}</Text>:<Text style={s.mut}>+{request.units} {request.unit}{request.end?` · until ${new Date(request.end).toLocaleString()}`:''}</Text>}<Text style={s.rt}>Wallet adjustment: USD {Number(request.diff??request.price??0).toFixed(2)}</Text>{request.status==='pending'&&b.status==='confirmed'?<View style={[s.row,{gap:8}]}><Btn small label="Approve request" disabled={!!busy} busy={busy===b.id} onPress={()=>Alert.alert('Approve request?','Apply the guest’s accepted quote and update this reservation.',[{text:'Cancel',style:'cancel'},{text:'Approve',onPress:()=>void decideRequest(b.id,kind,true)}])}/><Btn small kind="soft" label="Decline request" disabled={!!busy} onPress={()=>void decideRequest(b.id,kind,false)}/></View>:null}</View>:null})}
     <View style={[s.row,{gap:8,marginTop:10}]}>
       {b.status==='pending'?<><Btn small label="Accept" busy={busy===b.id} disabled={!!busy||now>=Date.parse(b.start)} onPress={()=>void act(b.id,'accept')}/><Btn small kind="danger" label="Decline and refund" disabled={!!busy} onPress={()=>Alert.alert('Decline booking?','The guest will receive a wallet refund.',[{text:'Keep booking',style:'cancel'},{text:'Decline',style:'destructive',onPress:()=>void act(b.id,'decline')}])}/></>:null}
       {b.status==='confirmed'&&!b.checkedInAt&&now>=Date.parse(b.start)&&now<Date.parse(b.end)?<Btn small label="Check in" busy={busy===b.id} disabled={!!busy} onPress={()=>void act(b.id,'check_in')}/>:null}
       {b.status==='confirmed'&&b.checkedInAt&&now>=Date.parse(b.end)?<Btn small label="Complete stay" busy={busy===b.id} disabled={!!busy} onPress={()=>void act(b.id,'complete')}/>:null}
     </View>
   </View>)}
   {bookings.more?<Btn small kind="soft" label="Load more bookings" busy={bookings.l} disabled={bookings.l} onPress={()=>void bookings.loadMore()}/>:null}
 </ScrollView></Pg>;
}

export function StayzMerchantShortcut(){const app=useApp();return <StayzMerchantShortcutContent key={`${app.userId}:${app.biz.id}`}/>;}
function StayzMerchantShortcutContent(){
 const app=useApp(),s=useS();const notices=useQ(()=>call<number>('stayz_merchant_unread_count',{p_business:app.biz.id}),[app.biz.id,app.tick]);const reload=notices.reload;
 useEffect(()=>{const timer=setInterval(()=>void reload(),15000);return()=>clearInterval(timer)},[reload]);
 const unread=Number(notices.d??0);
 return <Pressable accessibilityRole="button" accessibilityLabel={`Open Stayz${unread?`, ${unread} unread notifications`:''}`} onPress={()=>app.go('stayz')} style={s.card}><View style={s.row}><Text style={[s.title,s.g]}>Stayz</Text>{unread?<Pill tone="blue">{unread} new</Pill>:null}</View><Text style={s.mut}>Properties, bookings and messages</Text></Pressable>;
}
