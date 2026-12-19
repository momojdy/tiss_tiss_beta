import React,{useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Btn,ErrBox,Field,Row,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';
type Voucher={id:string;code:string;currency:string;discount_type:'fixed'|'percent';discount_value:number;state:'draft'|'active'|'archived';ends_at:string};
const money=(s:string)=>/^\d{1,9}(\.\d{1,2})?$/.test(s.trim())?Math.round(Number(s)*100):NaN;
export function GeneralVoucherDrafts(){
 const app=useApp(),s=useS(),t=useTheme(),business=app.biz.id;
 const [open,setOpen]=useState(false),[market,setMarket]=useState(''),[currency,setCurrency]=useState('USD'),[type,setType]=useState<'percent'|'fixed'>('percent');
 const [code,setCode]=useState(''),[value,setValue]=useState(''),[minimum,setMinimum]=useState('0'),[cap,setCap]=useState(''),[limit,setLimit]=useState(''),[perBuyer,setPerBuyer]=useState('1'),[days,setDays]=useState(''),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const markets=useQ(()=>open?rpc<{id:string;name:string}[]>('wantiss_general_markets',{}):Promise.resolve([]),[open,app.userId]);
 const drafts=useQ(()=>open?rpc<Voucher[]>('wantiss_general_voucher_drafts',{p_business_id:business,p_offset:page*30}):Promise.resolve([]),[open,business,app.userId,page]);
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await drafts.reload();}catch{setError('Could not save. Check the campaign conditions and selected market.');}finally{lock.current=false;setBusy(false);}};
 const create=()=>{
  const amount=money(value),min=money(minimum),max=type==='percent'?money(cap):null,n=Number(limit),per=Number(perBuyer),duration=Number(days);
  if(!market||!(/^[A-Z0-9_-]{3,32}$/i.test(code.trim()))||!Number.isFinite(amount)||amount<=0||(type==='percent'&&(amount>10000||!max||!Number.isFinite(max)))||!Number.isFinite(min)||!Number.isInteger(n)||n<1||n>1000000||!Number.isInteger(per)||per<1||per>n||!Number.isInteger(duration)||duration<1||duration>365){setError('Choose a market, code, valid discount, redemption limits and duration. Percentage vouchers need a maximum discount.');return;}
  const start=new Date();
  void run(async()=>{await rpc('wantiss_general_create_voucher_draft',{p_business_id:business,p_market_id:market,p_currency:currency,p_code:code,p_discount_type:type,p_discount_value:amount,p_minimum_subtotal_minor:min,p_maximum_discount_minor:max,p_redemption_limit:n,p_per_buyer_limit:per,p_starts_at:start.toISOString(),p_ends_at:new Date(start.getTime()+duration*86400000).toISOString(),p_reason:null});setCode('');setValue('');});
 };
 const select=(id:string,label:string,active:boolean,fn:()=>void)=><Pressable key={id} accessibilityRole="radio" accessibilityState={{checked:active}} onPress={fn} style={{padding:9,borderRadius:7,backgroundColor:active?t.soft:t.chip}}><Text style={{color:active?t.blue:t.ink}}>{label}</Text></Pressable>;
 return <View style={{paddingVertical:5,gap:6}}><Row title="Vouchers" sub="Manage discount campaigns" onPress={()=>setOpen(v=>!v)}/>
 {open?<><Text style={s.mut}>Create and activate merchant-funded vouchers. Buyers can redeem active vouchers only when General checkout and voucher redemption are enabled.</Text>{markets.e?<ErrBox e={markets.e} retry={markets.reload}/>:null}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(markets.d??[]).map(m=>select(m.id,m.name,market===m.id,()=>setMarket(m.id)))}</View>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{['USD','HTG','DOP','PHP','CAD'].map(c=>select(c,c,currency===c,()=>setCurrency(c)))}</View>
 <View style={{flexDirection:'row',gap:6}}>{(['percent','fixed'] as const).map(k=>select(k,k==='percent'?'Percentage':'Fixed amount',type===k,()=>{setType(k);setValue('');}))}</View>
 <Field label="Voucher code" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={32}/>
 <Field label={type==='percent'?'Percentage':currency+' amount'} value={value} onChangeText={setValue} keyboardType="decimal-pad"/>
 <Field label="Minimum product subtotal" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad"/>
 {type==='percent'?<Field label="Maximum discount" value={cap} onChangeText={setCap} keyboardType="decimal-pad"/>:null}
 <Field label="Total redemptions" value={limit} onChangeText={setLimit} keyboardType="number-pad"/><Field label="Redemptions per buyer" value={perBuyer} onChangeText={setPerBuyer} keyboardType="number-pad"/><Field label="Days active" value={days} onChangeText={setDays} keyboardType="number-pad"/>
 <Btn label="Save voucher draft" disabled={busy} onPress={create}/>
 {(drafts.d??[]).map(d=><View key={d.id} style={s.row}><View style={s.g}><Text style={s.rt}>{d.code}</Text><Text style={s.mut}>{d.discount_type==='percent'?d.discount_value/100+'%':d.currency+' '+(d.discount_value/100).toFixed(2)} · {d.state}</Text></View>{d.state==='draft'&&Date.parse(d.ends_at)>Date.now()?<Btn small label="Activate" disabled={busy} onPress={()=>void run(()=>rpc('wantiss_general_activate_voucher',{p_id:d.id,p_reason:null}))}/>:null}{d.state!=='archived'?<Btn small kind="text" label="Archive" disabled={busy} onPress={()=>void run(()=>rpc('wantiss_general_archive_voucher_draft',{p_id:d.id,p_reason:null}))}/>:null}</View>)}
 {drafts.e?<ErrBox e={drafts.e} retry={drafts.reload}/>:null}
 <View style={s.row}>{page>0?<Btn small kind="text" label="Previous" onPress={()=>setPage(v=>v-1)}/>:null}{drafts.d?.length===30?<Btn small kind="text" label="Next" onPress={()=>setPage(v=>v+1)}/>:null}</View>
 {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}</>:null}</View>;
}
