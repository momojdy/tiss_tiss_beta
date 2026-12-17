import { REGISTRY, type Adapter } from './contract.ts';
import { apifyTransport, boundedJson, tick, type Rpc } from './worker.ts';
const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const constantTimeEqual=(a:string,b:string)=>{let diff=a.length^b.length;for(let i=0;i<b.length;i++)diff|=(a.charCodeAt(i)||0)^b.charCodeAt(i);return diff===0;};
Deno.serve(async req=>{
  if(req.method!=='POST') return json(405,{error:'method_not_allowed'});
  const secret=Deno.env.get('WANTISS_IMPORT_WORKER_SECRET')??'';
  // A service-role key alone is not an invocation token. No consumer credentials accepted.
  if(secret.length<32||!constantTimeEqual(req.headers.get('x-wantiss-import-worker')??'',secret)) return json(401,{error:'unauthorized'});
  const token=Deno.env.get('APIFY_TOKEN')??'',url=Deno.env.get('SUPABASE_URL')??'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
  const builds={} as Record<Adapter,string>;
  for(const adapter of Object.keys(REGISTRY) as Adapter[]) {
    const build=Deno.env.get(REGISTRY[adapter].buildEnv)??'';
    if(!/^\d+\.\d+\.\d+$/.test(build)) return json(503,{error:'build_not_pinned'});
    builds[adapter]=build;
  }
  if(!token||!url||!key) return json(503,{error:'worker_not_configured'});
  const rpc:Rpc=async(name,args={})=>{
    const res=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(12000)});
    return boundedJson(res,262144);
  };
  try{return json(200,{result:await tick(rpc,apifyTransport(token),builds)});}
  catch {return json(503,{error:'worker_unconfirmed'});} // no raw provider response, URLs, tokens or user details in logs.
});
