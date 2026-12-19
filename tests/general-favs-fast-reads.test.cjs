const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function mediaReader(batch){
 const source=ts.transpileModule(read('src/lib/generalPreviewMediaCache.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',source)(()=>({getGeneralPreviewMediaBatch:batch}),mod,mod.exports);
 return mod.exports;
}
test('signed previews coalesce duplicate and overlapping requests, cap batches and cache by account and market',async()=>{
 const calls=[];let active=0,peak=0;
 const {getGeneralPreviewMediaReader}=mediaReader(async(market,ids,max)=>{
  calls.push({market,ids,max});peak=Math.max(peak,++active);
  await new Promise(resolve=>setTimeout(resolve,20));active--;
  return Object.fromEntries(ids.map(id=>[id,[{url:market+'/'+id}]]));
 });
 const reader=getGeneralPreviewMediaReader('buyer','market');
 const ids=Array.from({length:65},(_,i)=>String(i));
 const pending=reader.readMany(ids);
 assert.equal(reader.read('0'),reader.read('0'));
 await new Promise(resolve=>setTimeout(resolve,15));
 const extra=reader.read('extra');
 assert.equal(Object.keys(await pending).length,65);
 await extra;
 assert.equal(peak,2);assert.ok(calls.every(c=>c.ids.length<=30&&c.max===2));
 assert.equal(calls.flatMap(c=>c.ids).length,66);
 const before=calls.length;
 assert.deepEqual(await reader.read('0'),[{url:'market/0'}]);assert.equal(calls.length,before);
 assert.equal(getGeneralPreviewMediaReader('buyer','other').peek('0'),undefined);
 assert.equal(getGeneralPreviewMediaReader('other-buyer','market').peek('0'),undefined);
});
test('failed signing is retriable and not cached as a successful empty response',async()=>{
 let attempt=0;
 const {PreviewMediaReader}=mediaReader(async()=>{if(++attempt===1)throw new Error('offline');return {id:[{url:'signed'}]};});
 const reader=new PreviewMediaReader('market');
 await assert.rejects(reader.read('id'),/offline/);
 assert.equal(reader.peek('id'),undefined);
 assert.deepEqual(await reader.read('id'),[{url:'signed'}]);
});
test('feed first-window commit precedes tail signing and directory reads its embedded cards',()=>{
 const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),api=read('src/lib/generalFavs.ts');
 const head=feed.indexOf("setStatus('ready');firstCommitted=true"),tail=feed.indexOf('await readFavsAssets(marketId,rest,ownerId,controller.signal)');
 assert.ok(head>=0&&tail>head);
 assert.match(feed,/ticket===generation.current&&!controller.signal.aborted/);
 assert.match(api,/cards\?\?await readGeneralProductCards\(market,ids,signal\)/);
 const sql=read('supabase/migrations/20261218201843_wantiss_general_favs_fast_reads.sql');
 assert.match(sql,/revoke all on function public.wantiss_general_buyer_preview_media/);
 assert.match(sql,/grant execute on function public.wantiss_general_buyer_preview_media\([^\n]+to service_role/);
 assert.match(sql,/cardinality\(p_product_ids\) between 1 and 30/);
 assert.match(sql,/p_max_photos between 1 and 2/);
});
