import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import { normalizePlaces, normalizeQuery, type Place } from './places.ts';

const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store' };
const reply = (body: unknown, status = 200, extra: Record<string,string> = {}) => Response.json(body, {status, headers: {...headers, ...extra}});
const cache = new Map<string, {until:number; places:Place[]}>();
const limits = new Map<string, {until:number; count:number}>();
const pending = new Map<string, Promise<Place[]>>();
const MAX_ENTRIES = 500;
function prune<T extends {until:number}>(map:Map<string,T>, now:number) {
  for (const [key,value] of map) if(value.until<=now) map.delete(key);
  while(map.size>=MAX_ENTRIES) map.delete(map.keys().next().value!);
}
async function readBody(req:Request) {
  const reader=req.body?.getReader();
  if(!reader) throw Error('INPUT');
  let size=0, text='';
  const decoder=new TextDecoder();
  try {
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>1024){await reader.cancel();throw Error('INPUT');}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } finally {reader.releaseLock();}
}

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply({error:'METHOD'},405);
  const bearer=req.headers.get('Authorization');
  if(!bearer?.startsWith('Bearer '))return reply({error:'AUTH'},401);
  const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_ANON_KEY'),geoKey=Deno.env.get('GEOAPIFY_API_KEY');
  if(!url||!key||!geoKey)return reply({error:'LOCATION_UNAVAILABLE'},503);
  let query:string|null;
  try{query=normalizeQuery((await readBody(req))?.query);}catch{return reply({error:'INPUT'},400);}
  if(!query)return reply({error:'INPUT'},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  try{
    const {data:{user},error}=await db.auth.getUser(bearer.slice(7));
    if(error||!user||user.is_anonymous)return reply({error:'AUTH'},401);
    const now=Date.now(),cacheKey=query.toLowerCase();
    prune(limits,now);prune(cache,now);
    const hit=cache.get(cacheKey);
    if(hit)return reply({places:hit.places});
    const count=limits.get(user.id)??{until:now+60_000,count:0};
    if(count.count>=24)return reply({error:'RATE_LIMITED'},429,{'Retry-After':'60'});
    count.count++;limits.set(user.id,count);
    let request=pending.get(cacheKey);
    if(!request){
      if(pending.size>=10)return reply({error:'LOCATION_BUSY'},503);
      request=(async()=>{
        const endpoint=new URL('https://api.geoapify.com/v1/geocode/autocomplete');
        endpoint.search=new URLSearchParams({text:query,format:'json',limit:'8',apiKey:geoKey}).toString();
        const response=await fetch(endpoint,{signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
        if(!response.ok)throw Error('PROVIDER');
        const data=await response.json();
        if(!Array.isArray(data?.results))throw Error('PROVIDER');
        const places=normalizePlaces(data.results);
        prune(cache,Date.now());cache.set(cacheKey,{places,until:Date.now()+120_000});
        return places;
      })();
      pending.set(cacheKey,request);
      void request.finally(()=>pending.delete(cacheKey)).catch(()=>undefined);
    }
    return reply({places:await request});
  }catch{return reply({error:'LOCATION_UNAVAILABLE'},503);}
});
