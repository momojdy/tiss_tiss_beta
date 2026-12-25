import {GeneralMerchantVariantFilter,merchantVariantMatches} from './GeneralMerchantVariantFilter';
import type {VariantDraft} from '../../lib/generalVariantOptions';
import React,{useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {Btn,ErrBox,Field,Loading,Section,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';
import {GeneralOrderDetailsPanel} from '../../components/GeneralOrderDetailsPanel';
import {GeneralGroupBuyDraft} from './GeneralGroupBuyDraft';
import {generalMoney,generalOrderAction,listGeneralOrders,listGeneralPromotions,type GeneralOrder} from '../../lib/generalCommerce';
type Payout={method:string|null;wallet_enabled:boolean;digital_wallet_enabled:boolean;bank_transfer_enabled:boolean;bank_card_enabled:boolean};
const payoutOptions=[['wallet','Wantiss Wallet · instant after release'],['digital_wallet','Digital wallet · target 48 hours'],['bank_transfer','Bank transfer · target 10–15 business days'],['bank_card','Bank card · target 10–15 business days']];
export function GeneralCommerceWorkspace(){
 const app=useApp(),s=useS(),t=useTheme(),b=app.biz.id;
 const [open,setOpen]=useState(true),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const orders=useQ(()=>open?listGeneralOrders(b,page*30):Promise.resolve([]),[open,b,app.userId,page,app.tick]);
 const pref=useQ(()=>open?rpc<Payout>('wantiss_general_payout_preference',{p_business:b}):Promise.resolve(null),[open,b,app.userId,app.tick]);
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await orders.reload();await pref.reload();}catch{setError('Could not confirm. Refresh before trying again.');}finally{lock.current=false;setBusy(false);}};
 return <><Section title="Orders and payouts"/><View style={[s.card,{gap:8}]}><Btn kind="soft" label={open?'Close orders and payouts':'Manage General orders and payouts'} onPress={()=>setOpen(v=>!v)}/>
 {open?<>{pref.e?<ErrBox e={pref.e} retry={pref.reload}/>:null}
 <Text style={s.rt}>Payout preference</Text>
 <Text style={s.mut}>Release begins after buyer-confirmed or admin-verified delivery and the return window. External payment destinations remain unavailable until integrated and verified.</Text>
 {payoutOptions.map(([method,label])=><Btn key={method} small kind={pref.d?.method===method?'primary':'soft'} label={label+(pref.d?.method===method?' ✓':'')} disabled={busy||app.biz.role!=='owner'} onPress={()=>Alert.alert('Set payout preference',method==='wallet'?'Choose your Wantiss Wallet. Settlement must also be enabled by Wantiss.':'Save your preference only. No external transfer will occur until this method is supported and verified.',[{text:'Cancel',style:'cancel'},{text:'Save',onPress:()=>void run(()=>rpc('wantiss_general_set_payout_preference',{p_business:b,p_method:method}))}])}/>)}
 {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
 <Btn small kind="soft" label="Refresh orders" onPress={()=>void orders.reload()} disabled={busy}/>
 {orders.e?<ErrBox e={orders.e} retry={orders.reload}/>:orders.l&&!orders.d?<Loading/>:!(orders.d??[]).length?<Text style={s.mut}>No General orders.</Text>:orders.d?.map(o=><MerchantOrder key={o.id} order={o} busy={busy} run={run}/>)}
 <View style={s.row}>{page>0?<Btn small kind="soft" label="Previous" onPress={()=>setPage(v=>v-1)}/>:null}{orders.d?.length===30?<Btn small kind="soft" label="Next" onPress={()=>setPage(v=>v+1)}/>:null}</View></>:null}</View></>;
}
function MerchantOrder({order:o,busy,run}:{order:GeneralOrder;busy:boolean;run:(fn:()=>Promise<unknown>)=>Promise<void>}){
 const s=useS(),t=useTheme(),[reason,setReason]=useState(''),[ref,setRef]=useState('');
 const action=(a:string,r?:string,f?:string)=>void run(()=>generalOrderAction(o.id,a,r??null,f??null));
 return <View style={[s.card,{gap:5}]}><Text style={s.rt}>{o.state.replaceAll('_',' ')} · {o.payment_state.replaceAll('_',' ')}</Text><Text style={s.mut}>{o.id}</Text>
 {o.items.map(i=><Text key={i.sku_id} style={s.sub}>{i.quantity} × {i.title} · {i.sku_name}</Text>)}
 <Text style={s.rt}>{generalMoney(o.total_minor,o.currency)} · Merchant proceeds {generalMoney(o.merchant_net_minor??0,o.currency)}</Text>
 <Text style={s.mut}>{o.fulfillment_method.replaceAll('_',' ')} · {Object.values(o.address??{}).filter(v=>typeof v==='string'&&v).join(', ')}</Text>
 {o.acceptance_deadline?<Text style={s.mut}>Accept by {new Date(o.acceptance_deadline).toLocaleString()}</Text>:null}
 {o.settle_after?<Text style={s.mut}>Eligible for release {new Date(o.settle_after).toLocaleString()}{o.settled_at?' · Settled':''}</Text>:null}
 {o.return_reason?<Text style={s.mut}>Return request: {o.return_reason}</Text>:null}<GeneralOrderDetailsPanel order={o} merchant colors={{ink:t.ink,muted:t.mute,accent:t.blue,surface:t.chip,line:t.line}}/>
 {o.state==='awaiting_acceptance'&&o.payment_state==='paid'?<><Btn label="Accept order" disabled={busy} onPress={()=>action('accept')}/><Field label="Rejection reason" value={reason} onChangeText={setReason}/><Btn kind="danger" label="Reject and refund" disabled={busy||reason.trim().length<3} onPress={()=>action('reject',reason.trim())}/></>:null}
 {o.state==='accepted'&&o.payment_state==='paid'?<><Field label="Tracking or handoff reference" value={ref} onChangeText={setRef}/><Btn label="Mark dispatched / ready for pickup" disabled={busy||ref.trim().length<2} onPress={()=>action('ship',undefined,ref.trim())}/></>:null}
 {o.state==='shipped'?<Text style={s.mut}>Waiting for buyer receipt confirmation or Wantiss evidence review.</Text>:null}</View>;
}
export function GeneralProductControls({productId,currency,skus}:{productId:string;currency:string;skus:{id:string;name:string;stock:number;active:boolean}[]}){
 const s=useS(),[open,setOpen]=useState(false),[discountType,setDiscountType]=useState<'percent'|'fixed'>('percent'),[value,setValue]=useState(''),[end,setEnd]=useState(''),[stock,setStock]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [variantFilter,setVariantFilter]=useState<VariantDraft>({});
 const activeSkus=skus.filter(k=>k.active);
 const lock=useRef(false),promos=useQ(()=>open?listGeneralPromotions(productId):Promise.resolve([]),[open,productId]);
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await promos.reload();}catch{setError('Could not confirm. Check your inputs and refresh.');}finally{lock.current=false;setBusy(false);}};
 const publish=()=>{const pct=Number(value),days=Number(end);if(!Number.isFinite(pct)||pct<=0||(discountType==='percent'&&pct>100)||Math.round(pct*100)>100000000000||!Number.isInteger(days)||days<1||days>365){setError('Enter a valid amount or percentage and days (1–365).');return;}const start=new Date();void run(()=>rpc('wantiss_general_set_promotion',{p_product_id:productId,p_funding:'merchant',p_type:discountType,p_value:Math.round(pct*100),p_starts_at:start.toISOString(),p_ends_at:new Date(start.getTime()+days*86400000).toISOString(),p_reason:null}));};
 return <><GeneralGroupBuyDraft productId={productId}/><View style={[s.card,{gap:8}]}><Btn kind="soft" label={open?'Close stock and discount controls':'Stock and merchant discounts'} onPress={()=>setOpen(v=>!v)}/>{open?<><Text style={s.mut}>Merchant-funded discounts reduce your proceeds. Only one offer applies per variant.</Text>
 <View style={s.row}><Btn small kind={discountType==='percent'?'primary':'soft'} label="Percentage" onPress={()=>{setDiscountType('percent');setValue('');}}/><Btn small kind={discountType==='fixed'?'primary':'soft'} label="Fixed amount" onPress={()=>{setDiscountType('fixed');setValue('');}}/></View><Field label={discountType==='percent'?'Discount percentage':'Discount amount ('+currency+')'} value={value} onChangeText={setValue} keyboardType="decimal-pad"/>
 <Field label="Days active" value={end} onChangeText={setEnd} keyboardType="number-pad"/>
 <Btn label="Create merchant discount" disabled={busy} onPress={publish}/>
 {promos.e?<ErrBox e={promos.e} retry={promos.reload}/>:promos.d?.map(p=><View key={p.id} style={s.row}><Text style={[s.mut,{flex:1}]}>{p.discount_type==='percent'?p.discount_value/100+'%':generalMoney(p.discount_value,currency)} · {new Date(p.ends_at).toLocaleDateString()}</Text>{p.enabled?<Btn small kind="soft" label="Disable" disabled={busy} onPress={()=>void run(()=>rpc('wantiss_general_disable_promotion',{p_id:p.id,p_reason:null}))}/>:null}</View>)}
 <GeneralMerchantVariantFilter rows={activeSkus} value={variantFilter} onChange={setVariantFilter}/>
 {merchantVariantMatches(activeSkus,variantFilter).map(k=><View key={k.id}><Field label={k.name+' · current stock '+k.stock} value={stock[k.id]??''} onChangeText={(v:string)=>setStock(x=>({...x,[k.id]:v}))} keyboardType="number-pad"/><Btn small kind="soft" label="Update stock" disabled={busy||!/^\d+$/.test(stock[k.id]??'')} onPress={()=>void run(()=>rpc('wantiss_general_update_inventory',{p_product:productId,p_sku:k.id,p_inventory:Number(stock[k.id])}))}/></View>)}
 {error?<Text accessibilityRole="alert" style={s.mut}>{error}</Text>:null}</>:null}</View></>;
}
