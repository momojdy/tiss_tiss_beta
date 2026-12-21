import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {isServiceScore} from './messageInteractions';
type RatingState={id:string;viewer:string;score:number|null;ready:boolean;error:boolean};
export function useShopConversationRating(id?:string,viewer?:string,refreshKey?:unknown){
 const instance=useId();
 const [state,setState]=useState<RatingState>();
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const version=useRef(0);
 const scope=useRef({id,viewer});scope.current={id,viewer};
 const refresh=useCallback(async()=>{
  const token=++version.current;
  if(!id||!viewer)return;
  try{
   const {data,error}=await supabase.from('shop_conversation_ratings').select('score').eq('conversation_id',id).maybeSingle();
   if(error)throw error;
   if(token===version.current)setState({id,viewer,score:isServiceScore(data?.score)?data.score:null,ready:true,error:false});
  }catch{if(token===version.current)setState({id,viewer,score:null,ready:false,error:true});}
 },[id,viewer]);
 useEffect(()=>{void refresh();return()=>{version.current++;};},[refresh,refreshKey]);
 useEffect(()=>{
  if(!id||!viewer)return;
  const channel=supabase.channel('shop-service-rating-'+id+'-'+instance).on('postgres_changes',{event:'*',schema:'public',table:'shop_conversation_ratings',filter:'conversation_id=eq.'+id},()=>void refresh()).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[id,viewer,instance,refresh]);
 const rate=async(score:number)=>{
  if(!id||!viewer||!isServiceScore(score)||lock.current)return false;
  lock.current=true;setBusy(true);
  const token=++version.current;
  try{
   const {data,error}=await supabase.rpc('wantiss_rate_shop_conversation',{p_conversation_id:id,p_score:score});
   if(error||data!==score)return false;
   if(scope.current.id===id&&scope.current.viewer===viewer&&token===version.current)setState({id,viewer,score,ready:true,error:false});
   return true;
  }catch{return false;}finally{lock.current=false;setBusy(false);}
 };
 const current=state&&state.id===id&&state.viewer===viewer?state:undefined;
 return {score:current?.score??null,ready:!!current?.ready,error:!!current?.error,busy,rate,refresh};
}
