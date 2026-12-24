import React,{useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {Btn,ErrBox,Field,Loading,rpc,useQ,useS} from './BusinessSpaceShared';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {groupBuyCopy,type GroupBuyCopyKey} from '../../lib/generalGroupBuyCopy';
import {GeneralGroupCampaignMarkets} from './GeneralGroupCampaignMarkets';
import {generalMoney} from '../../lib/generalCommerce';
import {ShoppingGroupBuyDraftPreview} from '../Main/home/discovery/PreviewWalletGroupBuy';

type Variant={
 sku_id:string;sku_name:string;retail_price_minor:number;currency:string;available_units:number;
 group_price_minor:number|null;minimum_buyers:number|null;group_duration_minutes:number|null;
 campaign_ends_at:string|null;planned_units:number|null;updated_at:string|null;
};
const pad=(n:number)=>String(n).padStart(2,'0');

function deadline(date:string,time:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time))return null;
 const d=new Date(date+'T'+time+':00');
 return Number.isFinite(d.getTime())&&date===localDate(d)&&time===localTime(d)?d:null;
}
const localDate=(d:Date)=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const localTime=(d:Date)=>[pad(d.getHours()),pad(d.getMinutes())].join(':');
const whole=(value:string)=>/^\d+$/.test(value)?Number(value):NaN;

export function GeneralGroupBuyDraft({productId}:{productId:string}){
 const s=useS(),{locale}=useWantissLanguage(),t=(key:GroupBuyCopyKey)=>groupBuyCopy(locale,key);
 const [open,setOpen]=useState(false);
 const [skuId,setSkuId]=useState<string>();
 const setup=useQ(()=>open?rpc<Variant[]>('wantiss_general_group_buy_drafts',{p_product_id:productId}):Promise.resolve([]),[open,productId]);
 const variants=setup.d??[];
 const variant=variants.find(item=>item.sku_id===skuId)??variants[0];
 return <View style={[s.card,{gap:8}]}>
  <Btn kind="soft" label={t(open?'Close Group Buy setup':'Group Buy setup')} onPress={()=>setOpen(value=>!value)}/>
  {open?<>
   <Text style={s.mut}>{t('Save a private draft for this product.')} {t('Campaigns can be published while checkout is disabled.')}</Text>
   {setup.e?<ErrBox e={setup.e} retry={setup.reload}/>:setup.l&&!setup.d?<Loading/>:null}
   {variants.length>1?<View style={[s.row,{flexWrap:'wrap',gap:6}]}>{variants.map(item=><Btn key={item.sku_id}
    small kind={item.sku_id===variant?.sku_id?'primary':'soft'} label={item.sku_name}
    onPress={()=>setSkuId(item.sku_id)}/>)}</View>:null}
   {variant?<React.Fragment key={productId+':'+variant.sku_id+':'+(variant.updated_at??'new')}><GroupBuyEditor productId={productId} variant={variant} reload={setup.reload}/><GeneralGroupCampaignMarkets productId={productId} skuId={variant.sku_id} currency={variant.currency} draftSaved={!!variant.updated_at} draftEndsAt={variant.campaign_ends_at} draftDuration={variant.group_duration_minutes} minimumBuyers={variant.minimum_buyers} availableUnits={variant.available_units} draftPrice={variant.group_price_minor} retailPrice={variant.retail_price_minor}/></React.Fragment>:null}
  </>:null}
 </View>;
}

function GroupBuyEditor({productId,variant,reload}:{productId:string;variant:Variant;reload:()=>Promise<unknown>}){
 const s=useS(),{locale}=useWantissLanguage(),t=(key:GroupBuyCopyKey)=>groupBuyCopy(locale,key),[busy,setBusy]=useState(false),[error,setError]=useState<GroupBuyCopyKey>();
 const lock=useRef(false);
 const existing=variant.campaign_ends_at?new Date(variant.campaign_ends_at):null;
 const [price,setPrice]=useState(variant.group_price_minor==null?'':(variant.group_price_minor/100).toFixed(2));
 const [buyers,setBuyers]=useState(String(variant.minimum_buyers??2));
 const [minutes,setMinutes]=useState(variant.group_duration_minutes==null?'':String(variant.group_duration_minutes));
 const [units,setUnits]=useState(variant.planned_units==null?'':String(variant.planned_units));
 const [date,setDate]=useState(existing?localDate(existing):''),[time,setTime]=useState(existing?localTime(existing):'');
 const [saved,setSaved]=useState(!!variant.updated_at);
 const fixedMinutes=whole(minutes);
 const fixedBuyers=whole(buyers);
 const minor=/^\d{1,10}(\.\d{1,2})?$/.test(price.trim())?Math.round(Number(price)*100):NaN;
 const validPrice=Number.isInteger(minor)&&minor>0&&minor<variant.retail_price_minor;
 const validBuyers=Number.isInteger(fixedBuyers)&&fixedBuyers>=2&&fixedBuyers<=10000;
 const validMinutes=Number.isInteger(fixedMinutes)&&fixedMinutes>=1&&fixedMinutes<=10080;
 const money=(amount:number)=>generalMoney(amount,variant.currency);
 const save=async()=>{
  if(lock.current)return;
  const targetUnits=whole(units),ends=deadline(date,time);
  if(!validPrice){setError('Enter a group price below the regular price.');return;}
  if(!validBuyers){setError('Enter between 2 and 10,000 buyers.');return;}
  if(!validMinutes){setError('Enter a timer between 1 minute and 7 days.');return;}
  if(!Number.isInteger(targetUnits)||targetUnits<fixedBuyers||targetUnits>1000000){setError('Planned units must cover the buyer threshold.');return;}
  if(!ends||ends.getTime()<=Date.now()+fixedMinutes*60000){setError('Choose a cutoff far enough away for a full group timer.');return;}
  lock.current=true;setBusy(true);setError(undefined);
  try{
   await rpc('wantiss_general_save_group_buy_draft',{p_product_id:productId,p_sku_id:variant.sku_id,p_group_price_minor:minor,
    p_minimum_buyers:fixedBuyers,p_group_duration_minutes:fixedMinutes,p_campaign_ends_at:ends.toISOString(),
    p_planned_units:targetUnits,p_expected_updated_at:variant.updated_at});
   setSaved(true);await reload();
  }catch(e){setError(e&&typeof e==='object'&&'message' in e&&String(e.message).includes('GENERAL_GROUP_BUY_DRAFT_CHANGED')
   ?'This draft changed. Reopen Group Buy setup to load the latest version.':'Could not save the Group Buy draft.');}
  finally{lock.current=false;setBusy(false);}
 };
 return <>
  <Text style={s.rt}>{variant.sku_name} · {t('Regular price')} {money(variant.retail_price_minor)}</Text>
  <Field label={t('Group price')+' ('+variant.currency+')'} value={price} onChangeText={setPrice} keyboardType="decimal-pad"/>
  <Field label={t('Minimum buyers to unlock the price')} value={buyers} onChangeText={setBuyers} keyboardType="number-pad"/>
  <Field label={t('Timer per group (minutes)')} value={minutes} onChangeText={setMinutes} keyboardType="number-pad"/>
  <Field label={t('Campaign end date (YYYY-MM-DD)')} value={date} onChangeText={setDate}/>
  <Field label={t('Campaign end time (HH:mm, your device time)')} value={time} onChangeText={setTime}/>
  <Field label={t('Planned units for this campaign')} value={units} onChangeText={setUnits} keyboardType="number-pad"/>
  <Text style={s.mut}>{t('Units available')}: {variant.available_units}</Text>
  {validPrice||validMinutes?<ShoppingGroupBuyDraftPreview groupPrice={validPrice?money(minor):undefined}
   regularPrice={money(variant.retail_price_minor)} saving={validPrice?money(variant.retail_price_minor-minor):undefined}
   requiredBuyers={validBuyers?fixedBuyers:0} seconds={validMinutes?fixedMinutes*60:0}/>:null}
  {error?<Text accessibilityRole="alert" style={s.mut}>{t(error)}</Text>:null}
  {saved?<Text style={s.mut}>{t('Private draft saved')}</Text>:null}
  <Btn label={t('Save Group Buy draft')} onPress={()=>void save()} disabled={busy}/>
 </>;
}
