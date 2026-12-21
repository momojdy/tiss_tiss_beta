const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=f=>fs.readFileSync(f,'utf8');
function compile(file,modules={},extra={}){
 const m={exports:{}},keys=Object.keys(extra);
 new Function('require','module','exports',...keys,ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{assert.ok(id in modules,id);return modules[id]},m,m.exports,...Object.values(extra));
 return m.exports;
}
const model=compile('src/lib/visualSearchLimit.ts');
const format=model.formatSearchCountdown;
test('structured quota rejection carries an exact finite deadline and no invented time',async()=>{
 const at=1700000000000;
 const error=await model.decodeVisualSearchError({context:{status:429,json:async()=>({error:'PHOTO_SEARCH_LIMIT',retry_after_seconds:138})}},()=>at);
 const failure=model.visualSearchFailure(error);
 assert.equal(failure.retryAt,at+138000);
 assert.match(failure.message,/50 photo searches/);
 assert.equal(format(model.remainingSearchSeconds(failure.retryAt,at)),'02:18');
 assert.equal(format(model.remainingSearchSeconds(failure.retryAt,at+137001)),'00:01');
 assert.equal(model.remainingSearchSeconds(failure.retryAt,at+138000),0);
 assert.equal(model.remainingSearchSeconds(failure.retryAt,at+600000),0);
 for(const seconds of [-1,3601,'42',0,NaN]){
  const malformed=await model.decodeVisualSearchError({context:{status:429,json:async()=>({error:'PHOTO_SEARCH_LIMIT',retry_after_seconds:seconds})}},()=>at);
  assert.equal(model.visualSearchFailure(malformed).retryAt,undefined);
 }
 assert.equal(model.visualSearchFailure({context:{status:503}}).message,model.VISUAL_SEARCH_RETRY);
 assert.equal(model.visualSearchFailure(await model.decodeVisualSearchError({context:{status:429,json:async()=>({error:'gateway'})}})).retryAt,undefined);
});
test('HTTP rejection reports retry-after consistently for uploaded and gallery images, before pixel processing',async()=>{
 const actor='11111111-1111-1111-1111-111111111111',market='22222222-2222-2222-2222-222222222222',product='33333333-3333-3333-3333-333333333333',media='44444444-4444-4444-4444-444444444444';
 let handler,calls=[];
 compile('supabase/functions/wantiss-general-visual-search/index.ts',{
  'npm:@supabase/supabase-js@2.117.2':{createClient:()=>({auth:{getUser:async()=>({data:{user:{id:actor}},error:null})},rpc:async(name,args)=>{calls.push({name,args});return {data:null,error:{message:'GENERAL_VISUAL_RATE_LIMIT',details:'138'}}}})},
  './indexMedia.ts':{jpegFingerprint:()=>{throw Error('must not decode denied image');},indexMedia:()=>{throw Error('must not index denied image');}}
 },{Deno:{env:{get:()=> 'test'},serve:fn=>{handler=fn;}}});
 for(const payload of [{market_id:market,image_base64:'AAAA'},{market_id:market,product_id:product,media_id:media}]){
  const res=await handler(new Request('https://example.test/search',{method:'POST',headers:{Authorization:'Bearer mock'},body:JSON.stringify(payload)}));
  assert.equal(res.status,429);assert.equal(res.headers.get('Retry-After'),'138');assert.deepEqual(await res.json(),{error:'PHOTO_SEARCH_LIMIT',retry_after_seconds:138});
 }
 assert.deepEqual(calls.map(x=>x.name),['wantiss_general_visual_upload_permit','wantiss_general_visual_batch']);
 assert.ok(calls.every(x=>x.args.p_actor===actor));
});
test('both result panels use the shared soft countdown and suppress retries during the wait',()=>{
 const home=read('src/screens/Main/home/HomeVisualSearchView.tsx'),capture=read('src/screens/Main/home/HomeSearchCapture.tsx'),gallery=read('src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx'),notice=read('src/screens/Main/home/VisualSearchLimitNotice.tsx');
 for(const panel of [home,gallery])assert.match(panel,/<VisualSearchLimitNotice/);
 assert.match(capture,/remainingSearchSeconds\(quotaUntil.current\)>0/);
 assert.match(gallery,/remainingSearchSeconds\(quotaUntil.current\)>0/);
 assert.match(notice,/remaining>0\?<Text/);assert.doesNotMatch(notice,/fontWeight:'[56789]00'/);
 const copy=compile('src/lib/generalShoppingCopy.ts');
 for(const locale of ['en','fr','ht','es','zh-Hans']){
  assert.match(copy.generalShoppingText('Search again in {time}',locale,{time:'02:18'}),/02:18/);
  assert.match(copy.generalShoppingText(model.PHOTO_SEARCH_LIMIT,locale),/50/);
 }
});
