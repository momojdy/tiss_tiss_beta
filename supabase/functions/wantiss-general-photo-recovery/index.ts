import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {cleanSupplierPhoto,MAX_BYTES,readLimited,supplierImageUrl} from '../wantiss-general-media/image.ts';

// A single source per request keeps decoded pixels and CPU bounded. There is
// no caller-specified actor, storage path, draft or supplier URL.
Deno.serve(async req=>{
 const ticket=req.headers.get('x-repair-ticket');
 if(req.method!=='POST'||!ticket||!/^[a-f0-9]{64}$/.test(ticket))return new Response(null,{status:401});
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  {auth:{persistSession:false,autoRefreshToken:false}});
 const {data:task,error}=await db.rpc('wantiss_general_claim_photo_repair',{p_ticket:ticket});
 if(error||!task)return new Response(null,{status:403});
 const {source,...context}=task;
 let image;
 try{
  const url=supplierImageUrl(source);
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(9000),headers:{Accept:'image/jpeg'}});
  if(!response.ok||Number(response.headers.get('content-length')||0)>MAX_BYTES)return Response.json({error:'FETCH'},{status:422});
  // Only the single-photo worker gets the larger pixel budget.
  image=await cleanSupplierPhoto(await readLimited(response.body,MAX_BYTES),true);
 }catch{return Response.json({error:'DECODE'},{status:422});}
 const {data:m,error:err}=await db.rpc('wantiss_general_media_admit',{...context,p_source_url:source,
  p_operation_key:crypto.randomUUID(),p_bytes:image.clean.length,p_width:image.width,p_height:image.height,p_sha256:image.sha256});
 if(err||!m)return Response.json({error:'ADMIT'},{status:409});
 if(m.state==='ready')return Response.json({duplicate:true});
 const {error:failure}=await db.storage.from('wantiss-general-draft-media').upload(m.object_path,image.clean,{contentType:'image/jpeg',upsert:false});
 const done=await db.rpc('wantiss_general_media_finish',{...context,p_media_id:m.id,p_success:!failure});
 return failure||done.error?Response.json({error:'STORAGE'},{status:409}):Response.json({saved:true});
});
