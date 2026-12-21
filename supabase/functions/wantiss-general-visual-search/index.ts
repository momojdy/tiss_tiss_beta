import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {indexMedia,jpegFingerprint} from './indexMedia.ts';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body:unknown,status=200,extra:Record<string,string>={})=>Response.json(body,{status,headers:{...headers,...extra}});
function searchUnavailable(error?:{message:string;details?:string}|null){
 if(error?.message!=='GENERAL_VISUAL_RATE_LIMIT')return reply({error:'SEARCH_NOT_AVAILABLE'},403);
 const seconds=Number(error.details);
 if(!Number.isInteger(seconds)||seconds<1||seconds>3600)return reply({error:'PHOTO_SEARCH_LIMIT'},429);
 return reply({error:'PHOTO_SEARCH_LIMIT',retry_after_seconds:seconds},429,{'Retry-After':String(seconds),'Access-Control-Expose-Headers':'Retry-After'});
}
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 const bearer=req.headers.get('Authorization');
 if(!bearer?.startsWith('Bearer '))return reply({error:'AUTH'},401);
 const api=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!api||!key)return reply({error:'UNAVAILABLE'},503);
 const db=createClient(api,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await db.auth.getUser(bearer.slice(7));
 if(error||!user)return reply({error:'AUTH'},401);
 try{
  if(Number(req.headers.get('content-length')||0)>720000)return reply({error:'SIZE'},413);
  const reader=req.body?.getReader();if(!reader)return reply({error:'INPUT'},400);
  let body='',size=0;const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>720000)return reply({error:'SIZE'},413);body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const input=JSON.parse(body);if(!uuid(input.market_id))return reply({error:'INPUT'},400);
  if(typeof input.image_base64==='string'){
   if(input.product_id!==undefined&&!uuid(input.product_id))return reply({error:'INPUT'},400);
   if(input.image_base64.length>700000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(input.image_base64))return reply({error:'SIZE'},413);
   const permit=await db.rpc('wantiss_general_visual_upload_permit',{p_actor:user.id,p_market_id:input.market_id});
   if(permit.error||permit.data!==true)return searchUnavailable(permit.error);
   const bytes=Uint8Array.from(atob(input.image_base64),c=>c.charCodeAt(0));
   const f=jpegFingerprint(bytes,true);
   // The query photo stays in memory and is not stored or sent to a third party.
   const result=await db.rpc('wantiss_general_visual_query',{p_actor:user.id,p_market_id:input.market_id,p_fingerprint:f.fingerprint,p_red:f.red,p_green:f.green,p_blue:f.blue,p_product_id:input.product_id??null});
   if(result.error)return searchUnavailable(result.error);
   return reply(result.data);
  }
  if(!uuid(input.product_id)||!(input.media_id===undefined||uuid(input.media_id)))return reply({error:'INPUT'},400);
  // Cart may request the first published gallery photo, never an arbitrary storage path.
  let mediaId=input.media_id;
  if(!mediaId){
   const cover=await db.rpc('wantiss_general_visual_cover',{p_actor:user.id,p_market_id:input.market_id,p_product_id:input.product_id});
   if(cover.error||!uuid(cover.data))return reply({error:'SEARCH_NOT_AVAILABLE'},403);
   mediaId=cover.data;
  }
  const args={p_actor:user.id,p_market_id:input.market_id,p_product_id:input.product_id,p_media_id:mediaId};
  const batch=await db.rpc('wantiss_general_visual_batch',args);
  if(batch.error||!batch.data?.source)return searchUnavailable(batch.error);
  await indexMedia(db,batch.data.source);
  const matches=await db.rpc('wantiss_general_visual_source_results',args);
  if(matches.error||!Array.isArray(matches.data?.product_ids))return reply({error:'SEARCH_NOT_AVAILABLE'},503);
  return reply(matches.data);
 }catch{return reply({error:'SEARCH_NOT_AVAILABLE'},422);}
});
