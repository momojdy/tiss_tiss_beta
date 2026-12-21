const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),cache=new Map();
const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/lib',file+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>load(name.replace('./','')),m,m.exports);return m.exports;};
const channels=load('footprintChannelModel'),directory=load('homeDirectoryModel'),registry=load('featureEntryRegistry');
const features=directory.directorySections(registry.FEATURE_ENTRY_BASELINE,Object.keys(registry.FEATURE_ENTRY_BASELINE)).flatMap(group=>group.features);
test('all 14 real, eligible feature entries use disjoint history keys',()=>{
 assert.equal(features.length,14);
 for(const f of features){assert.equal(channels.footprintFeature(channels.featureFootprintId(f)),f);assert.equal(channels.isFootprintFeature(f),true);}
 for(const f of ['globiz','streamz','topup','dealz','lutz','sourcingPlus','constructor','categories','favShops','saved'])assert.equal(channels.footprintFeature('feature:'+f),undefined);
 assert.equal(channels.footprintFeature('categories'),undefined);
});
test('existing hub recents are deduped; pins, malformed values and blocked features never become visits',()=>{
 const rows=[{kind:'products',id:'p',viewedAt:12},{kind:'channels',id:'feature:goodies',viewedAt:11},{kind:'channels',id:'saved',viewedAt:5}];
 assert.deepEqual(channels.mergeDirectoryRecents(rows,JSON.stringify({recent:['stayz','stayz','goodies','globiz',null],pinned:['bidz']})),[...rows,{kind:'channels',id:'feature:stayz',viewedAt:null}]);
 assert.deepEqual(channels.mergeDirectoryRecents(rows,'malformed'),rows);
});
test('only the original selected feature and account/market can return to Channels',()=>{
 for(const feature of features){
  const token={scope:'owner-market',feature,stage:'feature'};
  assert.equal(channels.shouldReturnToFootprints(token,'owner-market',feature),true);
  for(const other of features.filter(f=>f!==feature))assert.equal(channels.shouldReturnToFootprints(token,'owner-market',other),false);
  assert.equal(channels.shouldReturnToFootprints(token,'other-market',feature),false);
  assert.equal(channels.shouldReturnToFootprints(token,null,feature),false);
  assert.equal(channels.shouldReturnToFootprints({...token,stage:'resume'},'owner-market',feature),false);
  assert.equal(channels.shouldReturnToFootprints(null,'owner-market',feature),false);
 }
});
test('Channels are removed from visible Footprints, but separate Home actions and legacy records remain compatible',()=>{
 const app=fs.readFileSync(path.join(root,'App.tsx'),'utf8'),home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8'),screen=fs.readFileSync(path.join(root,'src/screens/Main/home/GeneralFootprints.tsx'),'utf8'),host=fs.readFileSync(path.join(root,'src/screens/Main/home/GeneralShopping.tsx'),'utf8');
 for(const f of features)assert.ok(app.includes("setBuyerScreen('"+f+"')"),f+' entry');
 assert.match(screen,/VISIBLE_KINDS:readonly FootprintKind\[\]=\['products','shops','live','articles','videos'\]/);
 assert.doesNotMatch(screen,/footprints-channel-|readChannelFootprints|useHomeDirectoryRegistry/);
 assert.doesNotMatch(host,/<GeneralFootprints initialTab=/);
 assert.doesNotMatch(home,/openGeneral\(\{kind:'footprints',initialTab:'channels'\}\)/);
 assert.match(screen,/height:100/);
});

test('All around only shows detail visits with item-level reopening; General remains in Products',()=>{
 const screen=fs.readFileSync(path.join(root,'src/screens/Main/home/GeneralFootprints.tsx'),'utf8'),store=fs.readFileSync(path.join(root,'src/lib/searchFootprint.ts'),'utf8'),app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');
 const around=load('aroundFootprint');
 assert.deepEqual(around.decodeAroundId(around.makeAroundId('gatherz','event-1','Concert')),{feature:'gatherz',route:'event-1',label:'Concert'});
 assert.equal(around.decodeAroundId('guide:shoes'),undefined);assert.equal(around.decodeAroundId('feature:gatherz'),undefined);
 assert.equal(around.makeAroundId('general','p1','Shoes'),undefined);
 assert.match(screen,/All around/);assert.match(screen,/uniqueAroundItems\(filtered\)/);assert.match(store,/rememberCurrentAroundItem/);
 assert.match(app,/initialEventId=\{/);assert.match(app,/initialItem=\{/);
});
