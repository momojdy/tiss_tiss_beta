/** Decode only trusted HTTP status/structured quota metadata; never invent a reset time. */
export const VISUAL_SEARCH_RETRY='Photo search unavailable. Try again.';
export const VISUAL_SEARCH_RATE_LIMIT='Too many photo searches. Try again later.';
export const PHOTO_SEARCH_LIMIT='You’ve reached your limit of 50 photo searches per hour.';
export type VisualSearchFailure={message:string;retryAt?:number};
export class VisualSearchQuotaError extends Error {
 constructor(readonly retryAt?:number){super(PHOTO_SEARCH_LIMIT);this.name='VisualSearchQuotaError';}
}
export async function decodeVisualSearchError(error:unknown,now=Date.now):Promise<unknown>{
 const context=(error as {context?:{status?:number;json?:()=>Promise<unknown>}}|null)?.context;
 if(context?.status!==429)return error;
 try{
  const body=await context.json?.() as {error?:unknown;retry_after_seconds?:unknown}|undefined;
  if(body?.error==='PHOTO_SEARCH_LIMIT'){
   const seconds=body.retry_after_seconds;
   return new VisualSearchQuotaError(typeof seconds==='number'&&Number.isInteger(seconds)&&seconds>=1&&seconds<=3600?now()+seconds*1000:undefined);
  }
 }catch{/* No reset metadata available; retain the ordinary rate-limit message. */}
 return error;
}
export function visualSearchFailure(error:unknown):VisualSearchFailure{
 if(error instanceof VisualSearchQuotaError)return {message:PHOTO_SEARCH_LIMIT,retryAt:error.retryAt};
 const context=(error as {context?:{status?:number}}|null)?.context;
 return {message:context?.status===429?VISUAL_SEARCH_RATE_LIMIT:VISUAL_SEARCH_RETRY};
}
export function remainingSearchSeconds(retryAt?:number,now=Date.now()):number{
 return retryAt===undefined?0:Math.max(0,Math.ceil((retryAt-now)/1000));
}
export function formatSearchCountdown(seconds:number):string{
 const total=Math.max(0,Math.ceil(seconds));
 return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
}
