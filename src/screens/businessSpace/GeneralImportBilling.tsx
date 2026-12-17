import React,{useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {Btn,ErrBox,Section,rpc,useApp,useQ,useS} from './BusinessSpaceShared';
import {generalMoney,generalOperationId} from '../../lib/generalCommerce';
type Plan={id:string;display_name:string;offer_price_minor:number;currency:string};
type Pack={id:string;display_name:string;price_minor:number;import_units:number;refresh_units:number;upload_units:number};
type Billing={wallet_purchases_enabled:boolean;card_purchases_enabled:boolean;packs:Pack[];subscription:{id:string;period_end:string;state:string;auto_renew:boolean;price_minor:number}|null};
export function GeneralImportBilling({plans,activeAllowance,reloadAccess}:{plans:Plan[];activeAllowance:boolean;reloadAccess:()=>Promise<void>}){
 const app=useApp(),s=useS(),b=app.biz.id,[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),op=useRef<{payload:string;key:string}|null>(null);
 const catalogue=useQ(()=>rpc<Billing>('wantiss_import_billing_catalogue',{p_business:b}),[app.userId,b,app.tick]);
 const data=catalogue.d,sub=data?.subscription;
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();op.current=null;await catalogue.reload();await reloadAccess();app.toast('Import billing updated');}catch{setError('Could not confirm. Refresh and retry the same purchase before making a new one.');}finally{lock.current=false;setBusy(false);}};
 const purchase=(name:string,args:Record<string,unknown>,price:number)=>Alert.alert('Confirm Wantiss Wallet purchase',generalMoney(price,'USD')+' · Unused additional allowance expires at the next monthly renewal. No automatic renewal unless you opt in.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>{const payload=JSON.stringify([name,args]);if(op.current&&op.current.payload!==payload){setError('Retry the previous unconfirmed purchase first.');return;}op.current??={payload,key:generalOperationId()};void run(()=>rpc(name,{...args,p_business:b,p_key:op.current!.key,p_expected_minor:price}));}}]);
 return <><Section title="Import billing"/><View style={[s.card,{gap:8}]}>{catalogue.e?<ErrBox e={catalogue.e} retry={catalogue.reload}/>:null}
 {!data?.wallet_purchases_enabled?<Text style={s.mut}>Purchases are paused until Wantiss verifies billing. No charge will be made.</Text>:<>
 {!activeAllowance&&plans.map(p=><Btn key={p.id} label={p.display_name+' · '+generalMoney(p.offer_price_minor,p.currency)} disabled={busy||app.biz.role!=='owner'} onPress={()=>purchase('wantiss_import_buy_plan_wallet',{p_plan:p.id,p_auto_renew:false},p.offer_price_minor)}/>)}
 {activeAllowance?data.packs.map(p=><Btn key={p.id} label={p.display_name+' · '+generalMoney(p.price_minor,'USD')+' · '+p.import_units+' imports'} disabled={busy||app.biz.role!=='owner'} onPress={()=>purchase('wantiss_import_buy_topup_wallet',{p_pack:p.id},p.price_minor)}/>):null}
 {sub?<><Text style={s.mut}>Subscription · {sub.state} · renewal {new Date(sub.period_end).toLocaleDateString()}</Text>
 <Btn kind="soft" label={sub.auto_renew?'Turn off automatic renewal':'Enable automatic renewal'} disabled={busy||app.biz.role!=='owner'} onPress={()=>Alert.alert('Automatic renewal',sub.auto_renew?'Stop future automatic debits?':'Authorize automatic Wallet debit at each renewal, subject to available balance and your plan terms?',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>void run(()=>rpc('wantiss_import_wallet_renewal_preference',{p_business:b,p_subscription:sub.id,p_auto_renew:!sub.auto_renew}))}])}/>
 {!activeAllowance?<Btn kind="soft" label={'Renew · '+generalMoney(sub.price_minor,'USD')} disabled={busy} onPress={()=>purchase('wantiss_import_renew_plan_wallet',{p_subscription:sub.id},sub.price_minor)}/>:null}</>:null}</>}
 {error?<Text accessibilityRole="alert" style={s.mut}>{error}</Text>:null}<Btn small kind="soft" label="Refresh billing" onPress={()=>{void catalogue.reload();void reloadAccess();}} disabled={busy}/></View></>;
}
