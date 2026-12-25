import {decodeVisualSearchError} from './visualSearchLimit';
// Backend-authoritative General catalogue/quote client. No preview records, supplier costs,
// payment intent, local price overrides or direct table writes.
import {supabase} from './supabase';
import {withShopRequestDeadline,type GeneralShopThreadSnapshot} from './generalShopChat';
import type {GeneralQuantityTier,GeneralQuantityScope} from './generalQuantityPricing';
export type GeneralCurrency='USD'|'HTG'|'DOP'|'PHP'|'CAD';
export type GeneralSku={id:string;name:string;price_minor:number;regular_price_minor?:number;stock?:number;available:boolean;option_values?:Record<string,string>|null;display_option_values?:Record<string,string>|null;display_name?:string;shared_stock?:boolean};
export type GeneralProduct={id:string;business_id:string;merchant_name:string;title:string;description:string;category:string;display_category?:string;source_title?:string;source_description?:string|null;display_locale?:string|null;currency:GeneralCurrency;price_minor:number;compare_at_minor:number|null;published_at:string;first_published_at?:string;weight_grams?:number|null;is_new?:boolean;delivered_units?:number;saved_count?:number;view_count?:number;quantity_price_tiers?:GeneralQuantityTier[];quantity_price_scope?:GeneralQuantityScope;quantity_minimum_order?:number;skus:GeneralSku[]};
export type GeneralCartGroup={business_id:string;items:{sku_id:string;quantity:number}[];fulfillment_method:'delivery'|'store_pickup';address_id?:string};
export type GeneralVoucher={id:string;code:string;discount_type:'fixed'|'percent';discount_value:number;minimum_subtotal_minor:number;maximum_discount_minor:number|null;ends_at:string};
export type GeneralVoucherChoices={merchant:Record<string,string>};
export type GeneralCartQuote={merchant_coupon_minor?:number;platform_coupon_minor?:number;market_id:string;currency:GeneralCurrency;subtotal_minor:number;shipping_minor:number;tax_minor:number;total_minor:number;merchants:{business_id:string;total_minor:number;fulfillment_method:'delivery'|'store_pickup'}[];payment_methods:('wallet'|'card')[]};
async function call<T>(name:string,args:Record<string,unknown>,signal?:AbortSignal):Promise<T>{const request=supabase.rpc(name,args);const{data,error}=await (signal?request.abortSignal(signal):request);if(error)throw error;return data as T;}
async function readCall<T>(name:string,args:Record<string,unknown>,parent?:AbortSignal):Promise<T>{
 return withShopRequestDeadline(signal=>call<T>(name,args,signal),parent,12000);
}
export const recordGeneralProductView=(marketId:string,productId:string)=>call<boolean>('wantiss_general_record_product_view',{p_market_id:marketId,p_product_id:productId});
export const browseGeneralProducts=(marketId:string,offset=0,limit=30)=>readCall<GeneralProduct[]>('wantiss_general_browse',{p_market_id:marketId,p_offset:offset,p_limit:limit});
export const discoverGeneralProducts=(marketId:string,options:{query?:string;recent?:boolean;offset?:number}={})=>
 readCall<GeneralProduct[]>('wantiss_general_discover',{p_market_id:marketId,p_query:options.query??null,p_recent:options.recent??false,p_offset:options.offset??0});
export const browseGeneralStorefront=(marketId:string,businessId:string,offset=0,limit=30,signal?:AbortSignal)=>
 readCall<GeneralProduct[]>('wantiss_general_storefront',{p_market_id:marketId,p_business_id:businessId,p_offset:offset,p_limit:limit},signal);
export type GeneralQuantityPreview={product_id:string;currency:GeneralCurrency;quantity_price_scope:GeneralQuantityScope;quantity_minimum_order:number;quantity_price_tiers:GeneralQuantityTier[];minimum_quantity_met:boolean;subtotal_minor:number;regular_subtotal_minor:number;items:{sku_id:string;quantity:number;scope_quantity:number;unit_price_minor:number;regular_unit_price_minor:number;minimum_quantity_met:boolean}[]};
export async function readGeneralQuantityPreview(marketId:string,productId:string,items:{sku_id:string;quantity:number}[],signal?:AbortSignal){
 const result=await readCall<GeneralQuantityPreview>('wantiss_general_quantity_preview',{p_market_id:marketId,p_product_id:productId,p_items:items},signal);
 if(result?.product_id!==productId||!Number.isSafeInteger(result.subtotal_minor)||!Array.isArray(result.items)||!Array.isArray(result.quantity_price_tiers)||result.items.length!==items.length||!items.every(item=>result.items.some(row=>row.sku_id===item.sku_id&&row.quantity===item.quantity&&Number.isSafeInteger(row.unit_price_minor))))throw Error('GENERAL_QUANTITY_QUOTE_UNAVAILABLE');
 return result;
}
export const quoteGeneralCart=(marketId:string,selectedGroups:GeneralCartGroup[])=>call<GeneralCartQuote>('wantiss_general_cart_quote',{p_market_id:marketId,p_groups:selectedGroups});
export const readGeneralVouchers=(marketId:string,businessId:string,currency:GeneralCurrency,signal?:AbortSignal)=>readCall<GeneralVoucher[]>('wantiss_general_available_vouchers',{p_market_id:marketId,p_business_id:businessId,p_currency:currency},signal);
export const quoteGeneralVouchers=(marketId:string,groups:GeneralCartGroup[],choices:GeneralVoucherChoices)=>call<GeneralCartQuote>('wantiss_general_quote_vouchers',{p_market_id:marketId,p_groups:groups,p_choices:choices});
export type GeneralMediaTextLabel={version:1;kind:'supplier_china_stock'|'two_piece_set';x:number;y:number;w:number;h:number;width:number;height:number};
export type GeneralMediaAsset={id:string;url:string|null;width:number;height:number;label?:unknown};
/** Display metadata is never used for SKU selection, availability or pricing. */
export function generalPhotoSource(photo:GeneralMediaAsset){
 return {uri:photo.url??undefined,width:photo.width,height:photo.height,...(photo.label?{wantissLabel:photo.label}:{})};
}
export async function getPublishedGeneralImages(marketId:string,productId:string,coverOnly=false){
 const{data,error}=await supabase.functions.invoke('wantiss-general-media',{body:{action:'buyer',market_id:marketId,product_id:productId,cover_only:coverOnly},timeout:10000});
 if(error||!Array.isArray(data?.assets))throw error??new Error('GENERAL_MEDIA_UNAVAILABLE');
 return data.assets as GeneralMediaAsset[];
}

export async function getGeneralCoverBatch(marketId:string,ids:readonly string[]){
 const {data,error}=await supabase.functions.invoke('wantiss-general-media',{body:{action:'buyer_covers',market_id:marketId,product_ids:ids},timeout:10000});
 if(error||!data?.covers||typeof data.covers!=='object'||Array.isArray(data.covers))throw error??new Error('GENERAL_COVERS_UNAVAILABLE');
 return data.covers as Record<string,Awaited<ReturnType<typeof getPublishedGeneralImages>>[number]>;
}

export async function getGeneralPreviewMediaBatch(marketId:string,ids:readonly string[],maxPhotos:1|2=2){
 const {data,error}=await supabase.functions.invoke('wantiss-general-preview-media',{body:{market_id:marketId,product_ids:ids,max_photos:maxPhotos},timeout:10000});
 if(error||!data?.photos||typeof data.photos!=='object'||Array.isArray(data.photos))throw error??new Error('GENERAL_PREVIEW_MEDIA_UNAVAILABLE');
 return data.photos as Record<string,Awaited<ReturnType<typeof getPublishedGeneralImages>>>;
}

export const startGeneralShopConversation=(marketId:string,productId:string)=>
 call<string>('wantiss_general_start_shop_conversation',{p_market_id:marketId,p_product_id:productId});
export const openGeneralShopThread=(marketId:string,productId:string,signal?:AbortSignal)=>
 withShopRequestDeadline(async requestSignal=>{
  const {data,error}=await supabase.rpc('wantiss_general_open_shop_thread',{p_market_id:marketId,p_product_id:productId}).abortSignal(requestSignal);
  if(error)throw error;
  if(!data?.conversation?.id||!Array.isArray(data.messages))throw new Error('GENERAL_SHOP_THREAD_UNAVAILABLE');
  return data as GeneralShopThreadSnapshot;
 },signal);
export const readGeneralShopPresence=(conversationId:string,signal?:AbortSignal)=>
 withShopRequestDeadline(async requestSignal=>{
  const {data,error}=await supabase.rpc('wantiss_general_shop_presence',{p_conversation_id:conversationId}).abortSignal(requestSignal);
  if(error)throw error;return data as string|null;
 },signal);
export const generalShopHeartbeat=(businessId:string,signal?:AbortSignal)=>
 withShopRequestDeadline(async requestSignal=>{
  const {error}=await supabase.rpc('wantiss_general_shop_heartbeat',{p_business_id:businessId}).abortSignal(requestSignal);
  if(error)throw error;
 },signal);
export const sendGeneralProductInquiry=(conversationId:string,marketId:string,productId:string,operationId:string)=>
 call<string>('wantiss_general_send_product_inquiry',{p_conversation_id:conversationId,p_market_id:marketId,p_product_id:productId,p_operation_key:operationId});



export type GeneralCartItem={sku_id:string;product_id:string;business_id:string;merchant_name:string;title:string;sku_name:string;quantity:number;selected:boolean;currency:GeneralCurrency;price_minor:number;available:boolean;checkout_eligible?:boolean;quantity_price_tiers?:GeneralQuantityTier[];quantity_price_scope?:GeneralQuantityScope;quantity_minimum_order?:number;product_selected_quantity?:number;quantity_scope_quantity?:number;minimum_order_quantity?:number;minimum_quantity_met?:boolean};
export type GeneralOrder={id:string;parent_id:string;business_id:string;merchant_name:string;state:string;payment_state:string;payment_rail:string;currency:GeneralCurrency;total_minor:number;subtotal_minor:number;shipping_minor:number;tax_minor:number;merchant_net_minor?:number;fulfillment_method:string;address:Record<string,unknown>;acceptance_deadline:string|null;settle_after:string|null;settled_at:string|null;fulfillment_reference:string|null;return_reason:string|null;decision_reason:string|null;created_at:string;items:{sku_id:string;title:string;sku_name:string;quantity:number;unit_price_minor:number}[]};
export type GeneralCatalogueState={catalogue_enabled:boolean;checkout_enabled:boolean;wallet_enabled:boolean;card_enabled:boolean};
export type GeneralCheckout={id:string;payment_state:string;total_minor:number;currency:GeneralCurrency;payment_rail:'wallet'|'card';cancelled:boolean};
export const generalCatalogueState=(marketId:string)=>readCall<GeneralCatalogueState>('wantiss_general_catalogue_state',{p_market_id:marketId});
export const readGeneralCart=(marketId:string)=>readCall<GeneralCartItem[]>('wantiss_general_cart',{p_market_id:marketId});
export const setGeneralCart=(marketId:string,skuId:string,quantity:number,selected:boolean)=>call<GeneralCartItem[]>('wantiss_general_cart_set',{p_market_id:marketId,p_sku_id:skuId,p_quantity:quantity,p_selected:selected});
export const beginGeneralVoucherCheckout=(marketId:string,groups:GeneralCartGroup[],rail:'wallet'|'card',operation:string,quote:GeneralCartQuote,choices:GeneralVoucherChoices)=>call<GeneralCheckout>('wantiss_general_begin_voucher_checkout',{p_market_id:marketId,p_groups:groups,p_rail:rail,p_operation_key:operation,p_expected_total:quote.total_minor,p_expected_currency:quote.currency,p_choices:choices});
export const beginGeneralCheckout=(marketId:string,groups:GeneralCartGroup[],rail:'wallet'|'card',operation:string,quote:GeneralCartQuote)=>call<GeneralCheckout>('wantiss_general_begin_checkout',{p_market_id:marketId,p_groups:groups,p_rail:rail,p_operation_key:operation,p_expected_total:quote.total_minor,p_expected_currency:quote.currency});
export const listGeneralOrders=(businessId:string|null=null,offset=0)=>call<GeneralOrder[]>('wantiss_general_orders',{p_business_id:businessId,p_offset:offset,p_limit:30});
export const generalOrderAction=(orderId:string,action:string,reason:string|null=null,reference:string|null=null)=>call<GeneralOrder>('wantiss_general_order_action',{p_order_id:orderId,p_action:action,p_reason:reason,p_reference:reference});
export const generalMoney=(n:number,currency:string)=>currency+' '+(n/100).toFixed(2);
export const generalOperationId=()=>globalThis.crypto?.randomUUID?.()??'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
export type GeneralPromotion={id:string;product_id:string;discount_type:'percent'|'fixed';discount_value:number;starts_at:string;ends_at:string;enabled:boolean};
export const listGeneralPromotions=(id:string)=>call<GeneralPromotion[]>('wantiss_general_promotions',{p_product_id:id});

export type GeneralArrivalsPage={day:string;days:{day:string;count:number}[]|null;products:GeneralProduct[]};
export const readGeneralArrivals=(marketId:string,day?:string,offset=0)=>
 readCall<GeneralArrivalsPage>('wantiss_general_arrivals',{p_market_id:marketId,p_day:day??null,p_offset:offset});
export type GeneralProductService={product_id?:string;size_evidence?:unknown;delivery_available:boolean;pickup_available:boolean;return_window_days:number|null;weight_grams?:number|null};
export const readGeneralProductService=(marketId:string,productId:string)=>
 readCall<GeneralProductService|null>('wantiss_general_product_service',{p_market_id:marketId,p_product_id:productId});

export type GeneralShopQuery={query?:string;sort?:'recommended'|'newest'|'priceLow'|'priceHigh';filter?:'all'|'deals'|'new';day?:string};
export type GeneralShopPage={products:GeneralProduct[];days:GeneralArrivalsPage['days'];shop_count:number};
export const discoverGeneralShop=(marketId:string,businessId:string,options:GeneralShopQuery,offset:number)=>
 readCall<GeneralShopPage>('wantiss_general_shop_discover',{p_market_id:marketId,p_business_id:businessId,p_query:options.query??null,
  p_sort:options.sort??'recommended',p_filter:options.filter??'all',p_day:options.day??null,p_offset:offset});

export async function readGeneralProductCards(marketId:string,ids:readonly string[],signal?:AbortSignal){
 // The scoped RPC accepts at most 100 IDs. A large wishlist, cart, or friend's
 // wishlist must not silently become empty because it exceeds that limit.
 const unique=[...new Set(ids)],rows:GeneralProduct[]=[];
 for(let from=0;from<unique.length;from+=100){
  const page=await readCall<GeneralProduct[]>('wantiss_general_product_cards',{p_market_id:marketId,p_product_ids:unique.slice(from,from+100)},signal);
  rows.push(...page);
 }
 return rows;
}
export type GeneralCartChange={sku_id:string;quantity?:number;delta?:number;selected?:boolean;expected_quantity?:number};
export const changeGeneralCart=(marketId:string,changes:GeneralCartChange[])=>
 call<GeneralCartItem[]>('wantiss_general_cart_change',{p_market_id:marketId,p_changes:changes});

export type GeneralFeedback={id:string;body:string;created_at:string;state:'pending'|'approved'|'rejected';own:boolean};
export type GeneralCommunity={rating:number|null;review_count:number;seller_rating:number|null;seller_rating_count:number;reviews:(GeneralFeedback&{rating:number})[];questions:(GeneralFeedback&{answers:(GeneralFeedback&{author_kind:'seller'|'verified_buyer'})[]})[]};
export type GeneralReviewable={order_id:string;sku_id:string;sku_name:string;delivered_at:string};
export const readGeneralCommunity=(marketId:string,productId:string,offset=0)=>readCall<GeneralCommunity>('wantiss_general_community',{p_market_id:marketId,p_product_id:productId,p_offset:offset});
export const readGeneralReviewable=(marketId:string,productId:string)=>readCall<GeneralReviewable[]>('wantiss_general_reviewable',{p_market_id:marketId,p_product_id:productId});
export const submitGeneralReview=(orderId:string,skuId:string,rating:number,body:string,sellerRating:number|null)=>call<string>('wantiss_general_submit_customer_review',{p_order_id:orderId,p_sku_id:skuId,p_rating:rating,p_body:body,p_seller_rating:sellerRating});
export const askGeneralQuestion=(marketId:string,productId:string,operation:string,body:string)=>call<string>('wantiss_general_ask_question',{p_market_id:marketId,p_product_id:productId,p_operation_key:operation,p_body:body});
export const answerGeneralQuestion=(questionId:string,operation:string,body:string)=>call<string>('wantiss_general_answer_question',{p_question_id:questionId,p_operation_key:operation,p_body:body});
export const readGeneralVariantPhotos=(marketId:string|null,productId:string)=>readCall<{sku_id:string;media_id:string}[]>('wantiss_general_variant_photos',{p_market_id:marketId,p_product_id:productId});
export const setGeneralVariantPhoto=(productId:string,skuId:string,mediaId:string|null)=>call<boolean>('wantiss_general_set_variant_photo',{p_product_id:productId,p_sku_id:skuId,p_media_id:mediaId});
export type GeneralPreferences={saved:string[];followed:string[];collections:Record<string,string[]>};
export const readGeneralPreferences=(marketId:string)=>readCall<GeneralPreferences>('wantiss_general_preferences',{p_market_id:marketId});
export const changeGeneralPreference=(marketId:string,kind:'save'|'follow'|'collection'|'share',id:string,enabled:boolean,collection:string|null=null)=>call<GeneralPreferences>('wantiss_general_preference_change',{p_market_id:marketId,p_kind:kind,p_id:id,p_enabled:enabled,p_collection:collection});
export const readGeneralFriendWishlist=(marketId:string,friendId:string)=>readCall<string[]>('wantiss_general_friend_wishlist',{p_market_id:marketId,p_friend_id:friendId});

export type GeneralVisualResults={products:GeneralProduct[];otherSellers?:GeneralProduct[];indexPending:boolean};
async function findGeneralVisual(marketId:string,input:{product_id:string;media_id?:string}|{image_base64:string;product_id?:string}):Promise<GeneralVisualResults>{
 const {data,error}=await supabase.functions.invoke('wantiss-general-visual-search',{body:{market_id:marketId,...input},timeout:15000});
 if(error)throw await decodeVisualSearchError(error);
 if(!Array.isArray(data?.product_ids))throw Error('GENERAL_VISUAL_UNAVAILABLE');
 const ids=[...new Set<string>(data.product_ids.filter((id:unknown):id is string=>typeof id==='string'))].slice(0,30);
 const sellerIds:Array<string>|undefined=Array.isArray(data.other_seller_product_ids)?[...new Set<string>(data.other_seller_product_ids.filter((id:unknown):id is string=>typeof id==='string'))].slice(0,30):undefined;
 const cards=await readGeneralProductCards(marketId,[...new Set([...ids,...(sellerIds??[])])]);
 const byId=new Map(cards.map(row=>[row.id,row]));
 // The product-card RPC is not required to preserve the search ranking.
 return {products:ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]),otherSellers:sellerIds?.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]),indexPending:data.index_pending===true};
}
export const findGeneralSimilar=(marketId:string,productId:string,mediaId?:string)=>findGeneralVisual(marketId,{product_id:productId,media_id:mediaId});
export const findGeneralPhoto=(marketId:string,base64:string,productId?:string)=>findGeneralVisual(marketId,{image_base64:base64,...(productId?{product_id:productId}:{})});
export type GeneralOrderDetails={merchant_note:string|null;invoice_state:'not_requested'|'requested'|'acknowledged'|'declined';invoice_response:string|null;invoice_requested_at:string|null};
export const readGeneralOrderDetails=(orderId:string)=>call<GeneralOrderDetails>('wantiss_general_order_details',{p_order_id:orderId});
export const setGeneralMerchantNote=(orderId:string,note:string)=>call<GeneralOrderDetails>('wantiss_general_set_merchant_note',{p_order_id:orderId,p_note:note});
export const requestGeneralInvoice=(orderId:string)=>call<GeneralOrderDetails>('wantiss_general_request_invoice',{p_order_id:orderId});
export const respondGeneralInvoice=(orderId:string,accept:boolean,response:string)=>call<GeneralOrderDetails>('wantiss_general_respond_invoice',{p_order_id:orderId,p_accept:accept,p_response:response});

export type GeneralFulfillmentPreview={delivery_state:'choose_address'|'invalid_address'|'available'|'unavailable';fee_minor:number|null;currency:GeneralCurrency;pickup:{address:string;city:string;country:string}|null};
export const readGeneralFulfillmentPreview=(marketId:string,productId:string,addressId:string|null)=>
 readCall<GeneralFulfillmentPreview>('wantiss_general_fulfillment_preview',{p_market_id:marketId,p_product_id:productId,p_address_id:addressId});
