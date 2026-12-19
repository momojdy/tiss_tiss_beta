const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),cache=new Map();
const load=file=>{const resolved=path.join(root,'src/lib',file+'.ts');if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);new Function('require','module','exports',ts.transpileModule(fs.readFileSync(resolved,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>load(name.replace('./','')),m,m.exports);return m.exports;};
const pull=load('homePullPolicy'),model=load('homeDirectoryModel'),registry=load('featureEntryRegistry');
test('two pull thresholds release exclusively into refresh or hub and reversing cancels',()=>{
 for(const [d,stage,action] of [[0,'idle','none'],[10,'pulling','none'],[63,'pulling','none'],[64,'refreshArmed','refresh'],[143,'refreshArmed','refresh'],[144,'hubHint','refresh'],[239,'hubHint','refresh'],[240,'hubArmed','hub'],[400,'hubArmed','hub']]){
  assert.equal(pull.homePullStage(d),stage);assert.equal(pull.homePullAction(d,true),action);assert.equal(pull.homePullAction(d,false),'none');
 }
 assert.equal(pull.homePullAction(30,true),'none');assert.equal(pull.homePullAction(NaN,true),'none');assert.equal(pull.homePullReveal(1000),600);
});
test('pull claims only a single downward predominantly vertical contact starting at top',()=>{
 for(const [dx,dy,touches,offset,enabled,expected] of [[0,0,1,0,true,'wait'],[1,11,1,0,true,'claim'],[24,4,1,0,true,'reject'],[15,11,1,0,true,'reject'],[0,-12,1,0,true,'reject'],[0,20,2,0,true,'reject'],[0,20,1,100,true,'reject'],[0,20,1,0,false,'reject'],[0,20,1,Infinity,true,'reject'],[0,20,1,-10,true,'claim']])assert.equal(pull.homePullIntent(dx,dy,touches,offset,enabled),expected);
});
test('directory lists only permitted canonical callbacks and never widens server compatibility',()=>{
 const available=Object.keys(registry.FEATURE_ENTRY_BASELINE);
 assert.deepEqual(model.directorySections(null,available),[]);
 const sections=model.directorySections(registry.FEATURE_ENTRY_BASELINE,available);
 const ids=sections.flatMap(g=>g.features);
 assert.equal(ids.length,14);assert.equal(new Set(ids).size,14);
 for(const id of ids)assert.notEqual(registry.FEATURE_ENTRY_BASELINE[id],'unavailable');
 assert.deepEqual(model.directorySections({...registry.FEATURE_ENTRY_BASELINE,goodies:'unavailable'},['goodies']),[]);
 assert.deepEqual(model.directorySections(registry.FEATURE_ENTRY_BASELINE,['goodies']).flatMap(g=>g.features),['goodies']);
 assert.equal(sections.flatMap(g=>g.sections).length,7);
});
test('active directory anchor follows sticky offset and chooses final section at bottom',()=>{
 const points=[{id:'discover',y:80},{id:'logistics',y:320},{id:'travel',y:640}];
 assert.equal(model.activeDirectorySection(0,800,300,points,70),'discover');
 assert.equal(model.activeDirectorySection(250,1000,300,points,70),'logistics');
 assert.equal(model.activeDirectorySection(499,800,300,points,70),'travel');
 assert.equal(model.activeDirectorySection(0,800,300,[],70),undefined);
});
test('recents are deduplicated, bounded and stable; locale strings provided for all supported locales',()=>{
 assert.deepEqual(model.recordDirectoryRecent(['goodies','bidz','woulib'],'bidz'),['bidz','goodies','woulib']);
 assert.equal(model.recordDirectoryRecent(Array.from({length:20},(_,i)=>'x'+i),'goodies').length,10);
 for(const locale of ['en','fr','ht','es','zh-Hans'])for(const label of Object.values(model.directoryCopy(locale)))assert.ok(typeof label==='string'&&label.trim());
});
test('quick access fills sparse history only with real eligible channels and never labels suggestions as recents',()=>{
 const suggested=['goodies','woulib','services','konsoliss','stayz','flyz'];
 assert.deepEqual(model.directoryShortcuts(['goodies'],suggested),{usesHistory:false,features:suggested});
 assert.deepEqual(model.directoryShortcuts(suggested,suggested),{usesHistory:true,features:suggested});
 assert.deepEqual(model.directoryShortcuts([],[]),{usesHistory:false,features:[]});
 for(const locale of ['en','fr','ht','es','zh-Hans']){
  assert.ok(model.directoryQuickAccess(locale).trim());
  assert.ok(model.directoryPullHint(locale).trim());
 }
});
test('integration keeps locked components and routes nested Back and existing gates only',()=>{
 const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8'),layer=fs.readFileSync(path.join(root,'src/screens/Main/home/HomeDirectoryLayer.tsx'),'utf8'),scroll=fs.readFileSync(path.join(root,'src/lib/HomePullSurface.tsx'),'utf8'),preferences=fs.readFileSync(path.join(root,'src/lib/useHomeDirectoryPreferences.ts'),'utf8'),read=fs.readFileSync(path.join(root,'src/lib/useHomeDirectoryRegistry.ts'),'utf8');
 assert.match(home,/channel==='forYou'\?\{enabled:/);
 assert.match(home,/label==='More'\)\{openChannelHub\(\);return;/);
 assert.match(home,/entryGate\.press\(entry,\(\)=>\{recordDirectoryLaunch\(entry\.feature\);onOpen\(\);\}\)/);
 assert.match(home,/onFeature=\{feature=>onCategoryPress\(featureLabel\(feature\)\)\}/);
 assert.match(layer,/if\(menu\)\{setMenu\(false\);return;\}/);assert.match(layer,/if\(screen==='directory'\)/);assert.match(layer,/PaletteQuickMenu inline/);
 assert.match(layer,/stickyHeaderIndices=\{\[1\]\}/);assert.match(layer,/accessibilityState=\{\{selected:/);
 assert.match(scroll,/manualActivation\(true\).*blocksExternalGesture\(native\)/);
 assert.match(preferences,/JSON\.stringify\(\[owner,market\]\)/);assert.doesNotMatch(preferences,/supabase/);
 assert.match(read,/supabase\.rpc\(FEATURE_ENTRY_RPC\)\.abortSignal/);assert.match(read,/after\.data\.session\.access_token!==session\.access_token/);
});
