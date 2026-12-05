import {useEffect,useState} from 'react';
import NetInfo from '@react-native-community/netinfo';
export type FeatureDataState='loading'|'unavailable'|'offline'|'error';
/** Connectivity only; no connected catalogue or successful inventory fetch is implied. */
export function useFeatureDataState(previewFixtures:boolean){
 const [state,setState]=useState<FeatureDataState>('loading'),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(previewFixtures)return;
  let live=true,observed=false;
  setState('loading');
  const timer=setTimeout(()=>{if(live&&!observed)setState('error');},8000);
  const update=(s:{isConnected:boolean|null;isInternetReachable:boolean|null})=>{if(!live)return;observed=true;clearTimeout(timer);setState(s.isConnected===false||s.isInternetReachable===false?'offline':'unavailable');};
  const unsubscribe=NetInfo.addEventListener(update);
  void NetInfo.fetch().then(s=>{if(!observed)update(s);}).catch(()=>{if(live&&!observed){clearTimeout(timer);setState('error');}});
  return()=>{live=false;clearTimeout(timer);unsubscribe();};
 },[previewFixtures,attempt]);
 return {state,retry:()=>setAttempt(n=>n+1)};
}
export function featureDataMessage(state:FeatureDataState,unavailable:string):string{
 switch(state){case 'loading':return 'Checking connection…';case 'offline':return 'You’re offline. Reconnect to check again.';case 'error':return 'Could not check connection. Try again.';default:return unavailable;}
}
