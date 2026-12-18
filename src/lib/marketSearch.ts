import {supabase} from './supabase';
import type {GeneralProduct} from './generalCommerce';
import {validHomeSearchQuery} from './homeSearch';
import {searchTerms} from './homeSearchEntry';

export type MarketSearchSort='relevance'|'sales'|'newest';
export type MarketSearchFilters={sort:MarketSearchSort;category:string|null;color:string|null;stock:boolean;recent:boolean};
export const DEFAULT_MARKET_FILTERS:MarketSearchFilters={sort:'relevance',category:null,color:null,stock:false,recent:false};
export const MARKET_SEARCH_PAGE=24;
type Mode='suggestions'|'products'|'shops';
export type MarketSearchPage={suggestions:string[];products:GeneralProduct[];categories:string[];colors:string[];has_more:boolean};
const clean=(rows:unknown)=>Array.isArray(rows)?[...new Set(rows.filter((value):value is string=>typeof value==='string'&&!!value.trim()&&value.length<=160))]:[];
export async function readMarketSearch(marketId:string,query:string,signal:AbortSignal,mode:Mode='products',filters:MarketSearchFilters=DEFAULT_MARKET_FILTERS,offset=0):Promise<MarketSearchPage>{
 if(!validHomeSearchQuery(query))throw Error('INVALID_SEARCH');
 const {data,error}=await supabase.rpc('wantiss_market_search_v2',{
  p_market_id:marketId,p_query:query.trim(),p_mode:mode,p_sort:filters.sort,
  p_category:filters.category,p_color:filters.color,p_stock:filters.stock,p_recent:filters.recent,
  p_offset:offset,p_limit:mode==='suggestions'?10:MARKET_SEARCH_PAGE,
 }).abortSignal(signal);
 if(signal.aborted||error||!data||!Array.isArray(data.products)||!Array.isArray(data.suggestions)||!Array.isArray(data.categories)||!Array.isArray(data.colors)||typeof data.has_more!=='boolean')throw error??Error('MARKET_SEARCH_UNAVAILABLE');
 if(data.products.some((p:GeneralProduct)=>!p?.id||!p.business_id||typeof p.title!=='string'||typeof p.merchant_name!=='string'||!Number.isFinite(p.price_minor)||!Array.isArray(p.skus)))throw Error('MARKET_SEARCH_INVALID');
 return {suggestions:searchTerms(data.suggestions),products:data.products,categories:clean(data.categories),colors:clean(data.colors),has_more:data.has_more};
}
/** Preserve the original product spelling and accent only the typed portion. */
export function highlightedSearchParts(term:string,query:string){
 const needles=[...new Set(query.trim().split(/\s+/).filter(Boolean))].sort((a,b)=>b.length-a.length);
 if(!needles.length)return [{text:term,match:false}];
 const escaped=needles.map(t=>t.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'));
 return term.split(new RegExp('('+escaped.join('|')+')','giu')).filter(Boolean).map(text=>({text,match:needles.some(n=>n.toLocaleLowerCase()===text.toLocaleLowerCase())}));
}
