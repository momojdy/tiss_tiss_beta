import React,{createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {Image as CachedImage} from 'expo-image';
import {getGeneralCoverBatch,getPublishedGeneralImages} from '../../../lib/generalCommerce';

type Cover=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
type ReadCover=((id:string)=>Promise<Cover|undefined>) & {marketId:string;peek:(id:string)=>Cover|undefined;gallery:(id:string)=>Promise<Cover[]>};
const CoverContext=createContext<ReadCover|undefined>(undefined);
const pageSize=30;

function coverReader(marketId:string):ReadCover{
 const cache=new Map<string,{cover:Cover;expires:number}>();
 const galleries=new Map<string,{photos:Cover[];expires:number}>();
 const galleryPending=new Map<string,Promise<Cover[]>>();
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
 const read=(id:string)=>{
  const cached=cache.get(id);
  if(cached&&cached.expires>Date.now())return Promise.resolve(cached.cover);
  const running=pending.get(id);
  if(running)return running;
  const task=new Promise<Cover|undefined>(resolve=>queued.set(id,resolve));
  pending.set(id,task);
  if(!timer)timer=setTimeout(()=>void flush(),16);
  return task;
 };
 const peek=(id:string)=>{const entry=cache.get(id);return entry&&entry.expires>Date.now()?entry.cover:undefined;};
 const gallery=(id:string)=>{
  const existing=galleries.get(id);if(existing&&existing.expires>Date.now())return Promise.resolve(existing.photos);
  const running=galleryPending.get(id);if(running)return running;
  const task=getPublishedGeneralImages(marketId,id).then(photos=>{
   // Reuse the exact already-authorized cover URL so returning to the detail is instant.
   const cover=peek(id);const result=photos.map(photo=>cover?.id===photo.id?cover:photo);
   // The reused cover may expire before the newly signed gallery: cap by its original lease.
   galleries.set(id,{photos:result,expires:Math.min(Date.now()+240000,cover?cache.get(id)?.expires??Infinity:Infinity)});
   if(galleries.size>24)galleries.delete(galleries.keys().next().value!);
   const first=result.slice(0,3).flatMap(photo=>photo.url?[photo.url]:[]);
   if(first.length)void CachedImage.prefetch(first,'memory').catch(()=>{});
   return result;
  }).finally(()=>galleryPending.delete(id));
  galleryPending.set(id,task);return task;
 };
 return Object.assign(read,{marketId,peek,gallery});
}

export function GeneralCoverMedia({marketId,ownerId,children}:{marketId:string;ownerId:string;children:ReactNode}){
 const read=useMemo(()=>coverReader(marketId),[marketId,ownerId]);
 return <CoverContext.Provider value={read}>{children}</CoverContext.Provider>;
}

export function useGeneralCover(marketId:string,id:string){
 const context=useContext(CoverContext);
 const read=context?.marketId===marketId?context:undefined;
 const [cover,setCover]=useState<{id:string;marketId:string;read:typeof read;value?:Cover}>();
 useEffect(()=>{
  let active=true;
  const request=read?read(id):getPublishedGeneralImages(marketId,id,true).then(rows=>rows[0]);
  request.then(value=>{if(active)setCover({id,marketId,read,value});}).catch(()=>{});
  return()=>{active=false;};
 },[id,marketId,read]);
 return read?.peek(id)??(cover?.id===id&&cover.marketId===marketId&&cover.read===read?cover.value:undefined);
}

export function useGeneralGalleryReader(marketId:string){
 const context=useContext(CoverContext);
 const read=context?.marketId===marketId?context:undefined;
 return useMemo(()=>read?.gallery??((id:string)=>getPublishedGeneralImages(marketId,id)),[read,marketId]);
}
