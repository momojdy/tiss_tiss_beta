import React,{useEffect,useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {groupBuyCopy,type GroupBuyCopyKey} from '../../lib/generalGroupBuyCopy';
import {generalMoney} from '../../lib/generalCommerce';
import type {GeneralGroupMarket} from '../../lib/generalGroupBuy';
import {Btn,Loading,rpc,useApp,useS} from './BusinessSpaceShared';

type Props={productId:string;skuId:string;currency:string;draftSaved:boolean;draftEndsAt:string|null;draftDuration:number|null;minimumBuyers:number|null;availableUnits:number;draftPrice:number|null;retailPrice:number};
export function GeneralGroupCampaignMarkets(props:Props){
 const {productId,skuId,currency,draftSaved,draftEndsAt,draftDuration,minimumBuyers,availableUnits,draftPrice,retailPrice}=props;
 const app=useApp(),s=useS(),{locale}=useWantissLanguage(),t=(key:GroupBuyCopyKey)=>groupBuyCopy(locale,key);
 const [rows,setRows]=useState<GeneralGroupMarket[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<GroupBuyCopyKey>();
 const scope=app.userId+':'+app.biz.id+':'+productId+':'+skuId;
 const currentScope=useRef(scope);currentScope.current=scope;
 const alive=useRef(true),locked=useRef(false),seq=useRef(0);
 const read=()=>rpc<GeneralGroupMarket[]>('wantiss_general_group_campaign_markets',{p_product_id:productId,p_sku_id:skuId});
 const reload=async()=>{
  const ticket=++seq.current;setError(undefined);
  try{const data=await read();if(alive.current&&ticket===seq.current)setRows(data);}
  catch{if(alive.current&&ticket===seq.current)setError('Could not load campaigns.');}
 };
 useEffect(()=>{alive.current=true;setRows(null);if(currency==='USD')void reload();return()=>{alive.current=false;seq.current++;};},[app.biz.id,app.userId,productId,skuId,currency]);
 const canPublish=draftSaved&&draftEndsAt&&draftDuration&&minimumBuyers&&draftPrice&&draftPrice<retailPrice&&availableUnits>=minimumBuyers&&Date.parse(draftEndsAt)>Date.now()+draftDuration*60000;
 const change=async(row:GeneralGroupMarket)=>{
  if(locked.current||(!row.active_campaign_id&&(!canPublish||!row.eligible)))return;
  const requestScope=scope;
  locked.current=true;setBusy(true);setError(undefined);
  try{
   const ended=row.active_campaign_id;
   const result=ended?await rpc<boolean>('wantiss_general_end_group_campaign',{p_campaign_id:ended})
    :await rpc<string>('wantiss_general_publish_group_campaign',{p_product_id:productId,p_sku_id:skuId,p_market_id:row.market_id});
   const next=await read(),confirmed=next.find(v=>v.market_id===row.market_id);
   if(ended?(result!==true||confirmed?.active_campaign_id===ended):(typeof result!=='string'||confirmed?.active_campaign_id!==result))throw Error('GENERAL_GROUP_RECEIPT_UNCONFIRMED');
   if(alive.current&&currentScope.current===requestScope){setRows(next);app.toast(t(ended?'Campaign ended':'Campaign published'));}
  }catch{if(alive.current&&currentScope.current===requestScope)setError('Could not confirm campaign change. Refresh and try again.');}
  finally{locked.current=false;if(alive.current)setBusy(false);}
 };
 return <View style={{gap:8}}>
  <Text style={s.rt}>{t('Group campaigns')}</Text>
  <Text style={s.mut}>{t('Checkout disabled')} · {t('No checkout or wallet charge will be made.')}</Text>
  {currency!=='USD'?<Text style={s.mut}>{t('Group Buy campaigns require USD prices.')}</Text>:<>
   {!draftSaved?<Text style={s.mut}>{t('Save your draft before publishing.')}</Text>:null}
   {!rows&&!error?<Loading/>:null}
   {rows?.length===0?<Text style={s.mut}>{t('No eligible published markets.')}</Text>:null}
   {rows?.map(row=><View key={row.market_id} style={[s.row,{gap:8,alignItems:'center'}]}><View style={s.g}>
    <Text style={s.rt}>{row.name}</Text>
    {row.active_campaign_id&&row.group_price_minor!==null?<Text style={s.mut}>{t('Live')} · {generalMoney(row.group_price_minor,'USD')} · {t('Buyers required')}: {row.minimum_buyers}</Text>:null}
    </View>
    <Btn small kind="soft" disabled={busy||(!row.active_campaign_id&&(!canPublish||!row.eligible))} label={t(row.active_campaign_id?'End campaign':'Publish campaign')}
    onPress={()=>row.active_campaign_id?Alert.alert(t('End this campaign?'),t('New buyers will no longer see this campaign.'),[{text:t('Cancel'),style:'cancel'},{text:t('End campaign'),style:'destructive',onPress:()=>void change(row)}]):void change(row)}/>
   </View>)}
   {error?<><Text accessibilityRole="alert" style={s.mut}>{t(error)}</Text><Btn small kind="soft" label={t('Retry')} disabled={busy} onPress={()=>void reload()}/></>:null}
  </>}
 </View>;
}
