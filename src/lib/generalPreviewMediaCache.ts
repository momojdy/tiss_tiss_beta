import {getGeneralPreviewMediaBatch,getPublishedGeneralImages} from './generalCommerce';

export type GeneralPreviewPhoto=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
type Entry={photos:GeneralPreviewPhoto[];expires:number};
type Pending={promise:Promise<GeneralPreviewPhoto[]>;resolve:(photos:GeneralPreviewPhoto[])=>void;reject:(error:unknown)=>void};
const readers=new Map<string,PreviewMediaReader>();

// Only signed media, never stock, price, authorization or purchase decisions, is cached.
// All readers are scoped to the authenticated account and active market.
export class PreviewMediaReader{
 private cache=new Map<string,Entry>();
 private pending=new Map<string,Pending>();
 private queue=new Set<string>();
 private flushing=false;
 private timer:ReturnType<typeof setTimeout>|undefined;
 constructor(readonly marketId:string){}
 peek(id:string){const row=this.cache.get(id);return row&&row.expires>Date.now()?row.photos:undefined;}
 async readMany(ids:readonly string[]){
  const rows=await Promise.all([...new Set(ids)].map(async id=>[id,await this.read(id)] as const));
  return Object.fromEntries(rows);
 }
 read(id:string):Promise<GeneralPreviewPhoto[]>{
  const existing=this.peek(id);if(existing)return Promise.resolve(existing);
  const inflight=this.pending.get(id);if(inflight)return inflight.promise;
  let resolve!:Pending['resolve'],reject!:Pending['reject'];
  const promise=new Promise<GeneralPreviewPhoto[]>((yes,no)=>{resolve=yes;reject=no;});
  this.pending.set(id,{promise,resolve,reject});this.queue.add(id);
  if(!this.timer&&!this.flushing)this.timer=setTimeout(()=>void this.flush(),10);
  return promise;
 }
 private async flush(){
  this.timer=undefined;
  if(this.flushing)return;this.flushing=true;
  try{while(this.queue.size){
  const ids=[...this.queue];this.queue.clear();
  // At most two signing requests for each wave, rather than dozens of individual galleries.
  for(let start=0;start<ids.length;start+=60){
   const groups=[ids.slice(start,start+30),ids.slice(start+30,start+60)].filter(group=>group.length);
   await Promise.all(groups.map(async group=>{
    try{
     const result=await getGeneralPreviewMediaBatch(this.marketId,group,2);
     for(const id of group){
      const photos=(result[id]??[]).filter(photo=>!!photo.url);
      this.cache.delete(id);this.cache.set(id,{photos,expires:Date.now()+(photos.length?240000:10000)});
      if(this.cache.size>400)this.cache.delete(this.cache.keys().next().value!);
      this.pending.get(id)?.resolve(photos);this.pending.delete(id);
     }
    }catch(error){
     for(const id of group){this.pending.get(id)?.reject(error);this.pending.delete(id);}
    }
   }));
  }
  }}finally{this.flushing=false;}
 }
}
export function getGeneralPreviewMediaReader(ownerId:string,marketId:string){
 const key=ownerId+':'+marketId;
 const current=readers.get(key);if(current)return current;
 const reader=new PreviewMediaReader(marketId);
 // Never reuse a previous account's signed URLs.
 for(const existing of readers.keys())if(!existing.startsWith(ownerId+':'))readers.delete(existing);
 readers.set(key,reader);
 if(readers.size>4)readers.delete(readers.keys().next().value!);
 return reader;
}
