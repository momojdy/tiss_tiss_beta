import React,{useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {Btn,ErrBox,Field,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';

type Hours=Record<string,{open:string;close:string}>;
type Service={time_zone:string;hours:Hours;closed_until:string|null;fast_delivery_minutes:number|null;status:string};
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const timePattern=/^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export function GeneralShopServiceSettings({marketId}:{marketId:string}){
 const app=useApp(),s=useS();
 const settings=useQ(()=>rpc<Service|null>('wantiss_general_shop_service_settings',{p_business_id:app.biz.id,p_market_id:marketId}),[app.userId,app.biz.id,marketId]);
 if(settings.l&&!settings.d)return <ActivityIndicator/>;
 if(settings.e)return <ErrBox e={settings.e} retry={settings.reload}/>;
 return <View style={[s.card,{gap:10}]}><ServiceEditor key={app.biz.id+':'+marketId} marketId={marketId} initial={settings.d}/></View>;
}
function ServiceEditor({marketId,initial}:{marketId:string;initial:Service|null}){
 const app=useApp(),s=useS(),t=useTheme();
 const [zone,setZone]=useState(initial?.time_zone??''),[hours,setHours]=useState<Hours>(initial?.hours??{}),[fast,setFast]=useState(initial?.fast_delivery_minutes?.toString()??'');
 const [closedUntil,setClosedUntil]=useState(initial?.closed_until??null),[pause,setPause]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const change=(day:string,key:'open'|'close',value:string)=>setHours(old=>({...old,[day]:{...old[day],[key]:value}}));
 const toggle=(day:string)=>setHours(old=>{const next={...old};if(next[day])delete next[day];else next[day]={open:'',close:''};return next;});
 const save=async(until:string|null)=>{
  if(lock.current)return;
  if(!zone.trim()||Object.values(hours).some(row=>!timePattern.test(row.open)||!timePattern.test(row.close)||row.open===row.close)||fast.trim()&&(!/^\d+$/.test(fast)||Number(fast)<15||Number(fast)>120)){setError('Enter a valid time zone, opening and closing times, and a fast delivery target of 15–120 minutes if offered.');return;}
  lock.current=true;setBusy(true);setError('');
  try{
   await rpc('wantiss_general_set_shop_service',{p_business_id:app.biz.id,p_market_id:marketId,p_time_zone:zone.trim(),p_hours:hours,p_closed_until:until,p_fast_delivery_minutes:fast.trim()?Number(fast):null});
   setClosedUntil(until&&Date.parse(until)>Date.now()?until:null);setPause('');app.toast('Shop availability saved');
  }catch{setError('Could not save. Check the time zone, hours and configured delivery areas.');}
  finally{setBusy(false);lock.current=false;}
 };
 return <>
  <Text style={s.rt}>Opening hours and fast delivery</Text>
  <Field label="Time zone (IANA, e.g. Asia/Manila)" value={zone} onChangeText={setZone} editable={!busy} maxLength={100} autoCapitalize="none"/>
  {days.map((label,i)=>{const day=String(i),row=hours[day];return <View key={day} style={{gap:5}}>
   <Pressable disabled={busy} onPress={()=>toggle(day)} accessibilityRole="checkbox" accessibilityState={{checked:!!row}} style={s.row}><Text style={s.rt}>{label}</Text><Text style={{color:t.blue}}>{row?'Open':'Closed'}</Text></Pressable>
   {row?<View style={{flexDirection:'row',gap:8}}><View style={s.g}><Field label="Opens (HH:MM)" value={row.open} onChangeText={(v:string)=>change(day,'open',v)} editable={!busy} maxLength={5}/></View><View style={s.g}><Field label="Closes (HH:MM)" value={row.close} onChangeText={(v:string)=>change(day,'close',v)} editable={!busy} maxLength={5}/></View></View>:null}
  </View>;})}
  <Field label="Fast delivery target in minutes (optional)" value={fast} onChangeText={setFast} editable={!busy} keyboardType="number-pad" maxLength={3}/>
  <Text style={s.mut}>Fast delivery is shown only for enabled areas with at least three distinct paid buyers in the past 30 days and all recorded deliveries meeting your target. Opening hours use your selected time zone.</Text>
  <Btn label="Save service settings" disabled={busy} onPress={()=>void save(closedUntil)}/>
  {closedUntil&&Date.parse(closedUntil)>Date.now()?<><Text style={s.mut}>Temporarily closed until {new Date(closedUntil).toLocaleString()} (device time)</Text><Btn kind="soft" label="Reopen shop" disabled={busy} onPress={()=>void save(null)}/></>:<><Field label="Temporarily close for hours (1–720)" value={pause} onChangeText={setPause} editable={!busy} keyboardType="number-pad" maxLength={3}/><Btn kind="soft" label="Temporarily close shop" disabled={busy} onPress={()=>{if(!/^\d+$/.test(pause)||Number(pause)<1||Number(pause)>720){setError('Enter 1 to 720 hours.');return;}void save(new Date(Date.now()+Number(pause)*3600000).toISOString());}}/></>}
  {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
 </>;
}
