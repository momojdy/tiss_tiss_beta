import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import jpeg from 'npm:jpeg-js@0.4.4';
import {fingerprintPixels} from './fingerprint.ts';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
type Media={id:string;path:string;sha256:string;indexed?:boolean};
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
  if(Number(req.headers.get('content-length')||0)>1024)return reply({error:'SIZE'},413);
  const reader=req.body?.getReader();if(!reader)return reply({error:'INPUT'},400);
  let body='',size=0;const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024)return reply({error:'SIZE'},413);body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const input=JSON.parse(body);if(!uuid(input.market_id)||!uuid(input.product_id)||!uuid(input.media_id))return reply({error:'INPUT'},400);
  const args={p_actor:user.id,p_market_id:input.market_id,p_product_id:input.product_id,p_media_id:input.media_id};
  const batch=await db.rpc('wantiss_general_visual_batch',args);
  if(batch.error||!batch.data?.source)return reply({error:'SEARCH_NOT_AVAILABLE'},403);
  const index=async(m:Media)=>{
   if(m.indexed)return;
   const download=await db.storage.from('wantiss-general-draft-media').download(m.path);
   if(download.error||!download.data||download.data.size>5*1024*1024)throw Error('MEDIA');
   const bytes=new Uint8Array(await download.data.arrayBuffer());
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   if(sha!==m.sha256)throw Error('MEDIA_CHANGED');
   const pixels=jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:12,maxMemoryUsageInMB:90});
   const f=fingerprintPixels(pixels.data,pixels.width,pixels.height);
   const stored=await db.rpc('wantiss_general_visual_index',{p_media_id:m.id,p_sha256:m.sha256,p_fingerprint:f.fingerprint,p_red:f.red,p_green:f.green,p_blue:f.blue});
   if(stored.error||stored.data!==true)throw Error('INDEX');
  };
  await index(batch.data.source);
  // Bounded lazy backfill; only actual visible images, with no third-party calls.
  for(const media of (batch.data.candidates as Media[]).slice(0,4)){try{await index(media);}catch{/* the verified source and previously indexed records can still be searched */}}
  const matches=await db.rpc('wantiss_general_visual_matches',args);
  if(matches.error||!Array.isArray(matches.data))return reply({error:'SEARCH_NOT_AVAILABLE'},503);
  return reply({product_ids:matches.data});
 }catch{return reply({error:'SEARCH_NOT_AVAILABLE'},422);}
});
