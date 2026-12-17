// Backend-authoritative General catalogue/quote client. No preview records, supplier costs,
// payment intent, local price overrides or direct table writes.
import {supabase} from './supabase';
export type GeneralCurrency='USD'|'HTG'|'DOP'|'PHP'|'CAD';
export type GeneralSku={id:string;name:string;price_minor:number;available:boolean};
export type GeneralProduct={id:string;business_id:string;merchant_name:string;title:string;description:string;category:string;currency:GeneralCurrency;price_minor:number;compare_at_minor:number|null;published_at:string;skus:GeneralSku[]};
export type GeneralCartGroup={business_id:string;items:{sku_id:string;quantity:number}[];fulfillment_method:'delivery'|'store_pickup';address_id?:string};
export type GeneralCartQuote={market_id:string;currency:GeneralCurrency;subtotal_minor:number;shipping_minor:number;tax_minor:number;total_minor:number;merchants:{business_id:string;total_minor:number;fulfillment_method:'delivery'|'store_pickup'}[];payment_methods:('wallet'|'card')[]};
async function call<T>(name:string,args:Record<string,unknown>):Promise<T>{const{data,error}=await supabase.rpc(name,args);if(error)throw error;return data as T;}
export const browseGeneralProducts=(marketId:string,offset=0,limit=30)=>call<GeneralProduct[]>('wantiss_general_browse',{p_market_id:marketId,p_offset:offset,p_limit:limit});
export const quoteGeneralCart=(marketId:string,selectedGroups:GeneralCartGroup[])=>call<GeneralCartQuote>('wantiss_general_cart_quote',{p_market_id:marketId,p_groups:selectedGroups});
export async function getPublishedGeneralImages(marketId:string,productId:string){
 const{data,error}=await supabase.functions.invoke('wantiss-general-media',{body:{action:'buyer',market_id:marketId,product_id:productId}});
 if(error||!Array.isArray(data?.assets))throw error??new Error('GENERAL_MEDIA_UNAVAILABLE');
 return data.assets as {id:string;url:string|null;width:number;height:number}[];
}
