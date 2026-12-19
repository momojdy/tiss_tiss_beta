import {useCallback,useLayoutEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {ChannelFeature} from './homeChannelContract';
import {FEATURE_ENTRY_BASELINE} from './featureEntryRegistry';
import {recordDirectoryRecent} from './homeDirectoryModel';

type Preferences={recent:ChannelFeature[];pinned:ChannelFeature[]};
const empty=():Preferences=>({recent:[],pinned:[]});
const known=(id:unknown):id is ChannelFeature=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(FEATURE_ENTRY_BASELINE,id)&&FEATURE_ENTRY_BASELINE[id as ChannelFeature]!=='unavailable';
const decode=(value:unknown):Preferences=>{
 const valid=(raw:unknown,limit:number)=>Array.isArray(raw)?[...new Set(raw.filter(known))].slice(0,limit):[];
 if(!value||typeof value!=='object')return empty();
 const v=value as Partial<Preferences>;return {recent:valid(v.recent,10),pinned:valid(v.pinned,20)};
};
const jobs=new Map<string,Promise<unknown>>();
function queue(key:string,work:()=>Promise<unknown>){
 const job=(jobs.get(key)??Promise.resolve()).catch(()=>undefined).then(work);
 jobs.set(key,job);void job.finally(()=>{if(jobs.get(key)===job)jobs.delete(key);}).catch(()=>undefined);return job;
}
export function useHomeDirectoryPreferences(owner:string|undefined,market:string|undefined){
 const key=owner&&market?'wantiss.home.channels.v1:'+JSON.stringify([owner,market]):undefined;
 const [snapshot,setSnapshot]=useState<{key:string;value:Preferences}>();
 const active=useRef(key);
 useLayoutEffect(()=>{
  active.current=key;
  if(!key)return;
  let live=true;
  void queue(key,async()=>{
   let value=empty();try{const raw=await AsyncStorage.getItem(key);if(raw)value=decode(JSON.parse(raw));}catch{}
   if(live&&active.current===key){const next={key,value};setSnapshot(next);}
  });
  return()=>{live=false;if(active.current===key)active.current=undefined;};
 },[key]);
 const mutate=useCallback((change:(value:Preferences)=>Preferences)=>{
  if(!key||active.current!==key)return;
  void queue(key,async()=>{
   let value=empty();try{const raw=await AsyncStorage.getItem(key);if(raw)value=decode(JSON.parse(raw));}catch{}
   const next={key,value:decode(change(value))};
   await AsyncStorage.setItem(key,JSON.stringify(next.value));
   if(active.current===key){setSnapshot(next);}
  }).catch(()=>undefined);
 },[key]);
 return {
  ready:!!key&&snapshot?.key===key,
  value:snapshot&&snapshot.key===key&&key?snapshot.value:empty(),
  markRecent:(feature:ChannelFeature)=>{if(known(feature))mutate(value=>({...value,recent:recordDirectoryRecent(value.recent,feature)}));},
  toggle:(feature:ChannelFeature)=>{if(known(feature))mutate(value=>({...value,pinned:value.pinned.includes(feature)?value.pinned.filter(id=>id!==feature):[...value.pinned,feature]}));},
  move:(feature:ChannelFeature,direction:-1|1)=>mutate(value=>{const pinned=[...value.pinned],index=pinned.indexOf(feature),target=index+direction;if(index<0||target<0||target>=pinned.length)return value;[pinned[index],pinned[target]]=[pinned[target],pinned[index]];return {...value,pinned};}),
 };
}
