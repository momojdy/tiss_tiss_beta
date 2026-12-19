import {useEffect,useState} from 'react';
import {supabase} from './supabase';
import {decodeFeatureEntryRegistry,FEATURE_ENTRY_RPC,type FeatureEntryRegistry} from './featureEntryRegistry';

type Result={scope:string;status:'loading'|'ready'|'error';registry:FeatureEntryRegistry|null};
export function useHomeDirectoryRegistry(owner:string|undefined,scope:string,enabled:boolean,offline:boolean){
 const [result,setResult]=useState<Result>(),[revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!enabled||!owner||offline){setResult(undefined);return;}
  const controller=new AbortController();
  let active=true;
  setResult({scope,status:'loading',registry:null});
  const timer=setTimeout(()=>{if(active){controller.abort();setResult({scope,status:'error',registry:null});}},8000);
  void(async()=>{
   try{
    const before=await supabase.auth.getSession(),session=before.data.session;
    if(controller.signal.aborted||before.error||session?.user.id!==owner||!session.access_token)throw Error('Session unavailable');
    const {data,error}=await supabase.rpc(FEATURE_ENTRY_RPC).abortSignal(controller.signal);
    const registry=decodeFeatureEntryRegistry(data);
    if(error||!registry||controller.signal.aborted)throw Error('Registry unavailable');
    const after=await supabase.auth.getSession();
    if(after.error||after.data.session?.user.id!==owner||after.data.session.access_token!==session.access_token)throw Error('Session changed');
    if(active&&!controller.signal.aborted)setResult({scope,status:'ready',registry});
   }catch{if(active&&!controller.signal.aborted)setResult({scope,status:'error',registry:null});}
   finally{clearTimeout(timer);}
  })();
  return()=>{active=false;controller.abort();clearTimeout(timer);};
 },[owner,scope,enabled,offline,revision]);
 const current=enabled&&!offline&&result?.scope===scope?result:undefined;
 return {status:offline?'error':current?.status??'loading',registry:current?.registry??null,retry:()=>{setResult(undefined);setRevision(n=>n+1);}} as const;
}
