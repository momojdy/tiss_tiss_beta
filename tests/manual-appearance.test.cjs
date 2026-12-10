const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const code=fs.readFileSync(path.join(root,'src/shared/appearance/preferences.ts'),'utf8'),mod={exports:{}};
new Function('module','exports',ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
const {initialAppearance,featureMode,setMainMode,setFeatureMode,decodeAppearance,createAppearanceStore,APPEARANCE_KEY}=mod.exports;
test('Main changes alone preserve every feature preference; no system mode',()=>{
 let p=setFeatureMode(initialAppearance,'goodies','dark');p=setMainMode(p,'dark',false);
 assert.equal(p.main,'dark');assert.equal(featureMode(p,'goodies'),'dark');assert.equal(featureMode(p,'stayz'),'light');
 p=setMainMode(p,'light',false);assert.equal(featureMode(p,'goodies'),'dark');assert.equal(featureMode(p,'marketplace'),'light');
});
test('Apply to all is a one-time broadcast, then independent overrides win',()=>{
 let p=setFeatureMode(initialAppearance,'stayz','light');p=setMainMode(p,'dark',true);
 assert.equal(featureMode(p,'stayz'),'dark');assert.equal(featureMode(p,'future-feature'),'dark');
 p=setFeatureMode(p,'stayz','light');assert.equal(p.main,'dark');assert.equal(featureMode(p,'stayz'),'light');assert.equal(featureMode(p,'goodies'),'dark');
 p=setMainMode(p,'light',false);assert.equal(featureMode(p,'goodies'),'dark');assert.equal(featureMode(p,'stayz'),'light');
 p=setMainMode(p,'light',true);assert.equal(featureMode(p,'goodies'),'light');assert.deepEqual(p.features,{});
});
test('Legacy choices remain independent until broadcast; malformed storage falls back safely',()=>{
 assert.equal(featureMode(initialAppearance,'bidz','dark'),'dark');
 assert.equal(featureMode(setMainMode(initialAppearance,'light',true),'bidz','dark'),'light');
 assert.deepEqual(decodeAppearance('{"version":1,"main":"system"}'),initialAppearance);
 assert.deepEqual(decodeAppearance(JSON.stringify({...initialAppearance,features:{goodies:'dark',bad:'system',main:'dark'}})).features,{goodies:'dark'});
});
test('Local writes persist in order, restart, and a stale read cannot overwrite a tap',async()=>{
 let raw=JSON.stringify(setFeatureMode(initialAppearance,'stayz','dark'));let release;
 const storage={getItem:()=>new Promise(resolve=>{release=()=>resolve(raw);}),setItem:async(key,value)=>{assert.equal(key,APPEARANCE_KEY);raw=value;}};
 const store=createAppearanceStore(storage);const hydrate=store.hydrate();const a=store.setMain('dark',false),b=store.setFeature('goodies','dark');
 release();await hydrate;assert.equal(await a,true);assert.equal(await b,true);
 const restart=createAppearanceStore({...storage,getItem:async()=>raw});await restart.hydrate();
 const p=restart.getSnapshot().preferences;assert.equal(p.main,'dark');assert.equal(featureMode(p,'goodies'),'dark');assert.equal(featureMode(p,'stayz'),'dark');assert.equal(featureMode(p,'bidz'),'light');
});
test('Failed persistence does not pretend a preference was saved',async()=>{
 const store=createAppearanceStore({getItem:async()=>null,setItem:async()=>{throw Error('disk');}});await store.hydrate();
 assert.equal(await store.setMain('dark',true),false);assert.equal(store.getSnapshot().preferences.main,'light');assert.ok(store.getSnapshot().error);
});
