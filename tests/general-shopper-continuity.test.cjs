const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function pure(f){const module={exports:{}};new Function('require','module','exports',ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(()=>{throw Error('unexpected runtime dependency');},module,module.exports);return module.exports;}
const link=pure('src/lib/generalShare.ts'),memory=pure('src/lib/homeScrollMemory.ts'),foot=pure('src/lib/footprintModel.ts');
test('native sharing uses exact canonical product/shop IDs, rejects injected routes and malformed links',()=>{
 const id='1877d2ac-299a-4137-93db-b3755def4371';
 for(const kind of ['product','shop']){const url=link.generalShareLink(kind,id);assert.deepEqual(link.parseGeneralShareLink(url),{kind,id});}
 for(const url of ['https://wantiss.com/general/product/'+id,'wantiss://general/product/'+id+'?payment=1','wantiss://general/shop/nope','wantiss://general/checkout/'+id,'wantiss://general/product/'+id+'/extra'])assert.equal(link.parseGeneralShareLink(url),null);
 assert.throws(()=>link.generalShareLink('product','invalid'));
});
test('durable home offsets seed independently by channel and preserve the target while pages grow',()=>{
 const updates=[],frames=new Map(),moves=[];let n=0;
 const state=memory.createHomeScrollMemory({forYou:900,favs:300},value=>updates.push(value));
 const activate=(channel,scope='a')=>memory.createHomeScrollActivation(state,scope,channel,y=>moves.push(y),fn=>{const k=++n;frames.set(k,fn);return()=>frames.delete(k);},true);
 const tick=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());};
 const a=activate('forYou');a.layout(400);a.content(600);tick();assert.equal(moves.at(-1),200);
 a.scroll(200);assert.equal(updates.length,0);a.content(1400);tick();assert.equal(moves.at(-1),900);tick();
 a.scroll(920);assert.equal(updates.at(-1).forYou,920);a.dispose();
 const b=activate('favs');b.layout(400);b.content(1000);tick();assert.equal(moves.at(-1),300);b.dispose();
 const c=activate('favs','b');c.layout(400);c.content(1000);tick();assert.equal(moves.at(-1),0);c.dispose();
});
test('footprint identity and media records stay distinct, capped and removable',()=>{
 let rows=[];rows=foot.recordFootprint(rows,'products','same',1);rows=foot.recordFootprint(rows,'shops','same',2);rows=foot.recordFootprint(rows,'articles','guide:shoes',3);rows=foot.recordFootprint(rows,'videos','moment:video-id',4);
 assert.equal(rows.length,4);assert.equal(foot.removeFootprintRecords(rows,'products').length,3);
 for(let i=0;i<130;i++)rows=foot.recordFootprint(rows,'products','p'+i,10+i);
 assert.equal(rows.filter(x=>x.kind==='products').length,100);assert.equal(rows.filter(x=>x.kind==='videos').length,1);
});
test('new functionality is attached to canonical routes and services without a parallel checkout',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx'),app=read('App.tsx'),home=read('src/screens/Main/mainHomeScreen.tsx'),footprint=read('src/screens/Main/home/GeneralFootprints.tsx'),sql=read('supabase/migrations/20261219120430_wantiss_general_shopper_continuity.sql');
 for(const id of ['GeneralComparisonScreen','GeneralWatchScreen','GeneralSavedManage','GeneralHiddenScreen','addSavedGeneralCart','visibleRecommendations','storeContinuity'])assert.ok(host.includes(id),id);
 assert.match(app,/parseGeneralShareLink\(url\)/);assert.match(home,/kind:link.kind==='product'\?'directProduct':'shop'/);assert.match(footprint,/openVideoFootprint\(item.entry.id.slice\(7\)\)/);
 for(const name of ['general_shopper_history','general_hidden_products','general_product_watches','general_price_observations'])assert.match(sql,new RegExp('alter table wantiss_import_private\\.'+name+' enable row level security'));
 assert.match(sql,/current_price\.promotion_id/);assert.match(sql,/all_target then return public.wantiss_general_cart/);assert.match(sql,/return public.wantiss_general_cart_change/);
 assert.match(sql,/s\.source_product_id=a\.source_product_id/);assert.match(sql,/c\.business_id<>a\.business_id/);assert.doesNotMatch(sql,/update wantiss_import_private\.settings/);
});
test('authorized functional changes can be reversed to byte-exact preexisting approved sources',()=>{
 const manifest=JSON.parse(read('docs/homepage/WTX_DEC19_SHOPPER_CONTINUITY.json'));
 const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 for(const [file,r] of Object.entries(manifest.files)){
  const {restoreMobileSession,restoreLocalization}=require('./restore-main-appearance.cjs');
  let bytes=Buffer.from(restoreLocalization(file,restoreMobileSession(file,read(file))));assert.equal(blob(bytes),r.after,file);
  for(const [offset,length,prior] of [...r.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(prior),bytes.subarray(offset+length)]);
  assert.equal(blob(bytes),r.before,file);
 }
});
