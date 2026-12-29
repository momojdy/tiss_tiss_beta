import {useEffect,useRef,useState} from 'react';
import {Alert,AppState} from 'react-native';
import * as Notifications from 'expo-notifications';
import {supabase} from '../lib/supabase';
import {label} from '../features/Goodies/content';
import {GOODIES_PUSH_RELEASED,KONSOLISS_PUSH_RELEASED,isGoodiesPushSupported,registerGoodiesPushDevice} from './goodiesPush';
import {GoodiesPushDestination,GoodiesPushReference,goodiesPushDestination,parseGoodiesPushReference,KonsolissPushDestination,KonsolissPushReference,konsolissPushDestination,parseKonsolissPushReference} from './goodiesPushRouting';

export function useGoodiesPush(authenticated:boolean,active:boolean,onOpen:(destination:GoodiesPushDestination|KonsolissPushDestination)=>void,warehouseActive=false){
 const [pending,setPending]=useState<GoodiesPushReference|KonsolissPushReference|null>(null),[attempt,setAttempt]=useState(0);
 const consumed=useRef(''),registering=useRef(false),open=useRef(onOpen);
 useEffect(()=>{open.current=onOpen;},[onOpen]);
 useEffect(()=>{
  if((!GOODIES_PUSH_RELEASED&&!KONSOLISS_PUSH_RELEASED)||!isGoodiesPushSupported())return;
  const accept=(response:Notifications.NotificationResponse|null)=>{
   const data=response?.notification.request.content.data;
   const reference=(KONSOLISS_PUSH_RELEASED?parseKonsolissPushReference(data):null)??(GOODIES_PUSH_RELEASED?parseGoodiesPushReference(data):null);
   if(reference&&reference.notification_id!==consumed.current)setPending(reference);
  };
  let liveResponse=false;
  if(KONSOLISS_PUSH_RELEASED)Notifications.setNotificationHandler({handleNotification:async notification=>{
   const show=!!parseKonsolissPushReference(notification.request.content.data);
   return {shouldShowBanner:show,shouldShowList:show,shouldPlaySound:show,shouldSetBadge:false};
  }});
  const listener=Notifications.addNotificationResponseReceivedListener(response=>{liveResponse=true;accept(response);});
  void Notifications.getLastNotificationResponseAsync().then(response=>{if(!liveResponse)accept(response);}).catch(()=>undefined);
  const foreground=AppState.addEventListener('change',state=>{if(state==='active')setAttempt(n=>n+1);});
  return()=>{listener.remove();foreground.remove();};
 },[]);
 useEffect(()=>{
  if(!authenticated||(!active&&!(KONSOLISS_PUSH_RELEASED&&warehouseActive)))return;
  let current=true;
  const register=()=>{if(registering.current)return;registering.current=true;void (async()=>{
   if(KONSOLISS_PUSH_RELEASED&&warehouseActive){const result=await registerGoodiesPushDevice(()=>current,'Konsoliss');if(result==='registered'||!current)return;}
   if(active&&GOODIES_PUSH_RELEASED)await registerGoodiesPushDevice(()=>current);
  })().finally(()=>{registering.current=false;});};
  register();
  const listener=AppState.addEventListener('change',state=>{if(state==='active')register();});
  const rotated=(GOODIES_PUSH_RELEASED||KONSOLISS_PUSH_RELEASED)&&isGoodiesPushSupported()?Notifications.addPushTokenListener(register):null;
  return()=>{current=false;listener.remove();rotated?.remove();};
 },[authenticated,active,warehouseActive]);
 useEffect(()=>{
  if(!authenticated||!pending)return;
  let current=true;
  void(async()=>{
   try{
    const auth=await supabase.auth.getUser();
    if(auth.error)throw auth.error;
    if(!auth.data.user||!current)return;
    if(auth.data.user.id!==pending.user_id){if(current){setPending(null);if(pending.feature==='Konsoliss')await Notifications.clearLastNotificationResponseAsync().catch(()=>undefined);}return;}
    const row=await supabase.from('notifications').select('id,user_id,feature_name,notification_type,destination,metadata').eq('id',pending.notification_id).eq('user_id',auth.data.user.id).maybeSingle();
    if(row.error)throw row.error;
    const latest=await supabase.auth.getSession();
    if(!current||latest.error||latest.data.session?.user.id!==pending.user_id)return;
    const destination=row.data?(pending.feature==='Konsoliss'?konsolissPushDestination(row.data,pending.user_id):goodiesPushDestination(row.data,pending.user_id)):null;
    if(!destination)throw Error('Notification unavailable');
    if(destination.mode==='konsoliss'){
     if(destination.pieceId){
     // The existing warehouse RPC independently checks the package belongs to the signed-in buyer.
     const piece=await supabase.rpc('konsoliss_warehouse_package',{p_piece:destination.pieceId,p_admin:false});
     if(piece.error||!piece.data)throw Error('Package unavailable');
     if(!current)return;
     const read=await supabase.from('notifications').update({read:true,updated_at:new Date().toISOString()}).eq('id',pending.notification_id).eq('user_id',pending.user_id).eq('notification_type','konsoliss_warehouse_status');
     if(read.error)throw read.error;
     }
     const session=await supabase.auth.getSession();
     if(!current||session.error||session.data.session?.user.id!==pending.user_id)return;
    }
    open.current(destination);
    consumed.current=pending.notification_id;setPending(null);
    await Notifications.clearLastNotificationResponseAsync().catch(()=>undefined);
   }catch{
    if(current)Alert.alert(pending.feature==='Konsoliss'?'Konsoliss':'Goodies',label('lbl.notification.openFailed','This update could not be opened. Please try again from your notifications.'));
   }
  })();
  return()=>{current=false;};
 },[authenticated,pending,attempt]);
}
