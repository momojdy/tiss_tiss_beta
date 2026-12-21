// A fresh server-ranked ID snapshot per discovery visit; page hydration rechecks visibility.
import {supabase} from './supabase';
import {generalOperationId,readGeneralProductCards,type GeneralProduct} from './generalCommerce';
export const DISCOVERY_AWAY_MS=10*60_000;
export const DISCOVERY_PAGE_SIZE=30;
export const newDiscoverySeed=()=>({seed:generalOperationId(),anchor:new Date().toISOString()});
export type DiscoverySeed=ReturnType<typeof newDiscoverySeed>;
export function discoveryIsStale(leftAt:number|undefined,now=Date.now()){
 return leftAt!==undefined&&(now-leftAt>=DISCOVERY_AWAY_MS||now<leftAt);
}
export async function discoveryIds(marketId:string,categoryId?:string,signal?:AbortSignal):Promise<string[]>{
 const request=supabase.rpc('wantiss_general_discovery_ids',{p_market_id:marketId,p_seed:generalOperationId(),p_category_id:categoryId??null});
 const {data,error}=await (signal?request.abortSignal(signal):request);
 if(error||!Array.isArray(data))throw error??Error('DISCOVERY_UNAVAILABLE');
 return [...new Set<string>(data.filter((id:unknown):id is string=>typeof id==='string'))];
}
export async function discoveryPage(marketId:string,ids:readonly string[],offset=0,signal?:AbortSignal):Promise<{rows:GeneralProduct[];next:number;more:boolean}>{
 // Skip invalidated whole pages, but never mutate or re-rank the active ID snapshot.
 let next=offset;
 while(next<ids.length){
  const slice=ids.slice(next,next+DISCOVERY_PAGE_SIZE);
  next+=slice.length;
  const cards=await readGeneralProductCards(marketId,slice,signal);
  const byId=new Map(cards.map(row=>[row.id,row]));
  const rows=slice.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]);
  if(rows.length)return {rows,next,more:next<ids.length};
 }
 return {rows:[],next,more:false};
}
export async function freshDiscovery(marketId:string,categoryId?:string,signal?:AbortSignal){
 const ids=await discoveryIds(marketId,categoryId,signal);
 return {...await discoveryPage(marketId,ids,0,signal),ids};
}
