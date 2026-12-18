import React,{createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {getGeneralCoverBatch,getPublishedGeneralImages} from '../../../lib/generalCommerce';

type Cover=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
type ReadCover=(id:string)=>Promise<Cover|undefined>;
const CoverContext=createContext<ReadCover|undefined>(undefined);
const pageSize=30;

function coverReader(marketId:string):ReadCover{
 const cache=new Map<string,{cover:Cover;expires:number}>();
 const pending=new Map<string,Promise<Cover|undefined>>();
 const queued=new Map<string,(cover:Cover|undefined)=>void>();
 let timer:ReturnType<typeof setTimeout>|undefined;
 const flush=async()=>{
  timer=undefined;
  const requests=[...queued];
  queued.clear();
  for(let start=0;start<requests.length;start+=pageSize){
   const batch=requests.slice(start,start+pageSize);
   try{
    const covers=await getGeneralCoverBatch(marketId,batch.map(([id])=>id));
    for(const [id,resolve] of batch){
     if(covers[id]?.url){
      cache.delete(id);
      cache.set(id,{cover:covers[id],expires:Date.now()+240000});
      if(cache.size>180)cache.delete(cache.keys().next().value!);
     }
     resolve(covers[id]);
     pending.delete(id);
    }
   }catch{
    // Older media deployments still serve the original single-product request.
    for(let offset=0;offset<batch.length;offset+=4){
     await Promise.all(batch.slice(offset,offset+4).map(async([id,resolve])=>{
      const cover=await getPublishedGeneralImages(marketId,id,true).then(rows=>rows[0]).catch(()=>undefined);
      resolve(cover);
      pending.delete(id);
     }));
    }
   }
  }
 };
 return id=>{
  const cached=cache.get(id);
  if(cached&&cached.expires>Date.now())return Promise.resolve(cached.cover);
  const running=pending.get(id);
  if(running)return running;
  const task=new Promise<Cover|undefined>(resolve=>queued.set(id,resolve));
  pending.set(id,task);
  if(!timer)timer=setTimeout(()=>void flush(),16);
  return task;
 };
}

export function GeneralCoverMedia({marketId,ownerId,children}:{marketId:string;ownerId:string;children:ReactNode}){
 const read=useMemo(()=>coverReader(marketId),[marketId,ownerId]);
 return <CoverContext.Provider value={read}>{children}</CoverContext.Provider>;
}

export function useGeneralCover(marketId:string,id:string){
 const read=useContext(CoverContext);
 const [cover,setCover]=useState<{id:string;marketId:string;read:typeof read;value?:Cover}>();
 useEffect(()=>{
  let active=true;
  const request=read?read(id):getPublishedGeneralImages(marketId,id,true).then(rows=>rows[0]);
  request.then(value=>{if(active)setCover({id,marketId,read,value});}).catch(()=>{});
  return()=>{active=false;};
 },[id,marketId,read]);
 return cover?.id===id&&cover.marketId===marketId&&cover.read===read?cover.value:undefined;
}
