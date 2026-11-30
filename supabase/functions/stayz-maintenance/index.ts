import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key)return new Response('Unavailable',{status:503});
 const db=createClient(url,key,{auth:{persistSession:false}});
 const serviceAuthorized=req.headers.get('Authorization')==='Bearer '+key;
 if(!serviceAuthorized){
  const token=req.headers.get('X-Stayz-Maintenance-Token')??'';
  if(!/^[a-f0-9]{64}$/.test(token))return new Response('Not authorized',{status:401});
  const{data:authorized,error}=await db.rpc('stayz_authorize_maintenance',{p_token:token});
  if(error||authorized!==true)return new Response('Not authorized',{status:401});
 }
 try{
  const{data:refresh,error:refreshError}=await db.rpc('stayz_maintenance_refresh');if(refreshError)throw refreshError;
  const{data:paths,error}=await db.rpc('stayz_claim_abandoned_photos');if(error)throw error;
  const names=(paths??[])as string[];
  if(names.length){const{error:removeError}=await db.storage.from('stayz-review-photos').remove(names);if(removeError)throw removeError;const{error:finishError}=await db.rpc('stayz_finish_photo_cleanup',{p_paths:names});if(finishError)throw finishError}
  return Response.json({removed:names.length,...refresh});
 }catch{return new Response('Maintenance did not finish; retry required',{status:500})}
});
