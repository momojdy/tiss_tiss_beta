// Shop presence is business workspace activity, not merchants' personal presence.
export type GeneralShopThreadSnapshot={
 conversation:{id:string;title:string|null;participant_ids:string[];updated_at:string;feature:'general';ref_id:string|null;business_id:string;customer_id:string;unread_customer:number};
 messages:{id:string;conversation_id:string;sender_id:string;body:string;created_at:string;read_at:string|null;reply_to_id?:string|null;recalled_at?:string|null}[];
 preferences:{pinned:boolean;muted:boolean;cleared_at:string|null;blocked_peer_id:string|null}|null;
 shop_last_active_at:string|null;
 server_now:string;
};
export const SHOP_ONLINE_MS=90_000;
export const SHOP_HEARTBEAT_MS=30_000;

// A bounded request must also finish when the auth/session lookup stalls before fetch.
export async function withShopRequestDeadline<T>(run:(signal:AbortSignal)=>PromiseLike<T>,parent?:AbortSignal,ms=10_000):Promise<T>{
 const controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 let cancel:()=>void=()=>{};
 const deadline=new Promise<never>((_,reject)=>{
  cancel=()=>{controller.abort();reject(new Error('SHOP_REQUEST_CANCELLED'));};
  timer=setTimeout(()=>{controller.abort();reject(new Error('SHOP_REQUEST_TIMEOUT'));},ms);
  if(parent?.aborted)cancel();else parent?.addEventListener('abort',cancel,{once:true});
 });
 try{return await Promise.race([deadline,Promise.resolve().then(()=>{if(controller.signal.aborted)throw new Error('SHOP_REQUEST_CANCELLED');return run(controller.signal);})]);}
 finally{if(timer)clearTimeout(timer);parent?.removeEventListener('abort',cancel);}
}

export function formatMessageLastSeen(value:string,now=Date.now()):string{
 const t=Date.parse(value);
 if(!Number.isFinite(t))return '';
 const minutes=Math.max(0,Math.floor((now-t)/60000));
 if(minutes<1)return 'just now';
 if(minutes<60)return minutes+' minute'+(minutes===1?'':'s')+' ago';
 const hours=Math.floor(minutes/60);
 if(hours<24)return hours+' hour'+(hours===1?'':'s')+' ago';
 const date=new Date(t);
 const yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
 const time=date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
 if(date.toDateString()===yesterday.toDateString())return 'yesterday at '+time;
 return date.toLocaleDateString(undefined,{month:'short',day:'numeric',...(date.getFullYear()!==new Date(now).getFullYear()?{year:'numeric'}:{})})+' at '+time;
}
export function shopPresenceStatus(value:string|null|undefined,now=Date.now()):{online:boolean;label:string}|null{
 if(!value)return null;
 const t=Date.parse(value);
 if(!Number.isFinite(t)||t>now+5000)return null;
 const online=now-t<SHOP_ONLINE_MS;
 return {online,label:online?'Online':'Last seen '+formatMessageLastSeen(value,now)};
}
