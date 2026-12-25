const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function load(name,deps={}){
 const code=ts.transpileModule(read(name),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(name=>{assert.ok(name in deps,name);return deps[name];},mod,mod.exports);
 return mod.exports;
}
test('General JUST IN expires exactly 14 days after first publication, including on republication',()=>{
 const {isGeneralJustIn,GENERAL_JUST_IN_MS}=load('src/lib/generalJustIn.ts');
 const first=Date.parse('2026-12-04T10:00:00Z');
 const product={first_published_at:new Date(first).toISOString(),published_at:'2026-12-18T10:00:00Z',is_new:true};
 assert.equal(GENERAL_JUST_IN_MS,14*24*60*60*1000);
 assert.equal(isGeneralJustIn(product,first-1),false);
 assert.equal(isGeneralJustIn(product,first),true);
 assert.equal(isGeneralJustIn(product,first+GENERAL_JUST_IN_MS-1),true);
 assert.equal(isGeneralJustIn(product,first+GENERAL_JUST_IN_MS),false);
 assert.equal(isGeneralJustIn({...product,is_new:false},first),false);
 assert.equal(isGeneralJustIn({...product,first_published_at:undefined},first),false);
});
test('every server catalogue badge is 14 days without shortening the arrivals calendar',()=>{
 const migration=read('supabase/migrations/20261218083536_wantiss_general_just_in_fourteen_days.sql');
 assert.equal((migration.match(/first_published_at > now\(\)-interval '336 hours'\)/g)||[]).length,3);
 assert.match(migration,/c\.published_at,c\.first_published_at,/);
 assert.match(migration,/p_recent or c.first_published_at>=now\(\)-interval '30 days'/);
 assert.match(migration,/generate_series\(0,30\)/);
 assert.doesNotMatch(migration,/update wantiss_import_private\.settings/i);
});
test('General Home and shopping preview omit only the redundant expand tap target',()=>{
 const live=read('src/screens/Main/home/GeneralShopping.tsx');
 const tile=live.slice(live.indexOf('function CatalogueProductTile'),live.indexOf('export function GeneralProductGrid'));
 assert.match(tile,/onPress=\{onOpen\}/);
 assert.doesNotMatch(tile,/onDiscover=/);
 const preview=read('src/screens/Main/home/discovery/DiscoveryPreviewFeed.tsx');
 assert.match(preview,/onPress=\{\(\) => onDiscover\(product\.id\)\}/);
 assert.doesNotMatch(preview,/onDiscover=\{\(\) => onDiscover\(product\.id\)\}/);
});
test('large saved carts and wishlists respect the product-card RPC batch limit',async()=>{
 const calls=[];
 const {readGeneralProductCards}=load('src/lib/generalCommerce.ts',{'./visualSearchLimit':load('src/lib/visualSearchLimit.ts'),'./generalShopChat':load('src/lib/generalShopChat.ts'),'./supabase':{supabase:{rpc:(name,args)=>{
  calls.push({name,args});const result=Promise.resolve({data:args.p_product_ids.filter(id=>id!=='withdrawn').map(id=>({id})),error:null});
  return Object.assign(result,{abortSignal:()=>result});
 }}}});
 const ids=Array.from({length:215},(_,i)=>String(i));ids.push('withdrawn','0');
 const rows=await readGeneralProductCards('market',ids);
 assert.deepEqual(calls.map(call=>call.args.p_product_ids.length),[100,100,16]);
 assert.ok(calls.every(call=>call.name==='wantiss_general_product_cards'&&call.args.p_market_id==='market'));
 assert.deepEqual(rows.map(row=>row.id),ids.slice(0,215));
 assert.deepEqual(await readGeneralProductCards('market',[]),[]);
});
test('search and shop saves use the shared General collection chooser',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 assert.match(host,/onSave=\{toggleListingSave\} onMessage=/);
 assert.match(host,/onToggleSave=\{preferences.ready\?toggleListingSave:undefined\}/);
 assert.match(adapter,/if\(row&&preferences.ready\)onSave\(row\)/);
 assert.match(adapter,/if\(row\)onToggleSave\?\.\(row\)/);
});
test('80 catalogue SKUs render ten design/color choices and eight separately ordered sizes',()=>{
 const model=load('src/lib/generalVariantOptions.ts');
 const designs=['Headphones','Scooter','Cross','Swing','Motorcycle'],colors=['White','Black'],sizes=['S','M','L','XL','2XL','3XL','4XL','5XL'];
 const skus=designs.flatMap(design=>colors.flatMap(color=>sizes.map(size=>({id:[design,color,size].join('/'),name:[design,color,size].join(' / '),optionValues:{size,color,design},priceMinor:6400,stock:20,available:true}))));
 const groups=model.buildGeneralVariantGroups(skus);
 assert.deepEqual(groups.map(g=>[g.label,g.choices.length]),[['Design / Color',10],['Size',8]]);
 assert.deepEqual(groups[1].choices.map(c=>c.label),sizes);
 const draft=model.readVariantDraft(groups,{sku:'Headphones/White/2XL'});
 const color=groups[0].choices.find(c=>c.label==='Motorcycle – Black');
 const selected=model.chooseGeneralVariant(skus,groups,draft,0,color.id);
 assert.equal(selected.options.sku,'Motorcycle/Black/2XL');
 const size=groups[1].choices.find(c=>c.label==='5XL');
 const next=model.chooseGeneralVariant(skus,groups,selected.draft,1,size.id);
 assert.equal(next.sku.id,'Motorcycle/Black/5XL');
});
test('sparse or sold-out combinations never silently switch a buyer size or submit a nonexistent SKU',()=>{
 const model=load('src/lib/generalVariantOptions.ts');
 const skus=[
  {id:'white-s',name:'White S',optionValues:{color:'White',size:'S'},available:true,stock:5,priceMinor:1000},
  {id:'black-s',name:'Black S',optionValues:{color:'Black',size:'S'},available:false,stock:0,priceMinor:1000},
  {id:'black-m',name:'Black M',optionValues:{color:'Black',size:'M'},available:true,stock:2,priceMinor:1100,photoIndex:3},
 ];
 const groups=model.buildGeneralVariantGroups(skus);
 const draft=model.readVariantDraft(groups,{sku:'white-s'});
 const black=groups[0].choices.find(c=>c.label==='Black');
 const next=model.chooseGeneralVariant(skus,groups,draft,0,black.id);
 assert.equal(next.options.sku,'');
 assert.equal(next.draft.size,undefined);
 const invalid=groups[1].choices.find(c=>c.label==='S');
 assert.equal(model.chooseGeneralVariant(skus,groups,next.draft,1,invalid.id),null);
 const m=groups[1].choices.find(c=>c.label==='M');
 const chosen=model.chooseGeneralVariant(skus,groups,next.draft,1,m.id);
 assert.equal(chosen.sku.id,'black-m');
 assert.equal(chosen.sku.stock,2);
 assert.equal(chosen.sku.photoIndex,3);
 assert.deepEqual(model.readVariantDraft(groups,chosen.options),chosen.draft);
});
test('legacy SKUs without structured metadata retain an honest SKU selector rather than parsing names',()=>{
 const model=load('src/lib/generalVariantOptions.ts');
 const rows=[{id:'one',name:'Special kit',stock:3,available:true,priceMinor:2000},{id:'two',name:'Refill',stock:2,available:true,priceMinor:1000}];
 const groups=model.buildGeneralVariantGroups(rows);
 assert.equal(groups.length,1);
 assert.equal(groups[0].label,'Variant');
 assert.equal(model.chooseGeneralVariant(rows,groups,{},0,'two').options.sku,'two');
});
test('detail, quick Add and full preparation use the same live SKU grouping and the canonical checkout identity',()=>{
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.equal((adapter.match(/renderOptions:variantPicker|renderOptions=\{variantPicker/g)||[]).length,3);
 assert.match(adapter,/optionValues:sku.option_values/);
 assert.match(adapter,/stock:sku.stock\?\?0/);
 assert.match(host,/const sku_id=selection.options.sku/);
 assert.match(host,/sku\.id===direct.selection.options.sku/);
 assert.match(read('src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx'),/allSelections\.every\(row=>canAddGeneralSelection\(\[\],row,catalogue.variants\)\)/);
});

// Shared General regression from the explicit legacy option and Browse repair.
require('./general-legacy-options-repair.test.cjs');
