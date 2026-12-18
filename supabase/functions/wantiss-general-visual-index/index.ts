import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {indexMedia,type Media} from '../wantiss-general-visual-search/indexMedia.ts';
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response(null,{status:405});
 const token=req.headers.get('x-general-index-token');
 if(!token||!(/^[a-f0-9]{64}$/).test(token))return new Response(null,{status:401});
 const api=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!api||!key)return new Response(null,{status:503});
 const db=createClient(api,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const batch=await db.rpc('wantiss_general_visual_claim',{p_token:token});
 if(batch.error||!Array.isArray(batch.data))return new Response(null,{status:403});
 let indexed=0,failed=0;
 for(const media of batch.data as Media[]){
  let success=false;
  try{await indexMedia(db,media);success=true;indexed++;}catch{failed++;}
  const finished=await db.rpc('wantiss_general_visual_finish',{p_media_id:media.id,p_hash:media.sha256,p_lease_id:media.lease_id,p_success:success});
  if(finished.error)console.warn('visual index: could not finalize lease');
 }
 return Response.json({indexed,failed},{headers:{'Cache-Control':'no-store'}});
});
