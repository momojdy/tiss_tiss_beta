import { useLayoutEffect,useRef,useState } from 'react';
import { supabase } from './supabase';
import { checkFeatureEntry,FEATURE_ENTRY_RPC } from './featureEntryRegistry';
import type { HomeFeatureShortcut } from './homeFeatureShortcuts';

/** One uncached server decision per new Home navigation; existing source recovery paths stay separate. */
export function useHomeFeatureEntry(owner:string|undefined,scope:string|undefined,offline:boolean,development:boolean,onDenied:(entry:HomeFeatureShortcut)=>void){
  const [entry,setEntry]=useState<HomeFeatureShortcut|null>(null);
  const pending=useRef<AbortController|null>(null);
  const cancel=()=>{pending.current?.abort();pending.current=null;};
  useLayoutEffect(()=>{setEntry(null);return cancel;},[owner,scope,offline,development]);
  const close=()=>{cancel();setEntry(null);};
  const press=async(target:HomeFeatureShortcut,onOpen:()=>void)=>{
    if(pending.current)return;
    if(!owner||!scope||offline){onDenied(target);return;}
    const controller=new AbortController();pending.current=controller;setEntry(target);
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      const allowed=await Promise.race([
        checkFeatureEntry(owner,target.feature,development,async()=>{
          const {data,error}=await supabase.auth.getSession();
          const session=data.session;
          return error||!session?null:{userId:session.user.id,token:session.access_token};
        },async signal=>{const {data,error}=await supabase.rpc(FEATURE_ENTRY_RPC).abortSignal(signal);return {data,error};},controller.signal),
        new Promise<boolean>(resolve=>{timer=setTimeout(()=>{resolve(false);controller.abort();},8000);}),
      ]);
      if(pending.current!==controller)return;
      setEntry(null);
      if(allowed&&!controller.signal.aborted){onOpen();}
      else onDenied(target);
    }catch{if(pending.current===controller){setEntry(null);onDenied(target);}}
    finally{if(timer!==undefined)clearTimeout(timer);if(pending.current===controller)pending.current=null;}
  };
  return {entry,close,press};
}
