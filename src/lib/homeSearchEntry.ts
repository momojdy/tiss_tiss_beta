import {useCallback,useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from './supabase';
import {validHomeSearchQuery} from './homeSearch';
import type {GeneralProduct} from './generalCommerce';

export const SEARCH_METRICS=['popular','best_selling','most_saved','top_rated','repeat_purchases','newest','top_shops'] as const;
export type SearchMetric=typeof SEARCH_METRICS[number];
export type SearchDepartment={id:string;name_en:string;name_fr:string|null;name_ht:string|null};
export type SearchRank={rank:number;product:GeneralProduct};
export type SearchDiscovery={basis:Exclude<SearchMetric,'popular'>;tabs:SearchDepartment[];suggestions:string[];entries:SearchRank[];has_more:boolean;has_more_suggestions:boolean};
export const SEARCH_BOARD_LIMIT=18;
export function searchTerms(values:readonly unknown[]){
 const seen=new Set<string>();
 return values.flatMap(value=>{
  if(typeof value!=='string')return [];
  const term=value.trim().split(/\s+/).slice(0,8).join(' ');
  const bounded=Array.from(term).slice(0,96).join('').trim(),key=bounded.toLocaleLowerCase();
  if(!validHomeSearchQuery(bounded)||seen.has(key))return [];
  seen.add(key);return [bounded];
 });
}
export async function readSearchDiscovery(marketId:string,department:string|null,metric:SearchMetric,offset:number,suggestionOffset:number,signal:AbortSignal,limit=SEARCH_BOARD_LIMIT){
 const {data,error}=await supabase.rpc('wantiss_general_search_entry_discovery',{p_market_id:marketId,p_department_id:department,p_metric:metric,p_offset:offset,p_limit:limit,p_suggestion_offset:suggestionOffset}).abortSignal(signal);
 if(error||!data||!Array.isArray(data.entries)||!Array.isArray(data.tabs)||!Array.isArray(data.suggestions)||!SEARCH_METRICS.slice(1).some(m=>m===data.basis))throw error??Error('SEARCH_DISCOVERY_UNAVAILABLE');
 return {...data,suggestions:searchTerms(data.suggestions)} as SearchDiscovery;
}

export type SearchPhoto={id:string;jpeg:string;at:number};
const MAX_PHOTO_LENGTH=340000;
export const validSearchPhoto=(value:unknown):value is SearchPhoto=>{
 if(!value||typeof value!=='object')return false;
 const x=value as SearchPhoto;
 return typeof x.id==='string'&&Number.isFinite(x.at)&&typeof x.jpeg==='string'&&x.jpeg.length<=MAX_PHOTO_LENGTH&&x.jpeg.startsWith('/9j/')&&/^[A-Za-z0-9+/]+={0,2}$/.test(x.jpeg);
};
function decodePhotos(raw:string|null):SearchPhoto[]{
 try{const x=JSON.parse(raw??'[]');return Array.isArray(x)?x.filter(validSearchPhoto).slice(0,5):[];}catch{return [];}
}
/** Reusable photo-search thumbnails stay private on the device. Never send
 * history to a recommendation endpoint; only submit a selected image to visual search. */
export function useHomeSearchPhotos(owner?:string){
 const key=owner?'@wantiss/home-search-photos/v1/'+owner:null;
 const [saved,setSaved]=useState<{key:string;photos:SearchPhoto[]}>();
 const writes=useRef(Promise.resolve());
 useEffect(()=>{
  if(!key)return;
  let active=true;
  void writes.current.then(()=>AsyncStorage.getItem(key)).then(raw=>{if(active)setSaved({key,photos:decodePhotos(raw)});}).catch(()=>{if(active)setSaved({key,photos:[]});});
  return()=>{active=false;};
 },[key]);
 const update=useCallback((operation:(photos:SearchPhoto[])=>SearchPhoto[])=>{
  if(!key)return;
  writes.current=writes.current.then(async()=>{
   const photos=operation(decodePhotos(await AsyncStorage.getItem(key))).slice(0,5);
   if(photos.length)await AsyncStorage.setItem(key,JSON.stringify(photos));else await AsyncStorage.removeItem(key);
   setSaved(old=>old?.key===key?{key,photos}:old);
  }).catch(()=>{});
 },[key]);
 const remember=useCallback((jpeg:string)=>{
  const photo={id:Date.now().toString(36)+Math.random().toString(36).slice(2,10),at:Date.now(),jpeg};
  if(validSearchPhoto(photo))update(old=>[photo,...old.filter(x=>x.jpeg!==jpeg)]);
 },[update]);
 const clear=useCallback(()=>update(()=>[]),[update]);
 const remove=useCallback((id:string)=>update(old=>old.filter(p=>p.id!==id)),[update]);
 return {photos:saved?.key===key?saved.photos:[],remember,clear,remove};
}

export async function sendSearchFeedback(owner:string,operation:string,subject:string,message:string){
 const {data,error}=await supabase.auth.getUser();
 if(error||data.user?.id!==owner)throw Error('SEARCH_AUTH_REQUIRED');
 const user=data.user;
 const text=message.trim();
 if(text.length<3||text.length>1000)throw Error('SEARCH_FEEDBACK_INVALID');
 const inserted=await supabase.from('settings_support_requests').insert({id:operation,user_id:user.id,email:user.email??'',subject:'[Search] '+subject.trim().slice(0,100),message:text}).select('id,ticket_code').single();
 if(!inserted.error&&inserted.data?.ticket_code)return String(inserted.data.ticket_code);
 const existing=await supabase.from('settings_support_requests').select('id,ticket_code').eq('id',operation).eq('user_id',user.id).maybeSingle();
 if(existing.error||!existing.data?.ticket_code)throw Error('SEARCH_FEEDBACK_UNAVAILABLE');
 return String(existing.data.ticket_code);
}
