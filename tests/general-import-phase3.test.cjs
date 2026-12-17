const {test}=require('node:test'),assert=require('node:assert/strict');
const contract=()=>import('../supabase/functions/wantiss-import-worker/contract.ts');
const worker=()=>import('../supabase/functions/wantiss-import-worker/worker.ts');
const id='1234567890123', J='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', T='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const run='RunId12345678901', build='BuildId1234567890', dataset='Dataset1234567890';
const builds={taobao_v1:'1.2.3','1688_primary_v1':'1.2.3','1688_fallback_v1':'1.2.3'};
const src={platform:'1688',source_product_id:id};
const claim=(action='dispatch',override={})=>({action,job_id:J,lease_token:T,attempt_no:1,...src,adapter:'1688_primary_v1',cost_cap_microusd:10000,...(action==='dispatch'?{}:{provider_run_id:run,provider_build_id:build}),...override});
const row={offerId:id,title:'示例',titleEn:'Example',imageUrl:'https://cbu01.alicdn.com/demo.png',currency:'CNY',price:12.5,descriptionText:null,descriptionImages:[],skus:[{skuId:'123',price:12.5,stock:0}],descriptionHtml:'<script>bad</script>',supplierLoginId:'private',detailsIncluded:true};
const runData=(override={})=>({data:{id:run,buildId:build,actId:'GBxAaaifG8j9Kx7MB',status:'SUCCEEDED',usageTotalUsd:0.00198,defaultDatasetId:dataset,...override}});
function harness(c,transportFn,overrides={}) {
 const rpcCalls=[],httpCalls=[];
 const rpc=async(name,args)=>{rpcCalls.push([name,args]);if(name in overrides)return overrides[name];if(name.endsWith('_claim'))return c;if(name.endsWith('_can_dispatch'))return true;if(name.endsWith('_finish'))return 'ready';return true;};
 const transport=async(...args)=>{httpCalls.push(args);return transportFn(...args);};
 return {rpc,transport,rpcCalls,httpCalls};
}
test('strict source identity parsing: desktop/mobile/share text; tracking stripped; no external redirect or credentials',async()=>{
 const {parseSupplierLink}=await contract();
 assert.deepEqual(parseSupplierLink('分享 https://item.taobao.com/item.htm?id='+id+'&spm=private'),{platform:'taobao',source_product_id:id});
 assert.deepEqual(parseSupplierLink('https://m.1688.com/offer/'+id+'.html?trackId=private'),src);
 assert.deepEqual(parseSupplierLink('https://detail.tmall.com/item.htm?id='+id),{platform:'taobao',source_product_id:id});
 for(const input of ['http://item.taobao.com/item.htm?id='+id,'https://item.taobao.com.evil.test/item.htm?id='+id,'https://item.taobao.com:444/item.htm?id='+id,'https://x@item.taobao.com/item.htm?id='+id,'https://127.0.0.1/item.htm?id='+id,'https://item.taobao.com/item.htm?id=1&id=2','https://m.tb.cn/short','https://qr.1688.com/short','https://detail.1688.com/offer/abc.html','https://detail.1688.com/offer/1.html https://detail.1688.com/offer/2.html'])assert.throws(()=>parseSupplierLink(input),input);
});
test('registry only emits one canonical ID and exact actor inputs',async()=>{
 const {actorInput,REGISTRY}=await contract();assert.equal(REGISTRY.taobao_v1.cap,10000);assert.equal(REGISTRY['1688_primary_v1'].cap+REGISTRY['1688_fallback_v1'].cap,25000);
 assert.deepEqual(actorInput('taobao_v1',id).products,[id]);assert.deepEqual(actorInput('1688_primary_v1',id).offerIds,[id]);assert.deepEqual(actorInput('1688_fallback_v1',id).productUrls,[id]);assert.throws(()=>actorInput('taobao_v1','https://evil.test'));
});
test('schema fixture preserves exact source facts including missing description and zero stock, strips private fields and job metadata',async()=>{
 const {extractSnapshot}=await contract();const p=extractSnapshot('1688_primary_v1',{...src,lease_token:T},[row]);assert.equal(p.data.descriptionText,null);assert.equal(p.data.skus[0].stock,0);assert.equal(p.data.price,12.5);assert.equal(p.data.supplierLoginId,undefined);assert.equal(p.data.descriptionHtml,undefined);assert.equal(p.lease_token,undefined);
 const tb=extractSnapshot('taobao_v1',{platform:'taobao',source_product_id:id},[{itemId:id,title:'测试',imageUrl:row.imageUrl,currency:'CNY',price:10,originalPrice:20,priceType:'overseas',stockCapped:true,variants:[]}]);assert.equal(tb.data.originalPrice,20);assert.equal(tb.data.stockCapped,true);
 const fb=extractSnapshot('1688_fallback_v1',src,[{productId:id,type:'productDetail',title:'测试',image:row.imageUrl,currency:'CNY',priceMinCny:2,priceTiers:[{minQuantity:3,priceCny:2}]}]);assert.ok(fb);
 for(const rows of [[],[row,row],[{...row,offerId:'1'}],[{...row,currency:'USD'}],[{...row,detailsError:'no'}],[{...row,price:null}],[{...row,imageUrl:null}], [{...row,descriptionText:'X'.repeat(1950000)}]]) assert.equal(extractSnapshot('1688_primary_v1',src,rows),null);
});
test('cost conversion does not fabricate unknown cost or round down',async()=>{
 const {usdMicros}=await contract();assert.equal(usdMicros(0.00198),1980);assert.equal(usdMicros(0),0);assert.equal(usdMicros(0.00000001),1);for(const n of [null,undefined,-1,'0',Infinity,1000])assert.equal(usdMicros(n),null);
});
test('no provider call for disabled/empty claim or refused preflight',async()=>{
 const {tick}=await worker();for(const [c,o] of [[null,{}],[{action:'closed'},{}],[claim(),{wantiss_import_worker_can_dispatch:false}]]){const h=harness(c,()=>{throw Error('unexpected')},o);await tick(h.rpc,h.transport,builds);assert.equal(h.httpCalls.length,0);}
});
test('one bounded asynchronous POST, actor build pin, no URL or credentials in input',async()=>{
 const {tick}=await worker();const h=harness(claim(),()=>runData({status:'RUNNING'}));assert.equal(await tick(h.rpc,h.transport,builds),'dispatched');assert.equal(h.httpCalls.length,1);const [path,method,body]=h.httpCalls[0];assert.match(path,/maxTotalChargeUsd=0.01/);assert.match(path,/restartOnError=false/);assert.match(path,/build=1.2.3/);assert.match(path,/waitForFinish=0/);assert.equal(method,'POST');assert.deepEqual(body.offerIds,[id]);assert.equal(h.rpcCalls.at(-1)[1].p_run,run);
});
test('ambiguous provider POST is quarantined; never retried or released',async()=>{
 const {tick}=await worker();const h=harness(claim(),()=>{throw Error('lost response')});assert.equal(await tick(h.rpc,h.transport,builds),'quarantined');assert.equal(h.httpCalls.length,1);assert.equal(h.rpcCalls.at(-1)[0],'wantiss_import_worker_defer');assert.equal(h.rpcCalls.at(-1)[1].p_uncertain,true);
});
test('poll known run and settle only known actual charge; supplier data remains snapshot envelope',async()=>{
 const {tick}=await worker();const h=harness(claim('poll'),p=>p.includes('/datasets/')?[row]:runData());assert.equal(await tick(h.rpc,h.transport,builds),'ready');assert.equal(h.httpCalls.length,2);const args=h.rpcCalls.at(-1)[1];assert.equal(args.p_actual,1980);assert.equal(args.p_outcome,'success');assert.equal(args.p_payload.source_product_id,id);assert.equal(args.p_payload.job_id,undefined);
});
test('terminal missing cost is quarantined; no guessed zero; wrong run cannot settle',async()=>{
 const {tick}=await worker();for(const result of [runData({usageTotalUsd:null}),runData({id:'WrongId123456789'})]){const h=harness(claim('poll'),()=>result);await tick(h.rpc,h.transport,builds);assert.equal(h.httpCalls.length,1);assert.ok(!h.rpcCalls.some(x=>x[0].endsWith('_finish')));}
});
test('known failure can be settled for DB fallback; abort existing run without additional dispatch',async()=>{
 const {tick}=await worker();let h=harness(claim('poll'),()=>runData({status:'FAILED',usageTotalUsd:0.0005}));await tick(h.rpc,h.transport,builds);assert.equal(h.rpcCalls.at(-1)[1].p_outcome,'provider_failed');assert.equal(h.rpcCalls.at(-1)[1].p_actual,500);
 h=harness(claim('abort'),p=>p.endsWith('/abort')?{}:runData({status:'RUNNING'}));assert.equal(await tick(h.rpc,h.transport,builds),'poll_later');assert.equal(h.httpCalls.length,2);assert.match(h.httpCalls[1][0],/\/abort$/);assert.ok(!h.httpCalls.some(x=>x[0].includes('/acts/')));
});
test('dataset transport failure remains recoverable at the same run',async()=>{
 const {tick}=await worker();const h=harness(claim('poll'),p=>{if(p.includes('/datasets/'))throw Error('503');return runData();});assert.equal(await tick(h.rpc,h.transport,builds),'poll_later');assert.equal(h.rpcCalls.at(-1)[1].p_uncertain,false);
});
test('transport rejects unexpected destination and cannot follow redirects; bounded body',async()=>{
 const {apifyTransport,boundedJson}=await worker();let called=0;
 const t=apifyTransport('not-real-token',async(url,opt)=>{called++;assert.ok(url.startsWith('https://api.apify.com/v2/'));assert.equal(opt.redirect,'error');return new Response('{}');});
 await assert.rejects(()=>t('https://evil.test'));assert.equal(called,0);await t('/actor-runs/'+run);assert.equal(called,1);
 await assert.rejects(()=>boundedJson(new Response('x'.repeat(10)),5));
});
