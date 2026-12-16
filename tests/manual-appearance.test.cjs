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


test('Main commerce surfaces switch together without touching feature choices or light design',()=>{
 const loadStyle=(file,req)=>{const m={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/shared/appearance',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(req,m,m.exports);return m.exports;};
 const react={useMemo:f=>f()},appearance={useMainAppearance:()=>({dark:true})};
 const main=loadStyle('mainStyles.ts',n=>n==='react'?react:n==='./useAppearance'?appearance:assert.fail(n));
 const commerce=loadStyle('commerceStyles.ts',n=>n==='react'?react:n==='./useAppearance'?appearance:n==='./mainStyles'?main:assert.fail(n));
 const light={page:{flex:1,backgroundColor:'#fff'},card:{backgroundColor:'#FBEAF0',borderRadius:11,padding:10},alternate:{backgroundColor:'#FCEFD9'},label:{color:'#605567'},product:{backgroundColor:'#FFFFFF'},divider:{backgroundColor:'#F0F2F3'},dock:{backgroundColor:'rgba(255,255,255,0.97)'},buy:{backgroundColor:'#BF008E',color:'#fff'}};
 const dark=commerce.commerceStyles(light,true);
 assert.equal(commerce.commerceStyles(light,false),light);
 assert.equal(dark.page.backgroundColor,main.MAIN_DARK.surface);
 assert.equal(dark.product.backgroundColor,main.MAIN_DARK.surface);
 assert.equal(dark.card.backgroundColor,main.MAIN_DARK.pink);
 assert.equal(dark.alternate.backgroundColor,commerce.COMMERCE_DARK.amber);
 assert.notEqual(dark.card.backgroundColor,dark.alternate.backgroundColor);
 assert.equal(dark.label.color,main.MAIN_DARK.muted);
 assert.equal(dark.card.padding,10);assert.equal(dark.card.borderRadius,11);
 assert.equal(dark.buy.backgroundColor,'#BF008E');assert.equal(dark.buy.color,'#fff');
 assert.notEqual(dark.divider.backgroundColor,'#F0F2F3');assert.notEqual(dark.dock.backgroundColor,light.dock.backgroundColor);
 const p=setMainMode(initialAppearance,'dark',false);assert.equal(featureMode(p,'wallet'),'light');assert.equal(featureMode(p,'arts-lits'),'light');
});


test('Main Settings uses the existing Wantiss quick menu and local appearance control',()=>{
 const settings=fs.readFileSync(path.join(root,'src/screens/Main/mainSettingsScreen.tsx'),'utf8'),app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');
 assert.ok(settings.includes('testID="main-settings-quick-menu"'));
 assert.ok(settings.includes('QUICK_MENU_DOT_SIZES.map'));
 assert.ok(settings.includes('<PreviewChatQuickMenu page="menu" dark={appearance.dark} inbox={inbox}'));
 assert.ok(settings.includes("if(action!=='dark')onQuickMenuAction(action)"));
 assert.ok(settings.includes('onRequestClose={()=>setQuickMenuOpen(false)}'));
 assert.ok(app.includes("onQuickMenuAction={action=>openSettingsOrQrQuickMenu(action,'settings')}"));
 assert.match(app,/setInboxReturnScreen\(origin\);\s*setBuyerScreen\(action\)/);
 assert.ok(app.includes("setQuickMenuReturnScreen(origin)"));
 assert.ok(app.includes("setSavedReturnScreen(origin)"));
});


test('Main quick menu toggles persisted Main only, including queued taps and restart',async()=>{
 let raw=JSON.stringify(setFeatureMode(setMainMode(initialAppearance,'light',true),'stayz','dark'));
 const storage={getItem:async()=>raw,setItem:async(_key,value)=>{raw=value;}};
 const store=createAppearanceStore(storage);
 assert.equal(await store.toggleMain(),true);assert.equal(store.getSnapshot().preferences.main,'dark');
 assert.equal(featureMode(store.getSnapshot().preferences,'goodies'),'light');assert.equal(featureMode(store.getSnapshot().preferences,'stayz'),'dark');
 const restarted=createAppearanceStore(storage);await restarted.hydrate();assert.equal(restarted.getSnapshot().preferences.main,'dark');
 assert.deepEqual(await Promise.all([restarted.toggleMain(),restarted.toggleMain()]),[true,true]);assert.equal(restarted.getSnapshot().preferences.main,'dark');
 assert.equal(await restarted.toggleMain(),true);assert.equal(restarted.getSnapshot().preferences.main,'light');assert.equal(featureMode(restarted.getSnapshot().preferences,'stayz'),'dark');
});
test('Main menu handles appearance directly, instead of handing it to sample or chat routes',()=>{
 const menu=fs.readFileSync(path.join(root,'src/screens/Main/home/discovery/PreviewChatQuickMenu.tsx'),'utf8'),app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');
 assert.ok(menu.includes("if(key!=='dark'){onAction(key);return;}"));
 assert.match(menu, /await \(onAppearanceToggle \? onAppearanceToggle\(\) : toggleMainAppearance\(\)\);if\(ok\)onClose\(\)/);
 assert.ok(menu.includes("key==='dark'&&dark?'Light Mode':label"));
 assert.doesNotMatch(app,/Dark mode is not connected to main messaging yet/);
});

test('two feature toggles from the same render apply in order and preserve Main and other features',async()=>{
 const initial=setFeatureMode(setMainMode(initialAppearance,'dark',false),'stayz','dark');
 let raw=JSON.stringify(initial);
 const writes=[];
 const storage={getItem:async()=>raw,setItem:async(_key,value)=>{raw=value;writes.push(featureMode(decodeAppearance(raw),'services','dark'));}};
 const hooks={useCallback:fn=>fn,useEffect(){},useSyncExternalStore:(_subscribe,read)=>read()};
 const hookModule={exports:{}};
 const source=fs.readFileSync(path.join(root,'src/shared/appearance/useAppearance.ts'),'utf8');
 const ports={'react':hooks,'@react-native-async-storage/async-storage':{default:storage},'./preferences':mod.exports};
 new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:false}}).outputText)(name=>ports[name],hookModule,hookModule.exports);
 const {appearanceStore,useFeatureAppearance}=hookModule.exports;
 await appearanceStore.hydrate();
 const {toggle}=useFeatureAppearance('services','dark');
 assert.deepEqual(await Promise.all([toggle(),toggle()]),[true,true]);
 assert.deepEqual(writes,['light','dark']);
 const result=decodeAppearance(raw);
 assert.equal(result.main,'dark');
 assert.equal(featureMode(result,'stayz'),'dark');
 assert.equal(featureMode(result,'goodies'),'light');
});
