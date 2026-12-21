const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const sql=read('supabase/migrations/20261218162223_wantiss_general_search_entry_discovery.sql');
const entry=read('src/screens/Main/home/HomeSearchEntry.tsx'),home=read('src/screens/Main/mainHomeScreen.tsx'),capture=read('src/screens/Main/home/HomeSearchCapture.tsx');
function load(fake){
 const m={exports:{}};
 new Function('require','module','exports',ts.transpileModule(read('src/lib/homeSearchEntry.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{
  if(id==='./homeSearch')return {validHomeSearchQuery:q=>q.trim().length>0&&Array.from(q).length<=96&&!/[\x00-\x1f]/.test(q)&&new Set(q.trim().toLowerCase().split(/\s+/)).size<=8};
  if(id==='./supabase')return {supabase:fake};
  if(id==='react'||id==='@react-native-async-storage/async-storage')return {};
  assert.fail(id);
 },m,m.exports);return m.exports;
}
test('suggestions deduplicate case-insensitively and never exceed the shared query boundary',()=>{
 const {searchTerms}=load({});assert.deepEqual(searchTerms([' Shoes ','shoes','',null,'one two three four five six seven eight nine']),['Shoes','one two three four five six seven eight']);
 assert.equal(Array.from(searchTerms(['a'.repeat(200)])[0]).length,96);
});
test('actual rank basis is mandatory; malformed payloads fail closed',async()=>{
 let args;const api=load({rpc:(name,p)=>{assert.equal(name,'wantiss_general_search_entry_discovery');args=p;return {abortSignal:async()=>({data:{basis:'newest',entries:[],tabs:[],suggestions:['Shoes','Shoes'],has_more:false,has_more_suggestions:false}})};}});
 const data=await api.readSearchDiscovery('market',null,'popular',0,0,new AbortController().signal);assert.deepEqual(data.suggestions,['Shoes']);assert.equal(data.basis,'newest');assert.equal(args.p_limit,18);
 const invalid=load({rpc:()=>({abortSignal:async()=>({data:{basis:'fake',entries:[],tabs:[],suggestions:[]}})})});
 await assert.rejects(()=>invalid.readSearchDiscovery('market',null,'popular',0,0,new AbortController().signal));
});
test('private photo history accepts only bounded JPEG payloads, with no backend history upload',()=>{
 const {validSearchPhoto}=load({});assert.ok(validSearchPhoto({id:'a',at:1,jpeg:'/9j/AA=='}));assert.equal(validSearchPhoto({id:'a',at:1,jpeg:'/9j/'+ 'A'.repeat(340001)}),false);assert.equal(validSearchPhoto({id:'a',at:1,jpeg:'https://unsafe.invalid'}),false);
 assert.match(capture,/findGeneralPhoto\(marketId,initialPhoto\)/);assert.match(home,/onRememberPhoto=\{photoHistory.remember\}/);
});
test('rankings are authenticated and market-visible, based only on real evidence and genuine newest fallback',()=>{
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(sql,/r.state='approved'/);assert.match(sql,/count\(\*\) filter\(where orders>=2\)/);assert.match(sql,/else 'newest' end metric/);assert.match(sql,/public.wantiss_general_product_cards/);assert.match(sql,/revoke all on function .* from public,anon,authenticated,service_role/);assert.doesNotMatch(sql,/insert into|update wantiss_import_private\.settings/i);
});
test('entry wires requested actions and OS-keyboard dictation without a native speech engine',()=>{
 for(const name of ['onClearHistory','onRemoveText','onRemovePhoto','onGuide','onCapture','onPhoto','onProduct','onShop','onSearch','onBack'])assert.match(entry,new RegExp('props\\.'+name));
 assert.doesNotMatch(entry,/sendSearchFeedback|feedback/i);assert.match(entry,/onEndReached=\{loadMore\}/);assert.match(entry,/toggle\('board'\)/);assert.match(entry,/refreshSuggestions/);assert.match(entry,/Use the microphone on your keyboard/);assert.doesNotMatch(entry,/SpeechRecognition|startRecording|expo-speech/);
 assert.match(home,/onOpen=\{preview.enabled\?undefined:\(\)=>openSearchEntry\(\)\}/);assert.equal([...home.matchAll(/onRootClose=\{returnFromSearchProduct\}/g)].length,2);assert.match(home,/onEditSearch=\{/);
});

test('both shop hosts restore the scoped search on close and refresh live Favs',()=>{
 const ast=ts.createSourceFile('mainHomeScreen.tsx',home,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let callback;
 function collect(node){
  if(ts.isVariableDeclaration(node)&&node.name.getText(ast)==='returnFromSearchProduct') callback=node.initializer.getText(ast);
  ts.forEachChild(node,collect);
 }
 collect(ast);
 assert.ok(callback);
 const searchScope='owner:market', currentSearchScope={current:searchScope};
 const entry={scope:searchScope,query:'shoes'}, result={scope:searchScope,query:'canvas shoes'}, photoRoute={scope:searchScope,mode:'photo',resume:{photo:'file:///photo.jpg',filters:{query:'shirt',sort:'sales',category:null},offset:492}};
 const searchReturn={current:{scope:searchScope,entry,result,capture:photoRoute}}, searchTransition={current:undefined};
 const queues=[], restored=[];
 let revision=0;
 const close=new Function('searchReturn','searchTransition','searchScope','currentSearchScope','setSearchEntry','setSearch',
  'setCapture','setLiveFollowingRevision','setTimeout','clearTimeout','Platform',`return (${callback});`)(searchReturn,searchTransition,searchScope,
   currentSearchScope,value=>restored.push(value),value=>restored.push(value),value=>restored.push(value),update=>{revision=update(revision);},
   fn=>queues.push(fn),()=>{}, {OS:'web'});
 close();
 assert.equal(revision,1);
 assert.equal(searchReturn.current,undefined);
 assert.deepEqual(restored,[]);
 queues.shift()();
 assert.deepEqual(restored,[entry,result,photoRoute]);

 searchReturn.current={scope:searchScope,entry,result};
 close();
 currentSearchScope.current='new-owner:new-market';
 queues.shift()();
 assert.deepEqual(restored,[entry,result,photoRoute]);
 close();
 assert.equal(revision,3);
 assert.deepEqual(queues,[]);
});

test('shop rankings count delivered paid sales and use one representative per merchant',()=>{const sql=read('supabase/migrations/20261218163305_wantiss_general_search_shop_rankings.sql');assert.match(sql,/sum\(units\) over\(partition by business_id\)/);assert.match(sql,/where representative=1/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(entry,/props.onShop\(item.product\)/);assert.match(home,/searchProduct\(product,'shop'\)/);});


test('sparse rankings fill from the real newest endpoint in the same market/category with no fabricated ranks or duplicates',async()=>{
 const calls=[],products=Array.from({length:40},(_,i)=>({id:'product-'+i})),ranked=products[0];
 const api=load({rpc:(name,p)=>{calls.push(p);const newest=p.p_metric==='newest',source=newest?products:[ranked],entries=source.slice(p.p_offset,p.p_offset+p.p_limit).map((product,i)=>({rank:p.p_offset+i+1,product}));
  return {abortSignal:async()=>({data:{basis:newest?'newest':'most_saved',entries,tabs:[],suggestions:[],has_more:source.length>p.p_offset+p.p_limit,has_more_suggestions:false}})};}});
 const signal=new AbortController().signal,first=await api.readSearchBoardPage('market','bags','popular',null,signal);
 assert.equal(first.basis,'most_saved');assert.equal(first.entries.length,18);assert.equal(first.entries[0].rank,1);
 assert.ok(first.entries.slice(1).every(e=>e.rank===null));assert.equal(new Set(first.entries.map(e=>e.product.id)).size,18);
 assert.ok(calls.every(p=>p.p_market_id==='market'&&p.p_department_id==='bags'));assert.deepEqual(calls.map(p=>p.p_metric),['popular','newest','newest']);
 const second=await api.readSearchBoardPage('market','bags','popular',first.next,signal,first.entries.map(e=>e.product.id));
 assert.ok(second.entries.every(e=>e.rank===null&&!first.entries.some(r=>r.product.id===e.product.id)));assert.equal(second.basis,'most_saved');assert.equal(calls.at(-1).p_metric,'newest');
});
test('each evidence-based board can show real discoveries without changing its basis; newest never duplicates requests',async()=>{
 const products=Array.from({length:22},(_,i)=>({id:'p'+i}));const calls=[];
 const api=load({rpc:(_name,p)=>{calls.push(p);const source=p.p_metric==='newest'?products:[];return {abortSignal:async()=>({data:{basis:p.p_metric,entries:source.slice(p.p_offset,p.p_offset+p.p_limit).map((product,i)=>({rank:p.p_offset+i+1,product})),tabs:[],suggestions:[],has_more:source.length>p.p_offset+p.p_limit,has_more_suggestions:false}})};}});
 const signal=new AbortController().signal;
 for(const metric of ['best_selling','most_saved','top_rated','repeat_purchases','top_shops']){
  const page=await api.readSearchBoardPage('m','shoes',metric,null,signal);
  assert.equal(page.basis,metric);assert.equal(page.entries.length,18);assert.ok(page.entries.every(e=>e.rank===null));
 }
 calls.length=0;const newest=await api.readSearchBoardPage('m','shoes','newest',null,signal);
 assert.equal(calls.length,1);assert.equal(newest.entries[0].rank,1);assert.equal(newest.next.recentOffset,null);
});
test('empty departments stay empty rather than importing products from another category',async()=>{
 const calls=[];const api=load({rpc:(_name,p)=>{calls.push(p);return {abortSignal:async()=>({data:{basis:p.p_metric,entries:[],tabs:[],suggestions:[],has_more:false,has_more_suggestions:false}})};}});
 const page=await api.readSearchBoardPage('m','empty','best_selling',null,new AbortController().signal);
 assert.deepEqual(page.entries,[]);assert.equal(page.next,null);assert.ok(calls.every(p=>p.p_department_id==='empty'));
});

function loadPhotoPicker(launch){
 const m={exports:{}};
 new Function('require','module','exports',ts.transpileModule(read('src/lib/homeSearchPhotoPicker.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{
  assert.equal(id,'expo-image-picker');return {launchImageLibraryAsync:launch};
 },m,m.exports);
 return m.exports.createHomeSearchPhotoPicker;
}
test('image action launches native library synchronously, only a selected photo opens results',async()=>{
 const selected=[],errors=[],calls=[];let resolve;
 const create=loadPhotoPicker(options=>{calls.push(options);return new Promise(r=>resolve=r);});
 const picker=create(),asset={uri:'file:///chosen.jpg',width:400,height:400};
 const done=picker.open(photo=>selected.push(photo),()=>errors.push('error'));
 assert.deepEqual(calls,[{mediaTypes:['images'],allowsMultipleSelection:false}]);
 assert.deepEqual(selected,[]);
 await picker.open(photo=>selected.push(photo),()=>errors.push('error'));assert.equal(calls.length,1);
 resolve({canceled:true,assets:null});await done;assert.deepEqual(selected,[]);assert.deepEqual(errors,[]);
 const chosen=picker.open(photo=>selected.push(photo),()=>errors.push('error'));
 resolve({canceled:false,assets:[asset]});await chosen;assert.deepEqual(selected,[asset]);
});
test('stale gallery selections do not navigate after scope changes; web can reopen after silent cancel',async()=>{
 const callbacks=[],selected=[],errors=[];
 const create=loadPhotoPicker(()=>new Promise(resolve=>callbacks.push(resolve)));
 const picker=create(true),asset={uri:'file:///photo.jpg'};
 const first=picker.open(a=>selected.push(a),()=>errors.push('error'));
 const second=picker.open(a=>selected.push(a),()=>errors.push('error'));
 callbacks[0]({canceled:false,assets:[asset]});await first;assert.equal(selected.length,0);
 picker.invalidate();callbacks[1]({canceled:false,assets:[asset]});await second;assert.equal(selected.length,0);
 const failing=loadPhotoPicker(()=>Promise.reject(Error('picker')) )();
 await failing.open(a=>selected.push(a),()=>errors.push('error'));assert.deepEqual(errors,['error']);
});
test('native home camera opens visual capture while entry and web use direct picker; selected photo uses existing search',()=>{
 assert.match(entry,/props\.onCapture\(\)/);assert.match(home,/onCapture=\{openSearchLibrary\}/);assert.match(home,/onCamera=\{openVisualCapture\}/);assert.match(home,/Platform.OS==='web'\)\{openSearchLibrary\(\);return;\}/);
 assert.match(home,/asset=>setCapture\(\{scope:searchScope,mode:'photo',initialAsset:asset\}\)/);
 assert.match(home,/initialAsset=\{capture.initialAsset\}/);assert.match(capture,/void run\(\(\)=>searchPhoto\(initialAsset\)\)/);
 assert.match(capture,/listingPhotoSignature\(uri\)/);assert.match(capture,/findGeneralPhoto\(marketId,image.base64\)/);
 assert.doesNotMatch(capture,/initialSource|setTimeout\(\(\)=>\{if\(alive.current&&!initialHandled.current\)/);
});

test('selected native image is processed once without reopening the picker; visual search and photo history still run',async()=>{
 const React={createElement:(type,props,...children)=>({type,props:{...props,children}})},effects=[],calls=[];
 const hooks={...React,useRef:current=>({current}),useState:initial=>[initial,()=>{}],useEffect:effect=>effects.push(effect)};
 const modules={
  react:hooks,'react-native':{ActivityIndicator:'ActivityIndicator',Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View'},
  'expo-camera':{Camera:{},CameraView:'CameraView',useCameraPermissions:()=>[null,()=>{}]},
  'expo-image-picker':{launchImageLibraryAsync:()=>{calls.push('unexpected library');throw Error('picker reopened');}},
  'expo-image-manipulator':{SaveFormat:{JPEG:'jpeg'},manipulateAsync:async uri=>{calls.push(['resize',uri]);return {base64:'/9j/AA=='}}},
  '../../../lib/cropSearchPhoto':{cropSearchPhoto:async()=>{throw Error('crop not requested');}},'../../../lib/visualCrop':{FULL_VISUAL_CROP:{x:0,y:0,width:1,height:1}},'./VisualCropEditor':{VisualCropEditor:'VisualCropEditor'},
  '../../../lib/visualSearchLimit':{remainingSearchSeconds:()=>0,visualSearchFailure:()=>({message:'Unavailable'})},
  '../../../lib/generalCommerce':{findGeneralPhoto:async(market,jpeg)=>{calls.push(['visual',market,jpeg]);return {products:[],indexPending:false}}},
  './HomePhotoCamera':{HomePhotoCamera:'HomePhotoCamera'},'./HomeVisualSearchView':{HomeVisualSearchView:'VisualSearchView'},'../../../lib/homeVisualSearchModel':{DEFAULT_VISUAL_FILTERS:{query:'',category:null,sort:'match'}},'../../../lib/generalShoppingCopy':{generalShoppingText:s=>s},'../../../lib/wantissLanguage':{useWantissLanguage:()=>({locale:'en'})},'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},
  '../../../lib/GoodiesDiscoveryCards':{GoodiesDiscoveryCards:'Cards'},'../../../lib/homeGoodiesDiscovery':{},
  '../../../lib/homeListingLookup':{listingPhotoSignature:async uri=>{calls.push(['signature',uri]);return 'verified-signature'},readHomeListingLookup:async(market,value)=>{calls.push(['lookup',market,value]);return {entries:[],serverTime:new Date().toISOString(),validUntil:new Date(Date.now()+60000).toISOString()}}},
  './HomeContentContext':{useHome:()=>({copy:{}})},'./homeConstants':{MAGENTA:'pink'},
  '../../../shared/appearance/useAppearance':{useMainAppearance:()=>({dark:false})},'../../../shared/appearance/mainStyles':{MAIN_DARK:{}}
 };
 const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(capture,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{assert.ok(id in modules,id);return modules[id]},mod,mod.exports);
 const direct=mod.exports.HomeSearchCapture({mode:'photo',marketId:'market',offline:false,embedded:true,onClose:()=>{},onOpenGeneral:()=>{}});
 assert.equal(direct.type,'HomePhotoCamera','native entry opens the camera, not the results or an introductory screen');effects.length=0;
 mod.exports.HomeSearchCapture({mode:'photo',marketId:'market',offline:false,embedded:true,initialAsset:{uri:'file:///chosen.jpg',width:400,height:400},onClose:()=>{},onOpenGeneral:()=>{},onRememberPhoto:jpeg=>calls.push(['remember',jpeg])});
 const cleanups=effects.map(effect=>effect());await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls.filter(c=>c[0]==='visual'),[['visual','market','/9j/AA==']]);
 assert.deepEqual(calls.filter(c=>c[0]==='remember'),[['remember','/9j/AA==']]);
 assert.deepEqual(calls.filter(c=>c[0]==='lookup'),[['lookup','market',{mode:'image',value:'verified-signature'}]]);
 assert.equal(calls.includes('unexpected library'),false);
 cleanups.filter(c=>typeof c==='function').forEach(c=>c());
 effects.length=0;calls.length=0;
 mod.exports.HomeSearchCapture({mode:'photo',marketId:'market',offline:false,embedded:true,initialResume:{photo:'file:///chosen.jpg',visual:{products:[],indexPending:false},filters:{query:'a',sort:'match',category:null},offset:10},onClose:()=>{},onOpenGeneral:()=>{}});
 const restoredEffects=effects.map(effect=>effect());await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[],'returning to cached visual results must not upload the photo again');
 restoredEffects.filter(c=>typeof c==='function').forEach(c=>c());
});

test('ranked products and category tabs publish before the slower recent-catalogue fallback',async()=>{
 let release;const fallback=new Promise(resolve=>release=resolve),updates=[];
 const categories=[{id:'bags',name_en:'Bags'}];
 const api=load({rpc:(_name,p)=>({abortSignal:async()=>{
  if(p.p_metric==='newest')await fallback;
  return {data:{basis:p.p_metric,entries:[{rank:1,product:{id:p.p_metric==='newest'?'recent':'ranked'}}],tabs:categories,suggestions:[],has_more:false,has_more_suggestions:false}};
 }})});
 const pending=api.readSearchBoardPage('market',null,'most_saved',null,new AbortController().signal,[],page=>updates.push(page));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(updates.length,1);assert.deepEqual(updates[0].tabs,categories);assert.deepEqual(updates[0].entries.map(e=>e.rank),[1]);
 release();
 const final=await pending;assert.deepEqual(final.entries.map(e=>e.rank),[1,null]);assert.equal(updates[0].entries.length,1,'partial snapshot is immutable');
});

test('live camera auto-requests permission, waits for ready, and exposes the gallery before scanning',async()=>{
 const source=read('src/screens/Main/home/HomePhotoCamera.tsx');
 const effects=[],slots=[],selected=[],calls=[];
 let cursor=0,permission={granted:false,canAskAgain:true},launch=async()=>({canceled:true,assets:null});
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},
  useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},
  useEffect(effect){effects.push(effect);}
 };
 const native={ActivityIndicator:'ActivityIndicator',AppState:{currentState:'active',addEventListener:()=>({remove(){}})},Linking:{openSettings:async()=>{}},Pressable:'Pressable',StatusBar:'StatusBar',StyleSheet:{create:x=>x,absoluteFill:{}},Text:'Text',View:'View'};
 const grant=async()=>{calls.push('permission');permission={granted:true,canAskAgain:true};return permission};
 const modules={react,'react-native':native,'expo-camera':{CameraView:'CameraView',useCameraPermissions:()=>[permission,grant,async()=>permission]},
  'expo-image-picker':{launchImageLibraryAsync:o=>{calls.push(['gallery',o]);return launch();}},'@expo/vector-icons':{MaterialCommunityIcons:'Icon'},'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},
  '../../../lib/generalShoppingCopy':{generalShoppingText:s=>s},'../../../lib/wantissLanguage':{useWantissLanguage:()=>({locale:'en'})},'./homeConstants':{MAGENTA:'pink'}};
 const mod={exports:{}};
 new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{assert.ok(id in modules,id);return modules[id]},mod,mod.exports);
 const props={enabled:true,offline:false,onClose:()=>calls.push('closed'),onSelected:asset=>selected.push(asset)};
 const render=()=>{cursor=0;return mod.exports.HomePhotoCamera(props)};
 const find=(node,predicate)=>{if(!node||typeof node!=='object')return undefined;if(predicate(node))return node;for(const child of node.props?.children??[]){const match=find(child,predicate);if(match)return match;}};
 const byId=(node,id)=>find(node,x=>x.props?.testID===id);
 let view=render();assert.ok(byId(view,'visual-camera-gallery'));assert.equal(byId(view,'visual-camera-shutter').props.disabled,true);
 for(const effect of effects.splice(0))effect();
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(calls,['permission']);
 view=render();const camera=find(view,x=>x.type==='CameraView');assert.ok(camera,'granted permission renders full live camera');
 camera.props.ref.current={takePictureAsync:async()=>{calls.push('shutter');return {uri:'file:///captured.jpg',width:640,height:480}}};
 camera.props.onCameraReady();view=render();assert.equal(byId(view,'visual-camera-shutter').props.disabled,false);
 byId(view,'visual-camera-shutter').props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(selected,[{uri:'file:///captured.jpg',width:640,height:480,type:'image'}]);
 assert.equal(calls.filter(c=>c==='shutter').length,1);
 view=render();byId(view,'visual-camera-gallery').props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(selected.length,1,'cancelling gallery must not submit');
 launch=async()=>({canceled:false,assets:[{uri:'file:///gallery.jpg',width:800,height:600}]});
 view=render();byId(view,'visual-camera-gallery').props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(selected.at(-1).uri,'file:///gallery.jpg');assert.equal(selected.length,2);
 assert.deepEqual(calls.filter(Array.isArray).map(c=>c[1]),Array(2).fill({mediaTypes:['images'],allowsMultipleSelection:false}));
});
