import type {Feature} from '../featurePalette/contract';

export type UnreadSummary = {
  notifications:number; messages:number; notificationOrigins:(Feature | undefined)[]; messageOrigins:(Feature | undefined)[];
};
export const EMPTY_UNREAD:UnreadSummary = {notifications:0,messages:0,notificationOrigins:[],messageOrigins:[]};

/** Keyset pagination avoids the API row limit, including exact full pages. */
export async function collectPages<T extends {id:string}>(read:(after:string|null)=>Promise<{data:T[]|null;error:unknown}>, pageSize=250):Promise<T[]> {
  const rows:T[]=[];
  let after:string|null=null;
  for (;;) {
    const result=await read(after);
    if(result.error)throw result.error;
    if(!Array.isArray(result.data))throw new Error('Unread data unavailable');
    const page=result.data;
    rows.push(...page);
    if(page.length<pageSize)return rows;
    const next=page[page.length-1].id;
    if(next===after)throw new Error('Unread pagination did not advance');
    after=next;
  }
}

/** Latest result wins; invalidate synchronously on auth changes and disposal. */
export function createRequestGate() {
  let generation=0;
  return {begin:()=>++generation, invalidate:()=>{generation++;}, current:(id:number)=>id===generation};
}
