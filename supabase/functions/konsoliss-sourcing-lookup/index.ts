import {resolveShare} from './share.ts';
import {REGISTRY,actorInput,extractSnapshot,object,refOk,usdMicros,type Snapshot} from './contract.ts';
// Fixed registered actors only. Never fetch a user-supplied URL; never retry a paid POST.
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const manual=(reason:string)=>reply({status:'manual',reason});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function bounded(r:Response,max=4*1024*1024):Promise<unknown>{
 if(!r.ok||!r.body)throw Error('HTTP_FAILED');
 const reader=r.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('TOO_LARGE');chunks.push(value);}}finally{await reader.cancel().catch(()=>undefined);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));
}
function found(s:Snapshot){
 const x=s.data;if(typeof x.title!=='string')return manual('invalid_source');
 const price=typeof x.price==='number'&&x.price>0?String(x.price):typeof x.priceMin==='number'&&x.priceMin>0?String(x.priceMin)+(typeof x.priceMax==='number'&&x.priceMax>x.priceMin?'–'+x.priceMax:''):object(x.priceRange)&&typeof x.priceRange.min==='number'&&x.priceRange.min>0?String(x.priceRange.min)+(typeof x.priceRange.max==='number'&&x.priceRange.max>x.priceRange.min?'–'+x.priceRange.max:''):undefined;
 return reply({status:'found',product:{title:(typeof x.titleEn==='string'&&x.titleEn.trim()?x.titleEn:x.title).slice(0,160),platform:s.platform,source_id:s.source_product_id,currency:'CNY',price}});
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply({error:'Method unavailable'},405);
 try{
  const base=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,auth=req.headers.get('Authorization')??'';
  if(!/^Bearer [^ ]+$/.test(auth))return reply({error:'Authentication required'},401);
  const user=await bounded(await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(8000)}),65536);
  if(!object(user)||!uuid(user.id))return reply({error:'Authentication required'},401);
  const raw=await req.text();if(raw.length>8192)return manual('invalid_link');
  let source;try{source=await resolveShare(JSON.parse(raw).link);}catch{return manual('unsupported_link');}
  const adapter=source.platform==='1688'?'1688_primary_v1':'taobao_v1',spec=REGISTRY[adapter],token=Deno.env.get('APIFY_TOKEN'),build=Deno.env.get(spec.buildEnv);
  // A missing or unpinned configuration must not reserve spend.
  if(!token||!build||!/^\d+\.\d+\.\d+$/.test(build))return manual('not_configured');
  const rpc=async(name:string,args:Record<string,unknown>)=>bounded(await fetch(base+'/rest/v1/rpc/konsoliss_sourcing_lookup_'+name,{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)}));
  const provider=async(path:string,method='GET',body?:unknown)=>bounded(await fetch('https://api.apify.com/v2'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(16000)}));
  const claim=await rpc('claim',{p_user:user.id,p_platform:source.platform,p_source:source.source_product_id});
  if(!object(claim))return manual('unavailable');
  if(claim.action==='cached'&&object(claim.snapshot)&&claim.snapshot.platform===source.platform&&claim.snapshot.source_product_id===source.source_product_id&&object(claim.snapshot.data))return found(claim.snapshot as Snapshot);
  if(claim.action==='manual')return manual(String(claim.reason??'unavailable'));
  if(claim.action==='pending')return reply({status:'pending'});
  if(!uuid(claim.job)||typeof claim.cap!=='number'||!Number.isSafeInteger(claim.cap)||claim.cap<=0||claim.cap>100000)return manual('invalid_claim');
  const job=claim.job,cap=claim.cap;
  const finish=async(run:string|null,status:string,cost:number|null,snapshot:Snapshot|null)=>rpc('finish',{p_job:job,p_run:run,p_status:status,p_actual:cost,p_snapshot:snapshot});
  if(claim.action==='dispatch'){
   try{
    // Only pay-per-event actors have an enforceable per-run price ceiling.
    const meta=await provider('/acts/'+spec.actor);
    if(!object(meta)||!object(meta.data)||!Array.isArray(meta.data.pricingInfos))throw Error('PRICING_UNKNOWN');
    const current=meta.data.pricingInfos.filter(object).filter(p=>typeof p.startedAt==='string'&&Date.parse(p.startedAt)<=Date.now()).sort((a,b)=>Date.parse(String(b.startedAt))-Date.parse(String(a.startedAt)))[0];
    if(!current||current.pricingModel!=='PAY_PER_EVENT'){await finish(null,'failed',0,null);return manual('pricing_unverified');}
    if(await rpc('can_dispatch',{p_job:job})!==true){await finish(null,'failed',0,null);return manual('disabled');}
    const q=new URLSearchParams({build,waitForFinish:'0',timeout:'90',maxItems:'1',maxTotalChargeUsd:String(cap/1e6),restartOnError:'false'});
    const r=await provider('/acts/'+spec.actor+'/runs?'+q,'POST',actorInput(adapter,source.source_product_id));
    if(!object(r)||!object(r.data)||r.data.actId!==spec.actor||!refOk(r.data.id)||!refOk(r.data.buildId))throw Error('RUN_UNCONFIRMED');
    if(await rpc('record',{p_job:job,p_run:r.data.id,p_build:r.data.buildId})!==true)return manual('uncertain');
    return reply({status:'pending'});
   }catch{await finish(null,'uncertain',null,null).catch(()=>undefined);return manual('uncertain');}
  }
  if(claim.action!=='poll'||!refOk(claim.run)||!refOk(claim.build))return manual('invalid_claim');
  const run=claim.run;
  const result=await provider('/actor-runs/'+run);
  if(!object(result)||!object(result.data)||result.data.id!==run||result.data.actId!==spec.actor||result.data.buildId!==claim.build){await finish(run,'uncertain',null,null);return manual('uncertain');}
  const data=result.data,status=String(data.status);
  if(['READY','RUNNING','TIMING-OUT','ABORTING'].includes(status))return reply({status:'pending'});
  const cost=usdMicros(data.usageTotalUsd);
  if(cost===null||cost>cap){await finish(run,'uncertain',cost,null);return manual('cost_unconfirmed');}
  if(status!=='SUCCEEDED'||!refOk(data.defaultDatasetId)){await finish(run,'failed',cost,null);return manual('source_unavailable');}
  const rows=await provider('/datasets/'+data.defaultDatasetId+'/items?format=json&limit=2');
  const snapshot=extractSnapshot(adapter,source,rows);
  if(!snapshot){await finish(run,'failed',cost,null);return manual('source_invalid');}
  return await finish(run,'succeeded',cost,snapshot)===true?found(snapshot):manual('unconfirmed');
 }catch{return manual('unavailable');}
});
