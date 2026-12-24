import {supabase} from './supabase';
import {withShopRequestDeadline} from './generalShopChat';

export type GeneralGroupOffer={
 campaign_id:string; sku_id:string; group_price_minor:number; retail_price_minor:number;
 minimum_buyers:number; group_duration_minutes:number; campaign_ends_at:string;
 session_id:string|null; deadline:string|null; members:number; joined:boolean;
};
export type GeneralGroupMarket={
 market_id:string;name:string;eligible:boolean;active_campaign_id:string|null;
 group_price_minor:number|null;minimum_buyers:number|null;campaign_ends_at:string|null;
};
export async function readGroupBuyOffers(marketId:string,productId:string,signal?:AbortSignal){
 return withShopRequestDeadline(async requestSignal=>{
  const {data,error}=await supabase.rpc('wantiss_general_group_browse',{p_market_id:marketId,p_product_id:productId}).abortSignal(requestSignal);
  if(error)throw error;
  if(!Array.isArray(data))throw Error('GENERAL_GROUP_INVALID_RESPONSE');
  return (data as GeneralGroupOffer[]).filter(row=>typeof row.campaign_id==='string'&&typeof row.sku_id==='string'&&Number.isSafeInteger(row.group_price_minor)&&row.group_price_minor>0&&Number.isSafeInteger(row.retail_price_minor)&&row.retail_price_minor>row.group_price_minor&&Number.isSafeInteger(row.minimum_buyers)&&row.minimum_buyers>=2&&Number.isSafeInteger(row.members)&&row.members>=0&&row.members<row.minimum_buyers&&Date.parse(row.campaign_ends_at)>Date.now()&&(!row.session_id||(typeof row.session_id==='string'&&typeof row.deadline==='string'&&Date.parse(row.deadline)>Date.now())));
 },signal,12000);
}
export function groupDeadline(row:GeneralGroupOffer){return Math.min(Date.parse(row.campaign_ends_at),row.deadline?Date.parse(row.deadline):Infinity);}
export function groupCountdown(deadline:number,now:number){
 const seconds=Math.max(0,Math.floor((deadline-now)/1000));
 const pad=(v:number)=>String(v).padStart(2,'0');
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':');
}
