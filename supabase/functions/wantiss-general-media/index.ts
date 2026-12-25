import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {cleanSupplierPhoto,cleanJpeg,MAX_BYTES,readLimited,supplierImageUrl} from './image.ts';
const bucket='wantiss-general-draft-media';
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
// Browser clients send a bearer token and never use cookie credentials here.
const headers={
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
 'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Cache-Control':'no-store',
};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
// A missing or unavailable optional label never blocks an approved photo.
async function reviewedLabels(request:(ids:string[])=>PromiseLike<{data:unknown;error:unknown}>,ids:string[]):Promise<Record<string,unknown>>{
 try{
  if(!ids.length)return {};
  const {data,error}=await request([...new Set(ids)]);
  return !error&&data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:{};
 }catch{return {};}
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 const authorization=req.headers.get('Authorization');
 if(!authorization?.startsWith('Bearer '))return reply({error:'AUTH'},401);
 const api=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!api||!key)return reply({error:'UNAVAILABLE'},503);
 const db=createClient(api,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await db.auth.getUser(authorization.slice(7));
 if(authError||!user)return reply({error:'AUTH'},401);
 if(Number(req.headers.get('content-length')||0)>7*1024*1024)return reply({error:'SIZE'},413);
 try {
  const bytes=await readLimited(req.body,7*1024*1024);
  const input=JSON.parse(new TextDecoder().decode(bytes));
  if(input.action==='buyer_covers'){
   const ids:unknown=input.product_ids;
   if(!uuid(input.market_id)||!Array.isArray(ids)||ids.length<1||ids.length>30||!ids.every(uuid))return reply({error:'INPUT'},400);
   const {data:rows,error}=await db.rpc('wantiss_general_buyer_covers',{p_actor:user.id,p_market_id:input.market_id,p_product_ids:[...new Set(ids)]});
   if(error||!Array.isArray(rows))return reply({error:'NOT_AUTHORIZED'},403);
   if(!rows.length)return reply({covers:{}});
   const {data:signed,error:storageError}=await db.storage.from(bucket).createSignedUrls([...new Set(rows.map(row=>row.path as string))],300);
   if(storageError||!signed)return reply({error:'COVERS_UNAVAILABLE'},503);
   const urls=new Map(signed.map(row=>[row.path,row.signedUrl]));
   const labels=await reviewedLabels(ids=>db.rpc('wantiss_general_buyer_media_text_labels',{p_actor:user.id,p_market_id:input.market_id,p_media_ids:ids}),rows.map(row=>row.id));
   return reply({covers:Object.fromEntries(rows.flatMap(row=>{
    const url=urls.get(row.path);
    return url?[[row.product_id,{id:row.id,width:row.width,height:row.height,url,...(labels[row.id]?{label:labels[row.id]}:{})}]]:[];
   }))});
  }
  if(input.action==='review'||input.action==='buyer'){
   const isReview=input.action==='review';
   if(isReview?!uuid(input.review_id):(!uuid(input.market_id)||!uuid(input.product_id)))return reply({error:'INPUT'},400);
   const {data,error}=await db.rpc(isReview?'wantiss_general_review_media':'wantiss_general_buyer_media',isReview?{p_actor:user.id,p_review_id:input.review_id}:{p_actor:user.id,p_market_id:input.market_id,p_product_id:input.product_id});
   if(error||!Array.isArray(data))return reply({error:'NOT_AUTHORIZED'},403);
   const media=!isReview&&input.cover_only===true?data.slice(0,1):data;
   // Keep authorization and the five-minute expiry; sign an entire gallery in one Storage request.
   if(!media.length)return reply({assets:[]});
   const {data:signed,error:signError}=await db.storage.from(bucket).createSignedUrls([...new Set<string>(media.map(a=>a.path))],300);
   if(signError||!signed)return reply({error:'MEDIA_UNAVAILABLE'},503);
   const urls=new Map(signed.map(row=>[row.path,row.signedUrl]));
   const labels=isReview?{}:await reviewedLabels(ids=>db.rpc('wantiss_general_buyer_media_text_labels',{p_actor:user.id,p_market_id:input.market_id,p_media_ids:ids}),media.map((a:{id:string})=>a.id));
   const assets=media.map((a:{id:string;path:string;width:number;height:number})=>({id:a.id,width:a.width,height:a.height,url:urls.get(a.path)??null,...(labels[a.id]?{label:labels[a.id]}:{})}));
   return reply({assets});
  }
  if(!uuid(input.business_id)||!uuid(input.draft_id))return reply({error:'INPUT'},400);
  const context={p_actor:user.id,p_business_id:input.business_id,p_draft_id:input.draft_id};
  const {data:c,error:ce}=await db.rpc('wantiss_general_media_context',context);
  if(ce||!c)return reply({error:'NOT_AUTHORIZED'},403);
  if(input.action==='list'){
   const assets=await Promise.all(c.assets.map(async (a:{id:string;path:string;width:number;height:number})=>{
    const {data,error}=await db.storage.from(bucket).createSignedUrl(a.path,300);
    return {id:a.id,width:a.width,height:a.height,url:error?null:data?.signedUrl};
   }));
   return reply({assets});
  }
  if(input.action!=='upload'||!uuid(input.operation_key)||!c.rights_confirmed||!['draft','rejected'].includes(c.status))return reply({error:'NOT_ALLOWED'},403);
  const source=typeof input.source_url==='string'?input.source_url:null;
  let raw:Uint8Array;
  if(source){
   if((c.platform===null&&!c.staged_source_upload_enabled)||![...c.gallery,...c.description_images].includes(source))return reply({error:'NOT_SELECTED'},400);
   if(c.platform!==null){
    // Native import photos still require the importer allowance.
    const anon=Deno.env.get('SUPABASE_ANON_KEY');if(!anon)return reply({error:'UNAVAILABLE'},503);
    const client=createClient(api,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:access,error}=await client.rpc('wantiss_import_get_access',{p_business_id:input.business_id});
    if(error||!access?.capability_enabled||!access.platforms?.includes(c.platform)||!access.quota||access.quota.uploads_remaining<1||access.quota.bytes_remaining<1)return reply({error:'IMPORT_PAUSED'},403);
   }
   const url=supplierImageUrl(source);
   const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'image/jpeg'}});
   if(!response.ok||Number(response.headers.get('content-length')||0)>MAX_BYTES)return reply({error:'SOURCE_IMAGE_FAILED'},422);
   raw=await readLimited(response.body,MAX_BYTES);
  }else{
   if(typeof input.jpeg_base64!=='string'||input.jpeg_base64.length>Math.ceil(MAX_BYTES*4/3)+4)return reply({error:'SIZE'},413);
   raw=Uint8Array.from(atob(input.jpeg_base64),x=>x.charCodeAt(0));
  }
  const image=source?await cleanSupplierPhoto(raw):await cleanJpeg(raw);
  const {data:m,error:me}=await db.rpc('wantiss_general_media_admit',{...context,p_operation_key:input.operation_key,p_source_url:source,p_bytes:image.clean.length,p_sha256:image.sha256,p_width:image.width,p_height:image.height});
  if(me||!m)return reply({error:me?.message.match(/^GENERAL_[A-Z_]+$/)?.[0]??'UPLOAD_NOT_ADMITTED'},409);
  if(m.state==='ready')return reply({id:m.id,state:'ready'});
  const finish={...context,p_media_id:m.id};
  const uploaded=await db.storage.from(bucket).upload(m.object_path,image.clean,{contentType:'image/jpeg',upsert:false});
  if(uploaded.error){
   // Do not delete an uncertain object or release bytes if its existence is uncertain.
   const result=await db.rpc('wantiss_general_media_finish',{...finish,p_success:false});
   return reply({error:result.error?'UPLOAD_RECONCILE':'UPLOAD_FAILED'},409);
  }
  const done=await db.rpc('wantiss_general_media_finish',{...finish,p_success:true});
  if(done.error)return reply({error:'UPLOAD_RECONCILE'},409);
  return reply({id:m.id,state:'ready'});
 }catch{return reply({error:'MEDIA_INVALID_OR_UNAVAILABLE'},422);}
});
