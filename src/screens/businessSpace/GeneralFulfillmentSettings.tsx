import React,{useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {GeneralShopServiceSettings} from './GeneralShopServiceSettings';
import {Btn,ErrBox,Field,Section,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';
type Market={id:string;name:string;country_code:string};
type Area={market_id:string;currency:string;department:string;city:string;fee_minor:number;enabled:boolean};
type Settings={areas:Area[];pickup:{market_id:string;enabled:boolean}[];wantiss_collection_enabled:false};
const currencies=['USD','HTG','DOP','PHP','CAD'];
export function GeneralFulfillmentSettings(){
 const app=useApp(),s=useS(),t=useTheme(),b=app.biz.id;
 const [open,setOpen]=useState(true),[market,setMarket]=useState(''),[currency,setCurrency]=useState(''),[department,setDepartment]=useState(''),[city,setCity]=useState(''),[fee,setFee]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const markets=useQ(()=>open?rpc<Market[]>('wantiss_general_markets',{}):Promise.resolve([]),[app.userId,open]);
 const settings=useQ(()=>open?rpc<Settings>('wantiss_general_fulfillment_settings',{p_business_id:b}):Promise.resolve(null),[b,app.userId,open]);
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await settings.reload();app.toast('Fulfillment settings saved');}catch{setError('Could not save. Verify the area, currency and registered store address. Pickup must be in the selected market.');}finally{setBusy(false);lock.current=false;}};
 const save=(area:Area)=>run(()=>rpc('wantiss_general_set_delivery_area',{p_business_id:b,p_market_id:area.market_id,p_currency:area.currency,p_department:area.department,p_city:area.city,p_fee_minor:area.fee_minor,p_enabled:area.enabled}));
 const add=()=>{if(!market||!currency||!department.trim()||!city.trim()||!/^\d{1,9}(\.\d{1,2})?$/.test(fee.trim())){setError('Choose a market and currency, enter department or province, city and delivery fee.');return;}const [w,f='']=fee.trim().split('.');void save({market_id:market,currency,department,city,fee_minor:Number(w)*100+Number(f.padEnd(2,'0')),enabled:true});};
 const choose=(key:string,label:string,selected:boolean,onPress:()=>void)=><Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:selected}} disabled={busy} onPress={onPress} style={{backgroundColor:selected?t.soft:t.chip,borderRadius:8,padding:8}}><Text style={{color:selected?t.blue:t.ink}}>{label}</Text></Pressable>;
 return <><Section title="Fulfillment"/><View style={[s.card,{gap:9}]}><Btn kind="soft" label={open?'Close fulfillment settings':'Delivery areas and pickup'} onPress={()=>setOpen(v=>!v)}/>
 {open?<><Text style={s.mut}>Set the exact areas where you deliver and the fee for each area. Buyers can combine merchants in one checkout, but each merchant fulfills their own order.</Text>
 {settings.e?<ErrBox e={settings.e} retry={settings.reload}/>:null}{markets.e?<ErrBox e={markets.e} retry={markets.reload}/>:null}
 <Text style={s.label}>Market</Text><View style={[s.row,{flexWrap:'wrap'}]}>{(markets.d??[]).map(m=>choose(m.id,m.name,market===m.id,()=>setMarket(m.id)))}</View>
 <Text style={s.label}>Currency</Text><View style={[s.row,{flexWrap:'wrap'}]}>{currencies.map(c=>choose(c,c,currency===c,()=>setCurrency(c)))}</View>
 <Field label="Department / province / state" value={department} onChangeText={setDepartment} editable={!busy} maxLength={100}/>
 <Field label="City / municipality" value={city} onChangeText={setCity} editable={!busy} maxLength={100}/>
 <Field label="Delivery fee (0 for free delivery)" value={fee} onChangeText={setFee} editable={!busy} keyboardType="decimal-pad"/>
 <Btn label="Save delivery area" disabled={busy} onPress={add}/>
 {(settings.d?.areas??[]).map(a=><View key={[a.market_id,a.currency,a.department,a.city].join(':')} style={s.row}><View style={s.g}><Text style={s.rt}>{a.city}, {a.department}</Text><Text style={s.mut}>{markets.d?.find(m=>m.id===a.market_id)?.name??'Market'} · {a.currency} {(a.fee_minor/100).toFixed(2)} · {a.enabled?'Enabled':'Disabled'}</Text></View><Btn small kind="soft" label="Edit fee" disabled={busy} onPress={()=>{setMarket(a.market_id);setCurrency(a.currency);setDepartment(a.department);setCity(a.city);setFee((a.fee_minor/100).toFixed(2));}}/><Btn small kind="soft" label={a.enabled?'Disable':'Enable'} disabled={busy} onPress={()=>save({...a,enabled:!a.enabled})}/></View>)}
 {market?<GeneralShopServiceSettings key={app.userId+':'+b+':'+market} marketId={market}/>:null}
 {market?<Btn kind="soft" disabled={busy} label={settings.d?.pickup.some(p=>p.market_id===market&&p.enabled)?'Disable store pickup':'Enable store pickup'} onPress={()=>run(()=>rpc('wantiss_general_set_store_pickup',{p_business_id:b,p_market_id:market,p_enabled:!settings.d?.pickup.some(p=>p.market_id===market&&p.enabled)}))}/>:null}
 <Text style={s.mut}>Store pickup uses your registered business address. Wantiss collection points are not available yet.</Text>
 {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
 </>:null}</View></>;
}
