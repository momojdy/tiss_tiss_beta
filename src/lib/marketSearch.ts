import {supabase} from './supabase';
import type {GeneralProduct} from './generalCommerce';
import {validHomeSearchQuery} from './homeSearch';
import {searchTerms} from './homeSearchEntry';

export type MarketSearchSort='relevance'|'sales'|'newest'|'price_asc'|'price_desc';
export const MARKET_ATTRIBUTES=['size','design','material','occasion','style','audience','structure'] as const;
export type MarketAttribute=typeof MARKET_ATTRIBUTES[number];
export type MarketAttributes=Partial<Record<MarketAttribute,string>>;
export type MarketFacets=Partial<Record<MarketAttribute,string[]>>;
export type PriceRange={currency:string;min:number;max:number};
export type MarketSearchFilters={sort:MarketSearchSort;category:string|null;color:string|null;stock:boolean;recent:boolean;deals?:boolean;attributes?:MarketAttributes;minPrice?:number;maxPrice?:number;currency?:string};
export const DEFAULT_MARKET_FILTERS:MarketSearchFilters={sort:'relevance',category:null,color:null,stock:false,recent:false,deals:false};
export const MARKET_SEARCH_PAGE=24;
export type MarketSearchMode='suggestions'|'products'|'shops'|'deals'|'browse'|'content';
export type MarketSearchTab='all'|'products'|'shops'|'recent'|'deals'|'browse'|'content';
export type ShoppingContent=Record<string,{rating:number;body:string}>;
export function modeForTab(tab:MarketSearchTab):MarketSearchMode{
 return tab==='all'||tab==='recent'?'products':tab;
}
export function displayedComparison(product:GeneralProduct){
 const samePrice=product.skus.filter(sku=>sku.price_minor===product.price_minor&&sku.available&&typeof sku.regular_price_minor==='number'&&sku.regular_price_minor>sku.price_minor);
 const promo=samePrice.length?Math.min(...samePrice.map(sku=>sku.regular_price_minor!)):0;
 return Math.max(product.compare_at_minor??0,promo);
}
export type ProductSearchMetadata={units_30d:number;review_count:number;rating:number|null;photo_count:number;recent:boolean};
export type SearchMetadata=Record<string,ProductSearchMetadata>;
export type MarketSearchPage={suggestions:string[];products:GeneralProduct[];categories:string[];colors:string[];attributes:MarketFacets;priceRanges:PriceRange[];has_more:boolean;content:ShoppingContent;metadata:SearchMetadata;sessionId?:string};
const clean=(rows:unknown)=>Array.isArray(rows)?[...new Set(rows.filter((value):value is string=>typeof value==='string'&&!!value.trim()&&value.length<=160))]:[];
export async function readMarketSearch(marketId:string,query:string,signal:AbortSignal,mode:MarketSearchMode='products',filters:MarketSearchFilters=DEFAULT_MARKET_FILTERS,offset=0,tracking?:{sessionId?:string}):Promise<MarketSearchPage>{
 if(!validHomeSearchQuery(query))throw Error('INVALID_SEARCH');
 const args={
  p_market_id:marketId,p_query:query.trim(),p_mode:mode,p_sort:filters.sort,
  p_category:filters.category,p_color:filters.color,p_stock:filters.stock,p_recent:filters.recent,p_deals:!!filters.deals,
  p_offset:offset,p_limit:mode==='suggestions'?10:MARKET_SEARCH_PAGE,
 };
 const extended={...args,p_attributes:filters.attributes??{},p_min_price:filters.minPrice??null,p_max_price:filters.maxPrice??null,p_currency:filters.currency??null};
 const primary=tracking&&!tracking.sessionId&&offset===0&&mode!=='suggestions';
 const invokeV5=()=>supabase.rpc('wantiss_market_search_v5',extended).abortSignal(signal);
 const invokeV6=(abort:AbortSignal)=>supabase.rpc('wantiss_market_search_v6',{...extended,p_session_id:tracking?.sessionId??null}).abortSignal(abort);
 const firstPage=async()=>{
  const budget=new AbortController(),cancel=()=>budget.abort();
  if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true});
  let timer:ReturnType<typeof setTimeout>|undefined;
  const deadline=new Promise<null>(resolve=>{timer=setTimeout(()=>{cancel();resolve(null);},mode==='browse'?2500:3500);});
  try{
   const result=await Promise.race([invokeV6(budget.signal),deadline]);
   if(result&&!result.error&&result.data&&Array.isArray(result.data.products)&&Array.isArray(result.data.categories)&&Array.isArray(result.data.colors)&&Array.isArray(result.data.suggestions)&&typeof result.data.has_more==='boolean'&&!budget.signal.aborted)return result;
  }catch(error){if(signal.aborted)throw error;}
  finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
  if(signal.aborted)throw Error('MARKET_SEARCH_UNAVAILABLE');
  // Keep the normal catalogue available even if the learning service is slow.
  return invokeV5();
 };
 const {data,error}=await (mode==='suggestions'?supabase.rpc('wantiss_market_search_v4',args).abortSignal(signal):primary?firstPage():tracking?invokeV6(signal):invokeV5());
 if(signal.aborted||error||!data||!Array.isArray(data.products)||!Array.isArray(data.suggestions)||!Array.isArray(data.categories)||!Array.isArray(data.colors)||typeof data.has_more!=='boolean')throw error??Error('MARKET_SEARCH_UNAVAILABLE');
 if(data.products.some((p:GeneralProduct)=>!p?.id||!p.business_id||typeof p.title!=='string'||typeof p.merchant_name!=='string'||!Number.isFinite(p.price_minor)||!Array.isArray(p.skus)))throw Error('MARKET_SEARCH_INVALID');
 const content:ShoppingContent={};
 if(mode==='content'&&data.content&&typeof data.content==='object'&&!Array.isArray(data.content)){
  for(const product of data.products as GeneralProduct[]){
   const review=data.content[product.id];
   if(review&&Number.isInteger(review.rating)&&review.rating>=1&&review.rating<=5&&typeof review.body==='string'&&review.body.length<=2000)content[product.id]={rating:review.rating,body:review.body};
  }
 }
 const metadata:SearchMetadata={};
 for(const p of data.products as GeneralProduct[]){
  const m=data.metadata?.[p.id];
  if(m&&[m.units_30d,m.review_count,m.photo_count].every(v=>Number.isSafeInteger(v)&&v>=0)&&(m.rating===null||Number.isFinite(m.rating)&&m.rating>=1&&m.rating<=5)&&typeof m.recent==='boolean')metadata[p.id]=m;
 }
 const attributes:MarketFacets={};
 for(const name of MARKET_ATTRIBUTES){const values=clean(data.attributes?.[name]);if(values.length)attributes[name]=values.slice(0,60);}
 const priceRanges:PriceRange[]=Array.isArray(data.price_ranges)?data.price_ranges.filter((v:PriceRange)=>v&&['USD','HTG','DOP','PHP','CAD'].includes(v.currency)&&Number.isSafeInteger(v.min)&&Number.isSafeInteger(v.max)&&v.min>=0&&v.max>=v.min):[];
 return {attributes,priceRanges,metadata,content,suggestions:searchTerms(data.suggestions),products:data.products,categories:clean(data.categories),colors:clean(data.colors),has_more:data.has_more,sessionId:typeof data.search_session_id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.search_session_id)?data.search_session_id:undefined};
}
/** Preserve the original product spelling and accent only the typed portion. */
export function highlightedSearchParts(term:string,query:string){
 const needles=[...new Set(query.trim().split(/\s+/).filter(Boolean))].sort((a,b)=>b.length-a.length);
 if(!needles.length)return [{text:term,match:false}];
 const escaped=needles.map(t=>t.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'));
 return term.split(new RegExp('('+escaped.join('|')+')','giu')).filter(Boolean).map(text=>({text,match:needles.some(n=>n.toLocaleLowerCase()===text.toLocaleLowerCase())}));
}

/** Broaden an over-specific phrase only when the real market has a matching
 * title/category/merchant. Publish strict matches first; never invent terms. */
export async function readMarketSuggestions(marketId:string,query:string,signal:AbortSignal,onPartial?:(terms:string[])=>void):Promise<string[]>{
 const input=query.trim(),lower=input.toLocaleLowerCase();
 const distinct=(terms:string[])=>searchTerms(terms).filter(term=>term.toLocaleLowerCase()!==lower).slice(0,10);
 const primary=await readMarketSearch(marketId,input,signal,'suggestions');
 let terms=distinct(primary.suggestions);
 if(signal.aborted)throw Error('MARKET_SEARCH_CANCELLED');
 onPartial?.(terms);
 if(terms.length>=5)return terms;
 const tokens=input.split(/\s+/);
 // Keep the meaningful end of a phrase ("woven tote bag" → "tote bag"),
 // then a longer standalone token, only when necessary.
 const broader=[tokens.slice(1).join(' '),(tokens.length>2?tokens[tokens.length-2]:tokens.filter(t=>t.length>=3).sort((a,b)=>b.length-a.length)[0])??''];
 for(const term of searchTerms(broader).filter(t=>t.toLocaleLowerCase()!==lower)){
  if(signal.aborted||terms.length>=5)break;
  try{
   const page=await readMarketSearch(marketId,term,signal,'suggestions');
   if(signal.aborted)break;
   if(page.suggestions.length)terms=distinct([...terms,term,...page.suggestions]);
   onPartial?.(terms);
  }catch{if(signal.aborted)break;}
 }
 return terms;
}

/** Shop previews are scoped to the same authorized storefront API as opening the shop.
 * Keep the matching representative, then add only genuine matching products. A failed
 * enrichment never removes a valid shop or supplies fake thumbnails. */
export type ShopSearchPreview={products:GeneralProduct[];listingCount?:number;sellerRating?:number;sellerRatingCount?:number};
export type ShopSearchPreviews=Record<string,ShopSearchPreview>;
export async function readMarketShopExamples(marketId:string,query:string,representatives:readonly GeneralProduct[],signal:AbortSignal,filters:MarketSearchFilters,onPartial?:(rows:ShopSearchPreviews)=>void){
 const rows:ShopSearchPreviews={};
 const publish=(id:string,preview:ShopSearchPreview)=>{if(signal.aborted)return;rows[id]=preview;onPartial?.({...rows});};
 // Bounded storefront and verified seller-rating enrichment. A shop remains
 // usable even if either optional request fails; no fake counters or photos.
 for(let i=0;i<representatives.length&&!signal.aborted;i+=4){
  await Promise.all(representatives.slice(i,i+4).map(async representative=>{
   const id=representative.business_id;
   let preview:ShopSearchPreview={products:[representative]};
   const storefront=async()=>{
    const {data,error}=await supabase.rpc('wantiss_general_shop_discover',{p_market_id:marketId,p_business_id:id,p_query:query,p_sort:filters.sort==='newest'?'newest':'recommended',p_filter:filters.recent?'new':'all',p_day:null,p_offset:0}).abortSignal(signal);
    if(signal.aborted||error||!Array.isArray(data?.products))return;
    const unique=new Set([representative.id]);
    const products=[representative,...data.products.filter((p:GeneralProduct)=>{
     if(!p?.id||p.business_id!==id||unique.has(p.id)||!Array.isArray(p.skus)||!Number.isFinite(p.price_minor)||filters.category&&p.category!==filters.category)return false;
     if(filters.deals&&!p.skus.some(s=>s.available&&((p.compare_at_minor??0)>s.price_minor||typeof s.regular_price_minor==='number'&&s.regular_price_minor>s.price_minor)))return false;
     if(filters.currency&&p.currency!==filters.currency||filters.minPrice!==undefined&&p.price_minor<filters.minPrice||filters.maxPrice!==undefined&&p.price_minor>filters.maxPrice)return false;
     if(filters.stock||filters.color||Object.keys(filters.attributes??{}).length){
      if(!p.skus.some(s=>(!filters.stock||s.available)&&(!filters.color||Object.entries(s.option_values??{}).some(([k,v])=>['color','colour','couleur','koulè','颜色','色','cor'].includes(k.toLowerCase())&&v===filters.color))&&Object.entries(filters.attributes??{}).every(([key,value])=>Object.entries(s.option_values??{}).some(([k,v])=>k.toLowerCase()===key&&v===value))))return false;
     }
     unique.add(p.id);return true;
    }).slice(0,2)];
    preview={...preview,products,...(Number.isSafeInteger(data.shop_count)&&data.shop_count>=products.length?{listingCount:data.shop_count}:{})};
    publish(id,preview);
   };
   const reputation=async()=>{
    const {data,error}=await supabase.rpc('wantiss_general_community',{p_market_id:marketId,p_product_id:representative.id,p_offset:0}).abortSignal(signal);
    if(signal.aborted||error||!data||!Number.isSafeInteger(data.seller_rating_count)||data.seller_rating_count<=0||!Number.isFinite(data.seller_rating)||data.seller_rating<1||data.seller_rating>5)return;
    preview={...preview,sellerRating:data.seller_rating,sellerRatingCount:data.seller_rating_count};
    publish(id,preview);
   };
   await Promise.all([storefront().catch(()=>{}),reputation().catch(()=>{})]);
   publish(id,preview);
  }));
 }
 return rows;
}
