import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {generalMoney,readGeneralFulfillmentPreview,type GeneralFulfillmentPreview as Options,type GeneralCartItem} from '../../../lib/generalCommerce';
import {CartText,CartAction} from './discovery/PreviewCartControls';

export function useGeneralFulfillmentPreview(marketId:string,productId:string,addressId:string|null,load=readGeneralFulfillmentPreview){
 const key=JSON.stringify([marketId,productId,addressId]),[result,setResult]=useState<{key:string;options:Options|null}>(),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  load(marketId,productId,addressId).then(options=>{if(active)setResult({key,options});}).catch(()=>{if(active)setResult({key,options:null});});
  return()=>{active=false;};
 },[key,marketId,productId,addressId,attempt,load]);
 return {options:result?.key===key?result.options:undefined,retry:()=>{setResult(undefined);setAttempt(value=>value+1);}};
}
export function fulfillmentCopy(options:Options|null|undefined){
 if(options===undefined)return 'Checking delivery and pickup…';
 if(options===null)return 'Could not check fulfillment. Try again.';
 const delivery=options.delivery_state==='available'&&options.fee_minor!==null?'Delivery: '+generalMoney(options.fee_minor,options.currency):
 options.delivery_state==='choose_address'?'Choose an address to check delivery':
 options.delivery_state==='invalid_address'?'Choose a complete address in this shopping market':'Delivery unavailable for this address or market';
 return delivery+(options.pickup?' · Store pickup available':'');
}
function MerchantOption({marketId,row,addressId}:{marketId:string;row:GeneralCartItem;addressId:string|null}){
 const {options,retry}=useGeneralFulfillmentPreview(marketId,row.product_id,addressId);
 return <View style={{gap:6,paddingVertical:12}}>
   <CartText>{row.merchant_name} · {row.currency}</CartText><CartText>{fulfillmentCopy(options)}</CartText>
   {options?.pickup?<CartText>Pickup: {options.pickup.address}, {options.pickup.city}, {options.pickup.country}</CartText>:null}
   {options===null?<CartAction label="Retry" onPress={retry}/>:null}
 </View>;
}
export function GeneralCartFulfillment({marketId,rows,addressId,onAddress}:{marketId:string;rows:GeneralCartItem[];addressId:string|null;onAddress:()=>void}){
 const unique=[...new Map(rows.map(row=>[row.business_id+':'+row.currency,row])).values()];
 return <><CartAction label={addressId?'Change delivery address':'Choose delivery address'} accent onPress={onAddress}/>
 <CartText>Merchant rates for the selected address. Pickup is shown only at an eligible registered store. This is not a checkout quote or shipment booking.</CartText>
 {unique.length?unique.map(row=><MerchantOption key={row.business_id+':'+row.currency} marketId={marketId} row={row} addressId={addressId}/>):<CartText>Select available items to check fulfillment.</CartText>}</>;
}
