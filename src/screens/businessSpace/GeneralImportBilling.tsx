import React,{useEffect,useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {Btn,ErrBox,Section,rpc,useApp,useQ,useS} from './BusinessSpaceShared';
import {generalMoney,generalOperationId} from '../../lib/generalCommerce';
import {clearGeneralPending,pendingGeneralKey,readGeneralPending,writeGeneralPending} from '../../lib/generalPending';
type PurchaseName='wantiss_import_buy_plan_wallet'|'wantiss_import_buy_topup_wallet'|'wantiss_import_renew_plan_wallet';
type PendingPurchase={name:PurchaseName;args:Record<string,unknown>;price:number;key:string};
type Plan={id:string;display_name:string;offer_price_minor:number;currency:string};
type Pack={id:string;display_name:string;price_minor:number;import_units:number;refresh_units:number;upload_units:number};
type Billing={wallet_purchases_enabled:boolean;card_purchases_enabled:boolean;packs:Pack[];subscription:{id:string;period_end:string;state:string;auto_renew:boolean;price_minor:number}|null};
export function GeneralImportBilling({plans,activeAllowance,reloadAccess}:{plans:Plan[];activeAllowance:boolean;reloadAccess:()=>Promise<void>}){
 const app=useApp(),s=useS(),b=app.biz.id,[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),op=useRef<PendingPurchase|null>(null),[retryReady,setRetryReady]=useState(false);
 const storageKey=pendingGeneralKey('import',app.userId,b);
 useEffect(()=>{let live=true;op.current=null;setRetryReady(false);readGeneralPending<PendingPurchase>(storageKey).then(saved=>{if(live){op.current=saved;setRetryReady(true);}}).catch(()=>{if(live)setError('Purchase retry storage unavailable. Payments are disabled.');});return()=>{live=false;};},[storageKey]);
 const catalogue=useQ(()=>rpc<Billing>('wantiss_import_billing_catalogue',{p_business:b}),[app.userId,b,app.tick]);
 const data=catalogue.d,sub=data?.subscription;
 const run=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await catalogue.reload();await reloadAccess();app.toast('Import billing updated');}catch{setError('Could not confirm. Refresh and retry the same purchase before making a new one.');}finally{lock.current=false;setBusy(false);}};
 const confirmPurchase=(pending:PendingPurchase)=>Alert.alert('Confirm Wantiss Wallet purchase',generalMoney(pending.price,'USD')+' · Unused additional allowance expires at the next monthly renewal. No automatic renewal unless you opt in.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>void run(async()=>{if(!retryReady)throw Error('RETRY_STORAGE_UNAVAILABLE');await writeGeneralPending(storageKey,pending);op.current=pending;
  try{await rpc(pending.name,{...pending.args,p_business:b,p_key:pending.key,p_expected_minor:pending.price});}
  catch(e){const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(/IMPORT_PRICE_CHANGED|IMPORT_OVERLAPPING_PERIOD|IMPORT_ACTIVE_MONTHLY_ALLOWANCE_REQUIRED|IMPORT_PLAN_NOT_AVAILABLE/.test(m)){await clearGeneralPending(storageKey);op.current=null;}throw e;}
  await clearGeneralPending(storageKey);op.current=null;
 })}]);
 const purchase=(name:PurchaseName,args:Record<string,unknown>,price:number)=>{if(op.current){setError('Resume the previous purchase first.');return;}confirmPurchase({name,args,price,key:generalOperationId()});};
 return <><Section title="Import billing"/><View style={[s.card,{gap:8}]}>{catalogue.e?<ErrBox e={catalogue.e} retry={catalogue.reload}/>:null}
 {op.current&&retryReady?<Btn label={'Resume previous purchase · '+generalMoney(op.current.price,'USD')} disabled={busy||app.biz.role!=='owner'} onPress={()=>{if(op.current)confirmPurchase(op.current);}}/>:null}
 {!data?.wallet_purchases_enabled?<Text style={s.mut}>Purchases are paused until Wantiss verifies billing. No charge will be made.</Text>:<>
 {!activeAllowance&&plans.map(p=><Btn key={p.id} label={p.display_name+' · '+generalMoney(p.offer_price_minor,p.currency)} disabled={busy||!retryReady||!!op.current||app.biz.role!=='owner'} onPress={()=>purchase('wantiss_import_buy_plan_wallet',{p_plan:p.id,p_auto_renew:false},p.offer_price_minor)}/>)}
 {activeAllowance?data.packs.map(p=><Btn key={p.id} label={p.display_name+' · '+generalMoney(p.price_minor,'USD')+' · '+p.import_units+' imports'} disabled={busy||!retryReady||!!op.current||app.biz.role!=='owner'} onPress={()=>purchase('wantiss_import_buy_topup_wallet',{p_pack:p.id},p.price_minor)}/>):null}
 {sub?<><Text style={s.mut}>Subscription · {sub.state} · renewal {new Date(sub.period_end).toLocaleDateString()}</Text>
 <Btn kind="soft" label={sub.auto_renew?'Turn off automatic renewal':'Enable automatic renewal'} disabled={busy||app.biz.role!=='owner'} onPress={()=>Alert.alert('Automatic renewal',sub.auto_renew?'Stop future automatic debits?':'Authorize automatic Wallet debit at each renewal, subject to available balance and your plan terms?',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>void run(()=>rpc('wantiss_import_wallet_renewal_preference',{p_business:b,p_subscription:sub.id,p_auto_renew:!sub.auto_renew}))}])}/>
 {!activeAllowance?<Btn kind="soft" label={'Renew · '+generalMoney(sub.price_minor,'USD')} disabled={busy||!retryReady||!!op.current||app.biz.role!=='owner'} onPress={()=>purchase('wantiss_import_renew_plan_wallet',{p_subscription:sub.id},sub.price_minor)}/>:null}</>:null}</>}
 {error?<Text accessibilityRole="alert" style={s.mut}>{error}</Text>:null}<Btn small kind="soft" label="Refresh billing" onPress={()=>{void catalogue.reload();void reloadAccess();}} disabled={busy}/></View></>;
}
