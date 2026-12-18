// Backend-authoritative General catalogue/quote client. No preview records, supplier costs,
// payment intent, local price overrides or direct table writes.
import {supabase} from './supabase';
export type GeneralCurrency='USD'|'HTG'|'DOP'|'PHP'|'CAD';
export type GeneralSku={id:string;name:string;price_minor:number;regular_price_minor?:number;stock?:number;available:boolean};
export type GeneralProduct={id:string;business_id:string;merchant_name:string;title:string;description:string;category:string;currency:GeneralCurrency;price_minor:number;compare_at_minor:number|null;published_at:string;first_published_at?:string;weight_grams?:number|null;is_new?:boolean;skus:GeneralSku[]};
export type GeneralCartGroup={business_id:string;items:{sku_id:string;quantity:number}[];fulfillment_method:'delivery'|'store_pickup';address_id?:string};
export type GeneralCartQuote={market_id:string;currency:GeneralCurrency;subtotal_minor:number;shipping_minor:number;tax_minor:number;total_minor:number;merchants:{business_id:string;total_minor:number;fulfillment_method:'delivery'|'store_pickup'}[];payment_methods:('wallet'|'card')[]};
async function call<T>(name:string,args:Record<string,unknown>):Promise<T>{const{data,error}=await supabase.rpc(name,args);if(error)throw error;return data as T;}
export const browseGeneralProducts=(marketId:string,offset=0,limit=30)=>call<GeneralProduct[]>('wantiss_general_browse',{p_market_id:marketId,p_offset:offset,p_limit:limit});
export const discoverGeneralProducts=(marketId:string,options:{query?:string;recent?:boolean;offset?:number}={})=>
 call<GeneralProduct[]>('wantiss_general_discover',{p_market_id:marketId,p_query:options.query??null,p_recent:options.recent??false,p_offset:options.offset??0});
export const browseGeneralStorefront=(marketId:string,businessId:string,offset=0,limit=30)=>
 call<GeneralProduct[]>('wantiss_general_storefront',{p_market_id:marketId,p_business_id:businessId,p_offset:offset,p_limit:limit});
export const quoteGeneralCart=(marketId:string,selectedGroups:GeneralCartGroup[])=>call<GeneralCartQuote>('wantiss_general_cart_quote',{p_market_id:marketId,p_groups:selectedGroups});
export async function getPublishedGeneralImages(marketId:string,productId:string,coverOnly=false){
 const{data,error}=await supabase.functions.invoke('wantiss-general-media',{body:{action:'buyer',market_id:marketId,product_id:productId,cover_only:coverOnly}});
 if(error||!Array.isArray(data?.assets))throw error??new Error('GENERAL_MEDIA_UNAVAILABLE');
 return data.assets as {id:string;url:string|null;width:number;height:number}[];
}

export async function getGeneralCoverBatch(marketId:string,ids:readonly string[]){
 const {data,error}=await supabase.functions.invoke('wantiss-general-media',{body:{action:'buyer_covers',market_id:marketId,product_ids:ids}});
 if(error||!data?.covers||typeof data.covers!=='object'||Array.isArray(data.covers))throw error??new Error('GENERAL_COVERS_UNAVAILABLE');
 return data.covers as Record<string,Awaited<ReturnType<typeof getPublishedGeneralImages>>[number]>;
}

export const startGeneralShopConversation=(marketId:string,productId:string)=>
 call<string>('wantiss_general_start_shop_conversation',{p_market_id:marketId,p_product_id:productId});


export type GeneralCartItem={sku_id:string;product_id:string;business_id:string;merchant_name:string;title:string;sku_name:string;quantity:number;selected:boolean;currency:GeneralCurrency;price_minor:number;available:boolean;checkout_eligible?:boolean};
export type GeneralOrder={id:string;parent_id:string;business_id:string;merchant_name:string;state:string;payment_state:string;payment_rail:string;currency:GeneralCurrency;total_minor:number;subtotal_minor:number;shipping_minor:number;tax_minor:number;merchant_net_minor?:number;fulfillment_method:string;address:Record<string,unknown>;acceptance_deadline:string|null;settle_after:string|null;settled_at:string|null;fulfillment_reference:string|null;return_reason:string|null;decision_reason:string|null;created_at:string;items:{sku_id:string;title:string;sku_name:string;quantity:number;unit_price_minor:number}[]};
export type GeneralCatalogueState={catalogue_enabled:boolean;checkout_enabled:boolean;wallet_enabled:boolean;card_enabled:boolean};
export type GeneralCheckout={id:string;payment_state:string;total_minor:number;currency:GeneralCurrency;payment_rail:'wallet'|'card';cancelled:boolean};
export const generalCatalogueState=(marketId:string)=>call<GeneralCatalogueState>('wantiss_general_catalogue_state',{p_market_id:marketId});
export const readGeneralCart=(marketId:string)=>call<GeneralCartItem[]>('wantiss_general_cart',{p_market_id:marketId});
export const setGeneralCart=(marketId:string,skuId:string,quantity:number,selected:boolean)=>call<GeneralCartItem[]>('wantiss_general_cart_set',{p_market_id:marketId,p_sku_id:skuId,p_quantity:quantity,p_selected:selected});
export const beginGeneralCheckout=(marketId:string,groups:GeneralCartGroup[],rail:'wallet'|'card',operation:string,quote:GeneralCartQuote)=>call<GeneralCheckout>('wantiss_general_begin_checkout',{p_market_id:marketId,p_groups:groups,p_rail:rail,p_operation_key:operation,p_expected_total:quote.total_minor,p_expected_currency:quote.currency});
export const listGeneralOrders=(businessId:string|null=null,offset=0)=>call<GeneralOrder[]>('wantiss_general_orders',{p_business_id:businessId,p_offset:offset,p_limit:30});
export const generalOrderAction=(orderId:string,action:string,reason:string|null=null,reference:string|null=null)=>call<GeneralOrder>('wantiss_general_order_action',{p_order_id:orderId,p_action:action,p_reason:reason,p_reference:reference});
export const generalMoney=(n:number,currency:string)=>currency+' '+(n/100).toFixed(2);
export const generalOperationId=()=>globalThis.crypto?.randomUUID?.()??'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
export type GeneralPromotion={id:string;product_id:string;discount_type:'percent'|'fixed';discount_value:number;starts_at:string;ends_at:string;enabled:boolean};
export const listGeneralPromotions=(id:string)=>call<GeneralPromotion[]>('wantiss_general_promotions',{p_product_id:id});

export type GeneralArrivalsPage={day:string;days:{day:string;count:number}[]|null;products:GeneralProduct[]};
export const readGeneralArrivals=(marketId:string,day?:string,offset=0)=>
 call<GeneralArrivalsPage>('wantiss_general_arrivals',{p_market_id:marketId,p_day:day??null,p_offset:offset});
export type GeneralProductService={delivery_available:boolean;pickup_available:boolean;return_window_days:number|null;weight_grams?:number|null};
export const readGeneralProductService=(marketId:string,productId:string)=>
 call<GeneralProductService|null>('wantiss_general_product_service',{p_market_id:marketId,p_product_id:productId});

export type GeneralShopQuery={query?:string;sort?:'recommended'|'newest'|'priceLow'|'priceHigh';filter?:'all'|'deals'|'new';day?:string};
export type GeneralShopPage={products:GeneralProduct[];days:GeneralArrivalsPage['days'];shop_count:number};
export const discoverGeneralShop=(marketId:string,businessId:string,options:GeneralShopQuery,offset:number)=>
 call<GeneralShopPage>('wantiss_general_shop_discover',{p_market_id:marketId,p_business_id:businessId,p_query:options.query??null,
  p_sort:options.sort??'recommended',p_filter:options.filter??'all',p_day:options.day??null,p_offset:offset});

export const readGeneralProductCards=(marketId:string,ids:readonly string[])=>
 ids.length?call<GeneralProduct[]>('wantiss_general_product_cards',{p_market_id:marketId,p_product_ids:ids}):Promise.resolve([]);
export type GeneralCartChange={sku_id:string;quantity?:number;delta?:number;selected?:boolean;expected_quantity?:number};
export const changeGeneralCart=(marketId:string,changes:GeneralCartChange[])=>
 call<GeneralCartItem[]>('wantiss_general_cart_change',{p_market_id:marketId,p_changes:changes});
