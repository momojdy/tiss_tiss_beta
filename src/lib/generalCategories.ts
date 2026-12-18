import {useEffect,useMemo,useState} from 'react';
import {supabase} from './supabase';
import type {GeneralProduct} from './generalCommerce';

import {taxonomyIndex,type GeneralCategory} from './generalCategoryModel';
export * from './generalCategoryModel';
export async function readGeneralCategories(marketId:string|null,signal?:AbortSignal){
 const req=supabase.rpc('wantiss_general_categories',{p_market_id:marketId});
 const {data,error}=await (signal?req.abortSignal(signal):req);
 if(error)throw error;
 if(!Array.isArray(data))throw Error('GENERAL_CATEGORIES_UNAVAILABLE');
 return data as GeneralCategory[];
}
export async function readGeneralCategoryProducts(marketId:string,categoryId:string,offset=0){
 const {data,error}=await supabase.rpc('wantiss_general_category_products',{p_market_id:marketId,p_category_id:categoryId,p_offset:offset,p_limit:30});
 if(error)throw error;
 if(!Array.isArray(data))throw Error('GENERAL_CATEGORY_PRODUCTS_UNAVAILABLE');
 return data as GeneralProduct[];
}
// Cache is scoped to the mounted account/market. Never show another account's market counts.
export function useGeneralCategories(marketId:string|null,owner:string){
 const scope=JSON.stringify([owner,marketId]);
 const [revision,setRevision]=useState(0);
 const [result,setResult]=useState<{scope:string;revision:number;rows?:GeneralCategory[];error?:boolean}>({scope,revision:-1});
 useEffect(()=>{
  const controller=new AbortController();let live=true;
  readGeneralCategories(marketId,controller.signal).then(rows=>{if(live)setResult({scope,revision,rows});})
   .catch(()=>{if(live)setResult(previous=>({scope,revision,rows:previous.scope===scope?previous.rows:undefined,error:true}));});
  return()=>{live=false;controller.abort();};
 },[scope,marketId,revision]);
 const visible=result.scope===scope?{...result,loading:result.revision!==revision,error:result.revision===revision&&result.error}:{scope,loading:true,rows:undefined,error:undefined};
 const rows=visible.rows;
 const index=useMemo(()=>taxonomyIndex(rows??[]),[rows]);
 return {...visible,index,retry:()=>setRevision(x=>x+1)};
}
