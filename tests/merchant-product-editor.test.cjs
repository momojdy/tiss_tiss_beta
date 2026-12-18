const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const React=require('react');
const path=require('node:path');

const source=fs.readFileSync('src/screens/businessSpace/GeneralProductsWorkspace.tsx','utf8');
const ast=ts.createSourceFile('GeneralProductsWorkspace.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const form=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='DraftForm');
const tags=new Set();
(function walk(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))tags.add(n.tagName.getText(ast));ts.forEachChild(n,walk);})(form);
const localCode=ast.statements.filter(n=>(ts.isFunctionDeclaration(n)&&['minor','count','supplierPreviewUrl'].includes(n.name?.text))||(ts.isVariableStatement(n)&&n.declarationList.declarations.some(d=>['amount','currencies'].includes(d.name.getText(ast))))).map(n=>n.getText(ast)).join('\n');
const js=ts.transpileModule(localCode+'\nmodule.exports='+form.getText(ast),{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
function loadHelpers(file){
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{module,exports:module.exports,URL});
 return module.exports;
}
const readiness=loadHelpers('src/screens/businessSpace/generalDraftReadiness.ts');
const {taxonomyToken}=loadHelpers('src/lib/generalCategoryModel.ts');
const elements=node=>Array.isArray(node)?node.flatMap(elements):node&&typeof node==='object'&&node.props?[node,...elements(node.props.children)]:[];
function mount(draft={}){
 const module={exports:{}},slots=[],refs=[],calls=[];
 let stateIndex=0,refIndex=0,section='details',sequence=0;
 const d={id:'draft',title:'Bag',description:'Description',status:'draft',revision:4,platform:null,job_id:null,currency:'USD',price_minor:2500,compare_at_minor:null,stock:null,sku_rows:[{id:'red',name:'Red',price_minor:2600,stock:3},{id:'blue',name:'Blue',price_minor:2900,stock:8}],category:'Bags',market_id:'market',weight_grams:null,rights_confirmed:true,source_facts:{},source_product_id:null,...draft};
 const props={initial:d,refresh:async()=>{},canRefresh:false,onClose(){},closeRef:{current:()=>{}},setSection:next=>{section=next;}};
 vm.runInNewContext(js,{
  ...Object.fromEntries([...tags].map(k=>[k,k])),module,React,URL,
  ...readiness,taxonomyToken,useGeneralCategories:()=>({index:{byId:new Map()}}),
  useApp:()=>({biz:{id:'business'},userId:'vendor',toast(){}}),useS:()=>({}),useTheme:()=>({}),useSafeAreaInsets:()=>({bottom:0}),
  Platform:{OS:'ios'},StyleSheet:{hairlineWidth:0.5},Alert:{alert(){}},
  useState(initial){const i=stateIndex++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
  useRef(initial){const i=refIndex++;return refs[i]??(refs[i]={current:initial});},useEffect(){},useCallback:fn=>fn,useQ:()=>({d:[],l:false,e:null,reload:async()=>{}}),
  uuid:()=>`new-${++sequence}`,human:e=>String(e),rpc:async(name,args)=>{calls.push({name,args});},
 });
 const render=()=>{stateIndex=0;refIndex=0;return elements(module.exports({...props,section}));};
 return {render,calls,go(next){const tabs=render().find(n=>n.type==='MerchantTabs');tabs.props.onChange(next);return render();}};
}
test('a product keeps details and variants in one editor and saves the chosen taxonomy with the scoped product RPC',async()=>{
 const editor=mount();
 const title=editor.render().find(n=>n.type==='Field'&&n.props.label==='Product title');
 title.props.onChangeText('Edited bag');
 editor.render().find(n=>n.type==='GeneralCategoryPicker').props.onChange({id:'leaf-bag',name_en:'Travel bags'});
 let view=editor.go('variants');
 assert.equal(view.filter(n=>n.type==='TextInput').length,6);
 assert.equal(view.some(n=>n.type==='Modal'||n.type==='Pg'),false);
 view.find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Variant 2 stock').props.onChangeText('12');
 view.find(n=>n.type==='Btn'&&n.props.label==='+ Add variant').props.onPress();
 view=editor.render();
 assert.equal(view.filter(n=>n.type==='TextInput').length,9);
 for(const [field,value] of [['name','Green / M'],['price','31.25'],['stock','6']]){
  editor.render().find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Variant 3 '+field).props.onChangeText(value);
 }
 assert.equal(editor.go('details').find(n=>n.type==='Field'&&n.props.label==='Product title').props.value,'Edited bag');
 view=editor.go('review');
 await view.find(n=>n.type==='Btn'&&n.props.label==='Save draft').props.onPress();
 const call=editor.calls[0];
 assert.equal(call.name,'wantiss_general_save_product');
 assert.equal(call.args.p_category,'@taxonomy:leaf-bag');
 assert.equal(call.args.p_additional_market_ids,null);
 assert.equal(call.args.p_business_id,'business');assert.equal(call.args.p_draft_id,'draft');assert.equal(call.args.p_revision,4);assert.equal(call.args.p_title,'Edited bag');
 assert.deepEqual(JSON.parse(JSON.stringify(call.args.p_skus.map(({id,name,price_minor,stock})=>({id,name,price_minor,stock})))),[
  {id:'red',name:'Red',price_minor:2600,stock:3},{id:'blue',name:'Blue',price_minor:2900,stock:12},{id:'new-1',name:'Green / M',price_minor:3125,stock:6}
 ]);
});
test('large variant sets reveal additional rows in the existing section and filter edits by original SKU index',()=>{
 const sku_rows=Array.from({length:12},(_,i)=>({id:'id-'+i,name:'Color '+i,price_minor:100,stock:1}));
 const editor=mount({sku_rows});
 let view=editor.go('variants');
 assert.equal(view.filter(n=>n.type==='TextInput').length,24);
 view.find(n=>n.type==='Btn'&&n.props.label==='Show more variants (4)').props.onPress();
 view=editor.render();
 assert.equal(view.filter(n=>n.type==='TextInput').length,36);
 view.find(n=>n.type==='Field'&&n.props.accessibilityLabel==='Find a variant').props.onChangeText('Color 11');
 view=editor.render();
 assert.equal(view.filter(n=>n.type==='TextInput').length,3);
 view.find(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Variant 12 stock').props.onChangeText('22');
 assert.equal(editor.render().find(n=>n.props.accessibilityLabel==='Variant 12 stock').props.value,'22');
});

test('staged supplier photos render privately and require rights confirmation before saving',()=>{
 const jpeg='https://img.alicdn.com/fixture.jpg',webp='https://img.alicdn.com/detail.webp';
 const editor=mount({platform:'taobao',source_product_id:'123',rights_confirmed:false,
  photo_upload_enabled:true,source_facts:{gallery:[jpeg,'https://example.invalid/untrusted.jpg'],description_images:[jpeg,webp]}});
 const photos=editor.go('photos');
 assert.deepEqual(photos.filter(n=>n.type==='Image').map(n=>n.props.source.uri),[jpeg,webp]);
 assert.equal(photos.find(n=>n.type==='Btn'&&n.props.label==='Save supplier photo 1').props.disabled,true);
 assert.equal(photos.find(n=>n.type==='Btn'&&n.props.label==='Save supplier photo 2').props.disabled,true);
 assert.equal(photos.find(n=>n.type==='Btn'&&n.props.label==='Save missing supplier photos (2)').props.disabled,true);
 assert.equal(editor.go('supplier').some(n=>n.type==='Btn'&&n.props.label==='Refresh supplier facts'),false);
});

test('missing legacy catalogue and payout relations cannot block valid merchant features or invent financial rules',async()=>{
 const source=fs.readFileSync('src/screens/businessSpace/BusinessSpaceScreen.tsx','utf8');
 const ast=ts.createSourceFile('BusinessSpaceScreen.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const helper=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='isMissingLegacyRelation');
 const workspace=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='Workspace');
 const meta=workspace.body.statements.flatMap(n=>ts.isVariableStatement(n)?[...n.declarationList.declarations]:[]).find(n=>n.name.getText(ast)==='meta');
 const compiled=ts.transpileModule(helper.getText(ast).replace(/^export /,'')+'\nmodule.exports='+meta.initializer.arguments[0].getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 const missing={code:'PGRST205'},permission={code:'42501'};
 function loader({goodies=false,mixed=false,otherError=null}={}){
  const requested=[],module={exports:{}};
  const tables={
   business_features:{data:mixed?[{feature:'general',status:'active'},{feature:'goodies',status:'active'}]:[{feature:goodies?'goodies':'general',status:'active'}],error:null},
   goodies_products:{count:2,error:null},
   listings:{data:null,count:null,error:otherError||missing},
   notifications:{data:[{feature_name:'General'}],count:1,error:null},
   conversations:{data:[{unread_business:2,feature:'general'}],error:null},
   payout_methods:{data:null,error:missing},payout_rules:{data:null,error:missing}
  };
  const supabase={from(name){requested.push(name);const query={then:(resolve)=>Promise.resolve(tables[name]).then(resolve)};for(const k of ['select','eq','neq','contains','order','limit','maybeSingle'])query[k]=()=>query;return query;}};
  vm.runInNewContext(compiled,{module,supabase,FX:{FM:{general:{},goodies:{}}},featureOrigin:v=>v,DEFAULT_RULES:[{method:'default'}],biz:{id:'b'},user:{id:'u'},q:async req=>{const r=await req;if(r.error)throw r.error;return r.data;}});
  return {load:module.exports,requested};
 }
 const legacy=await loader().load();
 assert.equal(legacy.legacyListingsAvailable,false);assert.equal(legacy.legacyPayoutsAvailable,false);
 assert.equal(legacy.feats[0].feature,'general');assert.equal(legacy.unreadN,1);assert.equal(legacy.unreadM,2);
 assert.equal(legacy.payout,null);assert.equal(legacy.rules.length,0);
 await assert.rejects(loader({otherError:permission}).load(),e=>e.code==='42501');
 const goodies=loader({goodies:true}),data=await goodies.load();
 assert.equal(data.listings,2);assert.equal(data.legacyListingsAvailable,true);
 assert.ok(!goodies.requested.includes('listings')&&!goodies.requested.includes('payout_methods'));
 const mixed=await loader({mixed:true}).load();
 assert.equal(mixed.feats.length,2);assert.equal(mixed.legacyListingsAvailable,false);assert.equal(mixed.legacyPayoutsAvailable,false);
});

test('all registered features remain visible and openable during catalogue onboarding; restricted features cannot activate before verification',()=>{
 const shared=fs.readFileSync('src/screens/businessSpace/BusinessSpaceShared.tsx','utf8');
 const registry=[...shared.matchAll(/key: '([a-z]+)', name: '([^']+)'/g)].map(m=>({key:m[1],name:m[2]}));
 assert.ok(registry.length>=15);
 const parse=(file)=>ts.createSourceFile(file,fs.readFileSync('src/screens/businessSpace/'+file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const find=(file,name)=>{const ast=parse(file);return ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name).getText(ast).replace(/^export /,'');};
 const helper=find('BusinessSpaceShared.tsx','catalogueFeatureNeedsVerification');
 const fm=Object.fromEntries(registry.map(f=>[f.key,f]));
 const render=(name,file,biz,key)=>{const module={exports:{}},calls=[],tags=['View','Divided','GeneralFeatureRow','Row','FIcon','Icon','Pressable','Btn','Pg','Empty','FeaturePage','GeneralFeaturePage'];
  const js=ts.transpileModule(helper+'\n'+find(file,name)+'\nmodule.exports='+name,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{module,React,...Object.fromEntries(tags.map(k=>[k,k])),FX:{FEATURES:registry,FM:fm},useApp:()=>({biz,userId:'u',meta:{feats:[{feature:'general',status:'active'},{feature:'goodies',status:'active'}]},go:(...args)=>calls.push(args),wizard:()=>{},back(){}}),useS:()=>({}),useTheme:()=>({}),useAct:()=>({run:fn=>fn(),busy:false}),useArg:()=>({k:key}),rpc:()=>{throw Error('Unexpected mutation');}});
  return {nodes:elements(module.exports()),calls};
 };
 const pending={id:'b',verification:'pending',catalogue_onboarding:true},verified={...pending,verification:'verified'};
 for(const biz of [pending,verified]){
  const {nodes,calls}=render('FeaturesPanel','BusinessSpaceMarketplaceScreens.tsx',biz);
  assert.equal(nodes.filter(n=>n.type==='Row').length+nodes.filter(n=>n.type==='GeneralFeatureRow').length,registry.length);
  const stayz=nodes.find(n=>n.type==='Row'&&n.props.title==='Stayz');
  assert.equal(stayz.props.sub==='Business verification required',biz===pending);
  assert.equal(stayz.props.right.type==='Icon',biz===pending);
  stayz.props.onPress();assert.equal(calls[0][0],'feature');assert.equal(calls[0][1].k,'stayz');
  const explore=render('ExplorePage','BusinessSpaceActivityScreens.tsx',biz);
  assert.equal(explore.nodes.filter(n=>n.type==='Row').length,registry.length);
  explore.nodes.find(n=>n.type==='Row'&&n.props.title==='Rideza').props.onPress();
  assert.equal(explore.calls[0][1].k,'rideza');
 }
 const locked=render('FeatureRoute','BusinessSpaceMarketplaceScreens.tsx',pending,'stayz');
 const notice=locked.nodes.find(n=>n.type==='Empty');assert.equal(notice.props.cta,'Business registration');notice.props.onCta();assert.equal(locked.calls[0][0],'registration');
 assert.equal(render('FeatureRoute','BusinessSpaceMarketplaceScreens.tsx',verified,'stayz').nodes[0].type,'FeaturePage');
 assert.equal(render('FeatureRoute','BusinessSpaceMarketplaceScreens.tsx',pending,'general').nodes[0].type,'GeneralFeaturePage');
 assert.equal(render('FeatureRoute','BusinessSpaceMarketplaceScreens.tsx',pending,'goodies').nodes[0].type,'FeaturePage');
});

test('shared merchant surfaces have no enclosing border or card background and use restrained type',()=>{
 const file=fs.readFileSync('src/screens/businessSpace/BusinessSpaceShared.tsx','utf8');
 const ast=ts.createSourceFile('BusinessSpaceShared.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const useS=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='useS');
 const module={exports:{}};
 vm.runInNewContext(ts.transpileModule(useS.getText(ast).replace(/^export /,'')+'\nmodule.exports=useS',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,{module,useTheme:()=>({}),useMemo:fn=>fn(),StyleSheet:{create:v=>v,hairlineWidth:.5}});
 const styles=module.exports();
 for(const k of ['card','cardFlat'])assert.ok(!styles[k].borderWidth&&!styles[k].backgroundColor);
 assert.equal(styles.rt.fontWeight,'400'); assert.equal(styles.h1.fontWeight,'500'); assert.equal(styles.div.borderTopWidth,.5);
});

test('Business Tools restores its card grid without hiding enabled features or losing navigation',()=>{
 const file=fs.readFileSync('src/screens/businessSpace/BusinessSpaceHomeScreen.tsx','utf8');
 const ast=ts.createSourceFile('BusinessSpaceHomeScreen.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const grid=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='BusinessToolsGrid');
 const module={exports:{}},calls=[];
 const features=['general','goodies','stayz','flyz','rideza','habita','services'];
 vm.runInNewContext(ts.transpileModule(grid.getText(ast)+'\nmodule.exports=BusinessToolsGrid',{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,{
  module,React,...Object.fromEntries(['View','Text','Pressable','FIcon','Icon'].map(k=>[k,k])),
  FX:{FM:Object.fromEntries(features.map(k=>[k,{name:k}]))},
  StyleSheet:{hairlineWidth:.5},useS:()=>({}),useTheme:()=>({card:'#171F36',line:'#2A3350',soft:'#202B4F'}),
  useApp:()=>({meta:{feats:features.map(feature=>({feature,status:'active'}))},go:(...args)=>calls.push(args)})
 });
 const nodes=elements(module.exports({describe:()=>'',activeLabel:'Active',exploreLabel:'Explore features'}));
 const cards=nodes.filter(n=>n.type==='Pressable');
 assert.equal(cards.length,features.length+1);
 cards.slice(0,-1).forEach((c,i)=>{assert.equal(c.props.style.width,'31.5%');assert.equal(c.props.style.backgroundColor,'#171F36');assert.equal(c.props.style.borderWidth,.5);c.props.onPress();assert.equal(calls[i][1].k,features[i]);});
 cards.at(-1).props.onPress();assert.equal(calls.at(-1)[0],'explore');
 assert.equal((file.match(/<BusinessToolsGrid /g)||[]).length,2);
});
