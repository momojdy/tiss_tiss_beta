import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
async function body(req:Request){
 const stream=req.body?.getReader();if(!stream)throw Error('INPUT');
 const decoder=new TextDecoder();let size=0,text='';
 try{
  while(true){const {value,done}=await stream.read();if(done)break;if(!value)continue;size+=value.byteLength;if(size>4096){await stream.cancel();throw Error('SIZE');}text+=decoder.decode(value,{stream:true});}
  return JSON.parse(text+decoder.decode());
 }finally{stream.releaseLock();}
}
// A missing or unavailable optional label never blocks an approved photo.
async function reviewedLabels(request:(ids:string[])=>PromiseLike<{data:unknown;error:unknown}>,ids:string[]):Promise<Record<string,unknown>>{
 try{
  if(!ids.length)return {};
  const {data,error}=await request([...new Set(ids)]);
  return !error&&data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:{};
 }catch{return {};}
}
Deno.serve(async request=>{
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply({error:'METHOD'},405);
 const bearer=request.headers.get('Authorization');
 if(!bearer?.startsWith('Bearer '))return reply({error:'AUTH'},401);
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key)return reply({error:'UNAVAILABLE'},503);
 let input;
 try{input=await body(request);}catch{return reply({error:'INPUT'},400);}
 const ids=input?.product_ids,max=input?.max_photos;
 if(!uuid(input?.market_id)||!Array.isArray(ids)||ids.length<1||ids.length>30||!ids.every(uuid)||(max!==1&&max!==2))return reply({error:'INPUT'},400);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:{user},error:authError}=await db.auth.getUser(bearer.slice(7));
  if(authError||!user||user.is_anonymous)return reply({error:'AUTH'},401);
  const {data:rows,error}=await db.rpc('wantiss_general_buyer_preview_media',{p_actor:user.id,p_market_id:input.market_id,p_product_ids:[...new Set(ids)],p_max_photos:max});
  if(error||!Array.isArray(rows))return reply({error:'MEDIA_UNAVAILABLE'},503);
  if(!rows.length)return reply({photos:{}});
  const {data:signed,error:signError}=await db.storage.from('wantiss-general-draft-media').createSignedUrls([...new Set<string>(rows.map(r=>r.path))],300);
  if(signError||!signed)return reply({error:'MEDIA_UNAVAILABLE'},503);
  const signedByPath=new Map(signed.map(r=>[r.path,r.signedUrl]));
  const labels=await reviewedLabels(ids=>db.rpc('wantiss_general_buyer_media_text_labels',{p_actor:user.id,p_market_id:input.market_id,p_media_ids:ids}),rows.map(row=>row.id));
  const photos:Record<string,{id:string;width:number;height:number;url:string;label?:unknown}[]>={};
  for(const row of rows.sort((a,b)=>a.photo_position-b.photo_position||String(a.id).localeCompare(String(b.id)))){
   const photoUrl=signedByPath.get(row.path);if(!photoUrl)continue;
   (photos[row.product_id]??=[]).push({id:row.id,width:row.width,height:row.height,url:photoUrl,...(labels[row.id]?{label:labels[row.id]}:{})});
  }
  return reply({photos});
 }catch{return reply({error:'MEDIA_UNAVAILABLE'},503);}
});
