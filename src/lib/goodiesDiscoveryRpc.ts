import {supabase} from './supabase';
import type {DiscoveryRpc} from './homeGoodiesDiscovery';
export const goodiesDiscoveryRpc:DiscoveryRpc=async(name,args,signal)=>{
 const {data,error}=await supabase.rpc(name,args).abortSignal(signal);
 return {data,error};
};
