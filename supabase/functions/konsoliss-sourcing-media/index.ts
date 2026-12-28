// Owner-only, endorsed inspection playback. Do not expose the service-role credential or raw bucket access.
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply({error:'Method unavailable'},405);
 try{
  const base=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const auth=req.headers.get('Authorization')??'';
  if(!/^Bearer [^ ]+$/.test(auth))return reply({error:'Authentication required'},401);
  const userHeaders={apikey:anon,Authorization:auth};
  const userResponse=await fetch(base+'/auth/v1/user',{headers:userHeaders,signal:AbortSignal.timeout(8000)});
  if(!userResponse.ok)return reply({error:'Authentication required'},401);
  const uid=(await userResponse.json()).id;if(!uuid(uid))return reply({error:'Authentication required'},401);
  const raw=await req.text();if(raw.length>1024)return reply({error:'Invalid request'},400);
  const {request,finding}=JSON.parse(raw);
  if(!uuid(request)||!uuid(finding))return reply({error:'Invalid request'},400);
  const ownerQuery=new URLSearchParams({select:'id',id:'eq.'+request,customer_id:'eq.'+uid});
  const owner=await fetch(base+'/rest/v1/konsoliss_sourcing_requests?'+ownerQuery,{headers:userHeaders,signal:AbortSignal.timeout(8000)});
  if(!owner.ok||(await owner.json()).length!==1)return reply({error:'Not found'},404);
  const query=new URLSearchParams({select:'object_path',id:'eq.'+finding,request_id:'eq.'+request,status:'eq.published',kind:'eq.video'});
  const response=await fetch(base+'/rest/v1/konsoliss_sourcing_findings?'+query,{headers:userHeaders,signal:AbortSignal.timeout(8000)});
  if(!response.ok)return reply({error:'Not found'},404);
  const rows=await response.json(),path=rows[0]?.object_path;
  if(rows.length!==1||typeof path!=='string'||!new RegExp('^'+request+'/[0-9a-f-]{36}\\.mp4$').test(path))return reply({error:'Not found'},404);
  const signed=await fetch(base+'/storage/v1/object/sign/konsoliss-sourcing-findings/'+path,{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:300}),signal:AbortSignal.timeout(8000)});
  if(!signed.ok)return reply({error:'Video unavailable'},503);
  const value=(await signed.json()).signedURL;
  if(typeof value!=='string')return reply({error:'Video unavailable'},503);
  const parsed=new URL(value.startsWith('/object/sign/')?'/storage/v1'+value:value,base);
  if(parsed.origin!==new URL(base).origin||!parsed.pathname.startsWith('/storage/v1/object/sign/konsoliss-sourcing-findings/'))return reply({error:'Video unavailable'},503);
  return reply({url:parsed.href,expiresIn:300});
 }catch{return reply({error:'Video unavailable'},503);}
});
