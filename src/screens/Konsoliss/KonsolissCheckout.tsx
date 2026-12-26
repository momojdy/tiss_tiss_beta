import React,{useState} from 'react';
import {View,Text,Pressable} from 'react-native';
import Svg,{Path} from 'react-native-svg';

export type CheckoutSnapshot={mode:'preview';route:string;country:string;region:string;delivery:string;rate_version:number;physical_cbm:number;weight_kg:number|null;included_kg:number;chargeable_cbm:number;base_cents:number;weight_cents:number;total_cents:number;currency:'USD';wallet:{exists:boolean;balance_cents:number|null;active:boolean};checkout_ready:false;terms_ready:false;capacity_reserved:false;payment_taken:false;booking_created:false};
export function parseCheckoutSnapshot(v:unknown,route:string,version:number,total:number):CheckoutSnapshot|null{
 if(!v||typeof v!=='object')return null;
 const d=v as CheckoutSnapshot;
 const cents=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
 const positive=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>0;
 if(d.mode!=='preview'||d.route!==route||d.rate_version!==version||d.total_cents!==total||d.currency!=='USD'||!cents(d.base_cents)||!cents(d.weight_cents)||!cents(d.total_cents)||d.base_cents+d.weight_cents!==d.total_cents||d.total_cents<=0||!positive(d.physical_cbm)||d.physical_cbm>68||!positive(d.included_kg)||!positive(d.chargeable_cbm)||d.chargeable_cbm<d.physical_cbm||!(d.weight_kg===null||positive(d.weight_kg))||typeof d.country!=='string'||typeof d.region!=='string'||!['pickup','door'].includes(d.delivery)||!d.wallet||typeof d.wallet.exists!=='boolean'||typeof d.wallet.active!=='boolean'||!(d.wallet.balance_cents===null||cents(d.wallet.balance_cents))||d.checkout_ready!==false||d.terms_ready!==false||d.capacity_reserved!==false||d.payment_taken!==false||d.booking_created!==false)return null;
 return d;
}
export type SavedCheckoutCard={id:string;brand:string;last4:string;expiry_month:number|null;expiry_year:number|null;is_default:boolean};
export function parseCheckoutCards(raw:unknown):SavedCheckoutCard[]|null{
 if(!Array.isArray(raw))return null;
 const cards:SavedCheckoutCard[]=[];const seen=new Set<string>();
 for(const value of raw){
  if(!value||typeof value!=='object')return null;
  if(value.type!=='card')continue;
  if(typeof value.id!=='string'||!value.id||seen.has(value.id)||typeof value.last4!=='string'||!/^\d{4}$/.test(value.last4)||typeof value.is_default!=='boolean')return null;
  seen.add(value.id);cards.push({id:value.id,brand:typeof value.brand==='string'&&value.brand?value.brand:'Card',last4:value.last4,expiry_month:Number.isInteger(value.expiry_month)&&value.expiry_month>=1&&value.expiry_month<=12?value.expiry_month:null,expiry_year:Number.isInteger(value.expiry_year)&&value.expiry_year>=2000?value.expiry_year:null,is_default:value.is_default});
 }
 return cards;
}
export type CheckoutChoice={method:'wallet'|'card';cardId:string|null};
type Palette={bg:string;tx:string;mu:string;ac:string;inp:string;bd:string};
type Props={snapshot:CheckoutSnapshot;t:Palette;tx:(key:string,fallback:string)=>string;destination:string;goods:string;onBack:()=>void;onFinish:()=>void;onRefresh:()=>void;busy:boolean;notice:string;cards?:SavedCheckoutCard[]|null;choice?:CheckoutChoice;onChoice?:(v:CheckoutChoice)=>void;onOpenWallet?:()=>void;onAddCard?:()=>void};
const cash=(n:number)=>'$'+(n/100).toFixed(2);
export default function KonsolissCheckout({snapshot:d,t,tx,destination,goods,onBack,onFinish,onRefresh,busy,notice,cards=null,choice,onChoice,onOpenWallet,onAddCard}:Props){
 const [stage,setStage]=useState(0);
 const [localChoice,setLocalChoice]=useState<CheckoutChoice>({method:'wallet',cardId:null});
 const selected=choice??localChoice,choose=onChoice??setLocalChoice;
 const selectedCard=cards?.find(c=>c.id===selected.cardId);
 const insufficient=d.wallet.exists&&d.wallet.active&&d.wallet.balance_cents!==null&&d.wallet.balance_cents<d.total_cents;
 const red='#A90E02',cream='#FFFBD4',dark=t.bg!=='#FFFBD4',paper=dark?'#241a18':'#FFF9DF',line=dark?'rgba(255,251,212,.18)':'rgba(169,14,2,.16)';
 const label=(key:string,fallback:string)=>tx('checkout.'+key,fallback);
 const txt=(v:string,size=12,color=t.tx,medium=false)=><Text style={{fontSize:size,color,fontWeight:medium?'500':'400',lineHeight:size*1.5}}>{v}</Text>;
 const card=(children:React.ReactNode)=><View style={{backgroundColor:paper,borderColor:line,borderWidth:.5,borderRadius:8,padding:12,marginBottom:12,gap:8}}>{children}</View>;
 const row=(a:string,b:string)=><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}}><View style={{flex:1}}>{txt(a,12,t.mu)}</View>{txt(b,12)}</View>;
 const action=(v:string,onPress:()=>void,secondary=false,disabled=false)=><Pressable accessibilityRole="button" disabled={busy||disabled} onPress={onPress} style={{borderRadius:8,borderWidth:secondary?.5:0,borderColor:line,backgroundColor:secondary?paper:busy||disabled?'#B5A891':red,padding:13,alignItems:'center',marginBottom:8}}>{txt(v,13,secondary?t.tx:cream,true)}</Pressable>;
 const icon=(name:'wallet'|'check'|'card')=><Svg width={18} height={18} viewBox="0 0 24 24" fill="none"><Path d={name==='wallet'?'M4 6h15a2 2 0 0 1 2 2v12H4a2 2 0 0 1-2-2V6l15-3v3 M21 11h-6a2 2 0 0 0 0 4h6 M15 13h.1':name==='card'?'M3 5h18v14H3z M3 10h18 M6 15h4':'M5 12l4 4L19 6'} stroke={red} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
 const radio=(on:boolean)=><View style={{width:20,height:20,borderRadius:10,borderWidth:1.3,borderColor:on?red:t.bd,alignItems:'center',justifyContent:'center'}}>{on?<View style={{width:10,height:10,borderRadius:5,backgroundColor:red}}/>:null}</View>;
 const method=(name:'wallet'|'card',title:string,subtitle:string)=><Pressable accessibilityRole="radio" accessibilityState={{checked:selected.method===name}} disabled={busy} onPress={()=>choose({method:name,cardId:name==='card'?(selectedCard?.id??cards?.find(c=>c.is_default)?.id??cards?.[0]?.id??null):selected.cardId})} style={{flexDirection:'row',alignItems:'center',gap:12,padding:14,minHeight:68,borderRadius:12,borderWidth:1,borderColor:selected.method===name?red:line,backgroundColor:selected.method===name?(dark?'#321C18':'#F9EBD1'):paper,marginBottom:8}}>{radio(selected.method===name)}{icon(name)}<View style={{flex:1}}>{txt(title,14,t.tx,true)}{txt(subtitle,12,t.mu)}</View></Pressable>;
 const link=(v:string,onPress?:()=>void)=>onPress?<Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{paddingVertical:8,alignSelf:'flex-start'}}>{txt(v,13,red,true)}</Pressable>:null;
 const summary=()=>card(<>{txt(label('summary','Price summary'),13,t.tx,true)}{row(label('freight','Space freight'),cash(d.base_cents))}{row(label('weightCharge','Additional weight charge'),cash(d.weight_cents))}<View style={{height:.5,backgroundColor:line}}/><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{txt(label('total','Estimated total'),13,t.tx,true)}{txt(cash(d.total_cents)+' USD',20,red,true)}</View></>);
 const shipment=()=>card(<>{txt(label('shipment','Shipment details'),13,t.tx,true)}{row(label('route','Route'),destination)}{row(label('service','Service'),label('shared','LCL · Shared space'))}{row(label('delivery','Delivery'),d.delivery==='pickup'?label('pickup','Warehouse pickup'):label('door','Door delivery'))}{row(label('space','Purchased space on confirmation'),d.physical_cbm+' CBM')}{row(label('weight','Estimated gross weight'),d.weight_kg===null?label('unknown','Not known yet'):d.weight_kg+' kg')}{row(label('included','Included billing weight'),d.included_kg+' kg')}{row(label('goods','Goods'),goods)}</>);
 return <View style={{gap:4}}>
 <View style={{flexDirection:'row',gap:6,marginBottom:10}}>{[label('paymentStep','Payment'),label('reviewStep','Review'),label('finishStep','Confirmation')].map((v,i)=><View key={i} style={{flex:1,alignItems:'center',gap:5}}><View style={{height:3,borderRadius:2,alignSelf:'stretch',backgroundColor:i<=stage?red:line}}/>{txt(v,11,i===stage?t.tx:t.mu,i===stage)}</View>)}</View>
 {txt(label('preview','Checkout preview · No payment or space reservation'),11,t.mu)}
 {stage===0?<>{txt(label('method','Payment method'),15,t.tx,true)}
 {method('wallet',label('wallet','Wantiss Wallet'),d.wallet.exists&&d.wallet.balance_cents!==null?label('balance','Balance')+' '+cash(d.wallet.balance_cents):label('walletUnavailable','Wallet unavailable'))}
 {method('card',label('card','Credit / debit card'),cards===null?label('cardsLoadError','Saved cards could not load'):selectedCard?selectedCard.brand+' •••• '+selectedCard.last4:cards.length?label('chooseCard','Choose a saved card'):label('addCard','Add a card'))}
 {selected.method==='wallet'?<>{insufficient?<View style={{marginVertical:6,gap:4}}>{txt(label('insufficient','Insufficient wallet balance'),14,red,true)}{txt(label('balance','Balance')+': '+cash(d.wallet.balance_cents!)+' · '+label('addAtLeast','Add at least')+' '+cash(d.total_cents-d.wallet.balance_cents!)+' '+label('toContinue','to continue.'),12,t.mu)}{link(label('openWallet','Open Wallet'),onOpenWallet)}</View>:<>{!d.wallet.exists||!d.wallet.active||d.wallet.balance_cents===null?txt(label('walletUnavailable','Wallet unavailable'),12,red):null}{link(label('openWallet','Open Wallet'),onOpenWallet)}</>}</>:<>{cards===null?link(label('retryCards','Retry saved cards'),onRefresh):cards.length?card(<>{txt(label('chooseCard','Choose a saved card'),13,t.tx,true)}{cards.map(c=><Pressable key={c.id} accessibilityRole="radio" accessibilityState={{checked:selected.cardId===c.id}} disabled={busy} onPress={()=>choose({method:'card',cardId:c.id})} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10}}>{radio(selected.cardId===c.id)}{icon('card')}<View style={{flex:1}}>{txt(c.brand+' •••• '+c.last4,13,t.tx,true)}{c.expiry_month&&c.expiry_year?txt(label('expires','Expires')+' '+String(c.expiry_month).padStart(2,'0')+'/'+String(c.expiry_year).slice(-2),11,t.mu):null}</View>{c.is_default?txt(label('defaultCard','Default'),10,t.mu):null}</Pressable>)}</>):txt(label('noSavedCards','No saved cards yet'),12,t.mu)}{link('+ '+label('addCard','Add a card'),onAddCard)}</>}
 {summary()}{action(label('continue','Continue'),()=>setStage(1),false,selected.method==='card'&&!selectedCard)}</>:null}
 {stage===1?<>{shipment()}{card(<>{txt(label('method','Payment method'),13,t.tx,true)}{row(label('selected','Selected'),selected.method==='wallet'?label('wallet','Wantiss Wallet'):selectedCard?selectedCard.brand+' •••• '+selectedCard.last4:label('cardUnavailable','No card selected'))}{txt(label('termsPending','Binding booking terms and available capacity must be verified before payment can be enabled.'),11,t.mu)}</>)}{summary()}{selected.method==='wallet'&&insufficient?link(label('openWallet','Open Wallet'),onOpenWallet):null}{action(label('pay','Pay')+' · '+cash(d.total_cents),()=>{},false,true)}{action(label('seeConfirmation','Preview confirmation'),()=>setStage(2),true)}</>:null}
 {stage===2?<>{card(<><View style={{alignItems:'center',gap:8,paddingVertical:10}}>{icon('check')}{txt(label('confirmationPreview','Booking confirmation preview'),18,t.tx,true)}{txt(label('notBooked','No booking has been created. No payment was taken and no space was reserved.'),12,t.mu)}</View>{row(label('space','Purchased space on confirmation'),d.physical_cbm+' CBM')}{row(label('paid','Amount paid'),'$0.00')}{row(label('status','Status'),label('notConfirmed','Not confirmed'))}</>)}{summary()}{action(label('finish','Back to Book Space'),onFinish)}</>:null}
 {notice?txt(notice,11,red):null}
 {stage<2?action(label('refresh','Refresh price and wallet'),onRefresh,true):null}
 {action(label('back','Back'),()=>stage>0?setStage(stage-1):onBack(),true)}
 </View>;
}
