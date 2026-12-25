import {useEffect,useState} from 'react';
import {readGeneralQuantityPreview,type GeneralQuantityPreview} from './generalCommerce';
import type {PreviewSelection} from '../screens/Main/home/discovery/previewTypes';

/** Fast local estimates use the downloaded schedule; a matching live quote
 * must arrive before submitting a wholesale/MOQ selection. Stale requests
 * cannot confirm a newer quantity or SKU. Never creates a cart or order. */
export function useGeneralQuantityPreview(marketId:string|undefined,productId:string,rows:readonly PreviewSelection[],enabled:boolean){
 const items=rows.map(row=>({sku_id:row.options.sku,quantity:row.quantity})).sort((a,b)=>a.sku_id.localeCompare(b.sku_id));
 const ready=!!marketId&&enabled&&items.length>0&&items.every(item=>item.sku_id&&Number.isInteger(item.quantity)&&item.quantity>0&&item.quantity<=10000);
 const key=ready?JSON.stringify([marketId,productId,items]):'';
 const [result,setResult]=useState<{key:string;quote?:GeneralQuantityPreview;error?:true}>();
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!key||!marketId)return;
  const controller=new AbortController();
  let active=true;
  const timer=setTimeout(()=>{
   const [,id,lines]=JSON.parse(key) as [string,string,typeof items];
   readGeneralQuantityPreview(marketId,id,lines,controller.signal).then(quote=>{
    if(active)setResult({key,quote});
   }).catch(()=>{if(active)setResult({key,error:true});});
  },160);
  return ()=>{active=false;clearTimeout(timer);controller.abort();};
 },[marketId,key,retry]);
 const current=result?.key===key?result:undefined;
 return {quote:current?.quote,pending:!!key&&!current,error:!!current?.error,required:ready,retry:()=>{setResult(undefined);setRetry(n=>n+1);}};
}
