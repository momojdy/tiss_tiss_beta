import {useEffect,useRef} from 'react';
import {AppState} from 'react-native';
import {DISCOVERY_AWAY_MS,discoveryIsStale} from '../../../lib/personalizedDiscovery';

/** Refresh on a genuinely long navigation or background absence, never while scrolling. */
export function useDiscoveryReturn(active:boolean,onReturn:()=>void){
 const left=useRef<number|undefined>(undefined),background=useRef<number|undefined>(undefined),callback=useRef(onReturn);
 useEffect(()=>{callback.current=onReturn;},[onReturn]);
 useEffect(()=>{
  if(!active){left.current??=Date.now();return;}
  const stale=discoveryIsStale(left.current);left.current=undefined;
  if(stale)callback.current();
 },[active]);
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>{
   if(state!=='active'){background.current??=Date.now();return;}
   const stale=discoveryIsStale(background.current);background.current=undefined;
   if(stale&&active)callback.current();
   else if(stale)left.current??=Date.now()-DISCOVERY_AWAY_MS;
  });
  return()=>subscription.remove();
 },[active]);
}
