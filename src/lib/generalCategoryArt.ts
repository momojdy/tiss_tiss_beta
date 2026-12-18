import {useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from './supabase';
import {artKey,nearestCategoryArt,type ArtRef,type GeneralCategory,type taxonomyIndex} from './generalCategoryModel';
type Indexed=ReturnType<typeof taxonomyIndex>;
type ArtRow={id:string;revision:number;jpeg:string};
export function useGeneralCategoryArt(nodes:readonly GeneralCategory[],index:Indexed,owner:string){
 const refs=useMemo(()=>Array.from(new Map(nodes.flatMap(node=>{const ref=nearestCategoryArt(node,index);return ref?[[artKey(ref),ref] as const]:[];})).values()),[nodes,index]);
 const key=JSON.stringify(refs);
 const [snapshot,setSnapshot]=useState<{owner:string;items:Record<string,string>;failed:string}>({owner,items:{},failed:''});
 const [attempt,setAttempt]=useState(0);
 const cache=useRef<{owner:string;items:Record<string,string>}>({owner,items:{}});
 useEffect(()=>{
  let live=true;const controller=new AbortController();
  if(cache.current.owner!==owner)cache.current={owner,items:{}};
  const wanted=JSON.parse(key) as ArtRef[];
  const missing=wanted.filter(ref=>!cache.current.items[artKey(ref)]);
  if(!owner||!missing.length)return;
  (async()=>{
   try{
    for(let i=0;i<missing.length;i+=16){
     const batch=missing.slice(i,i+16);
     const {data,error}=await supabase.rpc('wantiss_general_category_thumbnails',{p_ids:batch.map(ref=>ref.id),p_admin:false}).abortSignal(controller.signal);
     if(!live)return;
     if(error||!Array.isArray(data))throw Error('CATEGORY_ART_UNAVAILABLE');
     const items={...cache.current.items};
     for(const row of data as ArtRow[]){
      const ref=batch.find(x=>x.id===row.id&&x.revision===row.revision);
      if(ref&&typeof row.jpeg==='string'&&row.jpeg.length<=87384&&row.jpeg.startsWith('/9j/'))items[artKey(ref)]='data:image/jpeg;base64,'+row.jpeg;
     }
     const bounded=Object.fromEntries(Object.entries(items).slice(-160));
     cache.current={owner,items:bounded};setSnapshot({owner,items:bounded,failed:''});
    }
   }catch{if(live)setSnapshot({owner,items:cache.current.items,failed:key});}
  })();
  return()=>{live=false;controller.abort();};
 },[key,owner,attempt]);
 const items=snapshot.owner===owner?snapshot.items:{};
 return {uri:(node:GeneralCategory)=>{const selected=nearestCategoryArt(node,index);return selected?items[artKey(selected)]:undefined;},failed:snapshot.owner===owner&&snapshot.failed===key,retry:()=>setAttempt(n=>n+1)};
}
