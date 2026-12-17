import { REGISTRY, actorInput, extractSnapshot, idOk, object, refOk, usdMicros, type Adapter, type Platform } from './contract.ts';
type Json = Record<string, unknown>;
export type Rpc = (name:string,args?:Json)=>Promise<unknown>;
export type Transport = (path:string,method?:'GET'|'POST',body?:Json)=>Promise<unknown>;
type Claim = { action:'dispatch'|'poll'|'abort';job_id:string;lease_token:string;attempt_no:number;platform:Platform;source_product_id:string;adapter:Adapter;cost_cap_microusd:number;provider_run_id?:string;provider_build_id?:string };
const terminal = new Set(['SUCCEEDED','FAILED','TIMED-OUT','ABORTED']);
const working = new Set(['READY','RUNNING','TIMING-OUT','ABORTING']);
const uuid = (v:unknown): v is string => typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function claimValid(c:unknown): c is Claim {
  if(!object(c)||!['dispatch','poll','abort'].includes(String(c.action))||!uuid(c.job_id)||!uuid(c.lease_token)||!idOk(c.source_product_id)||!Object.hasOwn(REGISTRY,String(c.adapter)))return false;
  const spec=REGISTRY[c.adapter as Adapter];
  return spec.platform===c.platform&&spec.cap===c.cost_cap_microusd&&c.attempt_no===(c.adapter==='1688_fallback_v1'?2:1)&&(c.action==='dispatch'||(refOk(c.provider_run_id)&&refOk(c.provider_build_id)));
}
function runFrom(value:unknown,c:Claim):Json {
  if(!object(value)||!object(value.data)||!refOk(value.data.id)||!refOk(value.data.buildId)||value.data.actId!==REGISTRY[c.adapter].actor)throw new Error('INVALID_RUN');
  if(c.provider_run_id && (value.data.id!==c.provider_run_id||value.data.buildId!==c.provider_build_id))throw new Error('RUN_MISMATCH');
  return value.data;
}
export async function tick(rpc:Rpc, transport:Transport, builds:Record<Adapter,string>):Promise<string> {
  const claim=await rpc('wantiss_import_worker_claim');
  if(!claim) return 'idle';
  if(object(claim)&&['closed','quarantined'].includes(String(claim.action))) return String(claim.action);
  if(!claimValid(claim)) throw new Error('INVALID_CLAIM');
  const c=claim, base={p_job:c.job_id,p_token:c.lease_token};
  const defer=(uncertain:boolean,code:string)=>rpc('wantiss_import_worker_defer',{...base,p_uncertain:uncertain,p_code:code});
  if(c.action==='dispatch') {
    if(await rpc('wantiss_import_worker_can_dispatch',base)!==true) return 'not_authorized';
    // A single POST, never retried after ambiguous network/application failure.
    try {
      const b=builds[c.adapter];
      const query=new URLSearchParams({build:b,waitForFinish:'0',timeout:'90',maxItems:'1',maxTotalChargeUsd:String(c.cost_cap_microusd/1e6),restartOnError:'false'});
      const run=runFrom(await transport('/acts/'+REGISTRY[c.adapter].actor+'/runs?'+query.toString(),'POST',actorInput(c.adapter,c.source_product_id)),c);
      const recorded=await rpc('wantiss_import_worker_record_run',{...base,p_run:run.id,p_build:run.buildId});
      return recorded===true?'dispatched':'record_unconfirmed';
    } catch { await defer(true,'dispatch_uncertain'); return 'quarantined'; }
  }
  let run:Json;
  try { run=runFrom(await transport('/actor-runs/'+c.provider_run_id),c); }
  catch { await defer(false,'provider_unavailable'); return 'poll_later'; }
  if(working.has(String(run.status))) {
    // Abort is best-effort. Keep polling the SAME run until its actual cost is known.
    if(c.action==='abort'&&['READY','RUNNING'].includes(String(run.status))) {
      try { await transport('/actor-runs/'+c.provider_run_id+'/abort','POST',{}); } catch { /* never redispatch */ }
    }
    await defer(false,'pending'); return 'poll_later';
  }
  if(!terminal.has(String(run.status))) { await defer(true,'cost_unknown'); return 'quarantined'; }
  const cost=usdMicros(run.usageTotalUsd);
  if(cost===null) { await defer(true,'cost_unknown'); return 'quarantined'; }
  let outcome='provider_failed',payload=null;
  if(c.action==='abort'||run.status==='ABORTED') outcome='cancelled';
  else if(run.status==='SUCCEEDED') {
    if(!refOk(run.defaultDatasetId)) outcome='source_invalid';
    else {
      try {
        // Read max two records: one expected; a second ensures ambiguous results fail closed.
        const rows=await transport('/datasets/'+run.defaultDatasetId+'/items?format=json&limit=2');
        if(Array.isArray(rows)&&rows.length===0) outcome='no_result';
        else { payload=extractSnapshot(c.adapter,c,rows); outcome=payload?'success':'source_invalid'; }
      } catch { await defer(false,'provider_unavailable'); return 'poll_later'; }
    }
  }
  // If settlement fails, leave same run recoverable; do not POST to Apify again.
  const result=await rpc('wantiss_import_worker_finish',{...base,p_run:c.provider_run_id,p_actual:cost,p_outcome:outcome,p_payload:payload});
  return typeof result==='string'?result:'settlement_unconfirmed';
}

export async function boundedJson(response:Response,maxBytes:number):Promise<unknown> {
  if(!response.ok||!response.body) throw new Error('HTTP_FAILED');
  const length=Number(response.headers.get('content-length')||0);
  if(length>maxBytes) { await response.body.cancel(); throw new Error('RESPONSE_TOO_LARGE'); }
  const reader=response.body.getReader();let received=0;const chunks:Uint8Array[]=[];
  try {
    while(true){const {done,value}=await reader.read();if(done)break;received+=value.length;if(received>maxBytes)throw new Error('RESPONSE_TOO_LARGE');chunks.push(value);}
  } finally { await reader.cancel().catch(()=>undefined); }
  const bytes=new Uint8Array(received);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function apifyTransport(token:string,fetcher:typeof fetch=fetch):Transport {
  return async(path,method='GET',body)=>{
    if(!/^\/(?:acts\/[A-Za-z0-9]+\/runs\?|actor-runs\/[A-Za-z0-9]+(?:\/abort)?$|datasets\/[A-Za-z0-9]+\/items\?)/.test(path))throw new Error('INVALID_PROVIDER_PATH');
    const response=await fetcher('https://api.apify.com/v2'+path,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
    return boundedJson(response,4*1024*1024);
  };
}
