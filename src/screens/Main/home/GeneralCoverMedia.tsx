import React,{createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {Image as CachedImage} from 'expo-image';
import {getPublishedGeneralImages} from '../../../lib/generalCommerce';

import {getGeneralPreviewMediaReader} from '../../../lib/generalPreviewMediaCache';

type Cover=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
type ReadCover=((id:string)=>Promise<Cover|undefined>) & {marketId:string;peek:(id:string)=>Cover|undefined;previews:(id:string)=>Promise<Cover[]>;peekPreviews:(id:string)=>Cover[]|undefined;gallery:(id:string)=>Promise<Cover[]>};
const CoverContext=createContext<ReadCover|undefined>(undefined);
function coverReader(marketId:string,ownerId:string):ReadCover{
 const previews=getGeneralPreviewMediaReader(ownerId,marketId);
 const galleries=new Map<string,{photos:Cover[];expires:number}>();
 const galleryPending=new Map<string,Promise<Cover[]>>();
 const read=(id:string)=>previews.read(id).then(photos=>photos[0]);
 const peek=(id:string)=>previews.peek(id)?.[0];
 const gallery=(id:string)=>{
  const existing=galleries.get(id);if(existing&&existing.expires>Date.now())return Promise.resolve(existing.photos);
  const running=galleryPending.get(id);if(running)return running;
  const task=getPublishedGeneralImages(marketId,id).then(photos=>{
   const result=photos;
   galleries.set(id,{photos:result,expires:Date.now()+240000});
   if(galleries.size>24)galleries.delete(galleries.keys().next().value!);
   const first=result.slice(0,3).flatMap(photo=>photo.url?[photo.url]:[]);
   if(first.length)void CachedImage.prefetch(first,'memory').catch(()=>{});
   return result;
  }).finally(()=>galleryPending.delete(id));
  galleryPending.set(id,task);return task;
 };
 return Object.assign(read,{marketId,peek,previews:(id:string)=>previews.read(id),peekPreviews:(id:string)=>previews.peek(id),gallery});
}

export function GeneralCoverMedia({marketId,ownerId,children}:{marketId:string;ownerId:string;children:ReactNode}){
 const read=useMemo(()=>coverReader(marketId,ownerId),[marketId,ownerId]);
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

/** The same account/market-scoped batch as cover images, at most two photos.
 * Full galleries are requested only when a shopper interacts with the card. */
export function useGeneralPreviewPhotos(marketId:string,id:string){
 const context=useContext(CoverContext);
 const read=context?.marketId===marketId?context:undefined;
 const [entry,setEntry]=useState<{id:string;marketId:string;read:typeof read;photos:Cover[]}>();
 useEffect(()=>{
  let active=true;
  const request=read?read.previews(id):getPublishedGeneralImages(marketId,id,true);
  request.then(photos=>{if(active)setEntry({id,marketId,read,photos:photos.filter(photo=>!!photo.url)});}).catch(()=>{});
  return()=>{active=false;};
 },[id,marketId,read]);
 return read?.peekPreviews(id)??(entry?.id===id&&entry.marketId===marketId&&entry.read===read?entry.photos:[]);
}
