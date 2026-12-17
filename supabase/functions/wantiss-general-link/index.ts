import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {parseSupplierLink} from './parse.ts';
const shortHosts=new Set(['m.tb.cn','tb.cn','qr.1688.com','s.1688.com']);
const resp=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
Deno.serve(async req=>{
 if(req.method!=='POST')return resp({error:'METHOD'},405);
 const authorization=req.headers.get('Authorization');
 const api=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY');
 if(!authorization?.startsWith('Bearer ')||!api||!anon)return resp({error:'AUTH'},401);
 const db=createClient(api,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await db.auth.getUser(authorization.slice(7));if(error||!user)return resp({error:'AUTH'},401);
 try{
  if(Number(req.headers.get('content-length')||0)>8192)return resp({error:'INPUT'},413);
  const body=await req.text();if(body.length>8192)return resp({error:'INPUT'},413);
  const {business_id,link}=JSON.parse(body);
  if(typeof link!=='string'||link.length>4096||typeof business_id!=='string')return resp({error:'INPUT'},400);
  const {data:access,error:ae}=await db.rpc('wantiss_import_get_access',{p_business_id:business_id});
  if(ae||!access?.capability_enabled||!access.quota||access.quota.imports_remaining<1)return resp({error:'IMPORT_PAUSED'},403);
  let candidate=link;
  for(let i=0;i<=3;i++){
   try{const source=parseSupplierLink(candidate);return access.platforms.includes(source.platform)?resp(source):resp({error:'PLATFORM'},403);}
   catch(e){if(!(e instanceof Error)||e.message!=='EXPAND_SHARE_LINK')throw e;}
   if(i===3)break;
   const urls=candidate.match(/https?:\/\/[^\s<>"'，。！；）】]+/gi)??[];
   if(urls.length!==1)break;
   const url=new URL(urls[0]);
   if(url.protocol!=='https:'||url.username||url.password||url.port||!shortHosts.has(url.hostname))break;
   const r=await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(4000)});
   const location=r.headers.get('location');
   if(![301,302,303,307,308].includes(r.status)||!location)break;
   candidate=new URL(location,url).href;
   // Next iteration parses canonical IDs without ever fetching the canonical supplier page.
  }
 }catch{/* fail closed */}
 return resp({error:'OPEN_LINK_AND_COPY_FULL_PRODUCT_URL'},422);
});
