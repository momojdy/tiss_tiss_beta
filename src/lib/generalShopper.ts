import {supabase} from './supabase';
import type {GeneralCurrency,GeneralPreferences,GeneralProduct,GeneralCartItem} from './generalCommerce';
import type {Footprint,FootprintKind} from './footprintModel';
export type HistoryOperation={op:'record'|'delete'|'clear'|'import';kind:FootprintKind;id?:string;at:number;viewedAt?:number|null};
export type GeneralOffer={product_id:string;sku_id:string;sku_name:string;merchant_name:string;currency:GeneralCurrency;price_minor:number;stock:number};
export type ProductWatch={price_drop:boolean;restock:boolean;promotion:boolean;history:{observed_at:string;currency:GeneralCurrency;price_minor:number}[]};
export const EMPTY_WATCH={price_drop:false,restock:false,promotion:false,history:[]} as ProductWatch;
async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const {data,error}=await supabase.rpc(name,args).abortSignal(controller.signal);if(error)throw error;return data as T;}finally{clearTimeout(timer);}
}
export const syncGeneralHistory=(owner:string,market:string,ops:HistoryOperation[])=>rpc<Footprint[]>('wantiss_general_sync_footprints',{p_owner_id:owner,p_market_id:market,p_ops:ops});
export const readHiddenProducts=(market:string)=>rpc<string[]>('wantiss_general_hidden',{p_market_id:market});
export const setHiddenProduct=(market:string,id:string,hidden:boolean)=>rpc<string[]>('wantiss_general_hidden',{p_market_id:market,p_product_id:id,p_hidden:hidden});
export const manageGeneralCollection=(market:string,name:string,newName:string|null)=>rpc<GeneralPreferences>('wantiss_general_collection_manage',{p_market_id:market,p_name:name,p_new_name:newName});
export const compareGeneralOffers=(market:string,product:string,sku:string)=>rpc<GeneralOffer[]>('wantiss_general_compare_offers',{p_market_id:market,p_product_id:product,p_sku_id:sku});
export const readProductWatch=(market:string,sku:string)=>rpc<ProductWatch>('wantiss_general_watch',{p_market_id:market,p_sku_id:sku});
export const saveProductWatch=(market:string,sku:string,value:Pick<ProductWatch,'price_drop'|'restock'|'promotion'>)=>rpc<ProductWatch>('wantiss_general_watch',{p_market_id:market,p_sku_id:sku,p_price_drop:value.price_drop,p_restock:value.restock,p_promotion:value.promotion});
export function visibleRecommendations(products:readonly GeneralProduct[],hidden:readonly string[]){const ids=new Set(hidden);return products.filter(p=>!ids.has(p.id));}

export const addSavedGeneralCart=(market:string,items:{sku_id:string;expected_quantity:number;quantity:number}[])=>rpc<GeneralCartItem[]>('wantiss_general_saved_cart_add',{p_market_id:market,p_items:items});

export const readShopPromotionAlerts=(market:string,shop:string)=>rpc<boolean>('wantiss_general_shop_alert',{p_market_id:market,p_business_id:shop});
export const setShopPromotionAlerts=(market:string,shop:string,enabled:boolean)=>rpc<boolean>('wantiss_general_shop_alert',{p_market_id:market,p_business_id:shop,p_enabled:enabled});
