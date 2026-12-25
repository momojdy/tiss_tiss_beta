const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const load=(path,deps={})=>{const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(id=>deps[id]??{},mod,mod.exports);return mod.exports;};
const model=load('src/lib/generalVariantOptions.ts');
const facts=load('src/lib/generalCardFacts.ts',{'./generalVariantOptions':model});
test('legacy 64-SKU romper shows 16 color/design choices and 4 sizes, preserving IDs',()=>{
 const rows=Array.from({length:16},(_,c)=>[59,66,73,80].map(size=>({id:c+'-'+size,name:'Color: Design '+c+'; Size: '+size+' cm',available:true,stock:100,priceMinor:322}))).flat();
 const groups=model.buildGeneralVariantGroups(rows);
 assert.deepEqual(groups.map(g=>[g.label,g.choices.length]),[['Color',16],['Size',4]]);
 let selected=model.chooseGeneralVariant(rows,groups,{},0,groups[0].choices[0].id);
 assert.equal(selected.options.sku,'');
 selected=model.chooseGeneralVariant(rows,groups,selected.draft,1,groups[1].choices[2].id);
 assert.equal(selected.sku.id,'0-73');
 const f=facts.generalCardFacts({skus:rows.map(r=>({...r,price_minor:r.priceMinor}))});
 assert.equal(f.availableOptions,16);assert.equal(f.optionLabels.length,16);assert.ok(f.optionLabels.every(l=>!l.includes('Size:')));
});
test('legacy explicit slash-size grouping remains lossless and ambiguous names are not parsed',()=>{
 const rows=['Bear / Size 59','Bear / Size 66','Rabbit / Size 59','Rabbit / Size 66'].map((name,i)=>({id:String(i),name,available:i!==3,stock:i===3?0:5,priceMinor:350}));
 const groups=model.buildGeneralVariantGroups(rows);
 assert.deepEqual(groups.map(g=>g.choices.length),[2,2]);
 const rabbit=groups[0].choices.find(c=>c.label==='Rabbit');
 const next=model.chooseGeneralVariant(rows,groups,{},0,rabbit.id);
 assert.equal(model.chooseGeneralVariant(rows,groups,next.draft,1,groups[1].choices.find(c=>c.label==='66').id),null);
 assert.equal(model.legacyGeneralOptionValues('Red / Blue'),null);
 assert.equal(model.buildGeneralVariantGroups([...rows,{...rows[0],id:'duplicate'}])[0].id,'variant');
});
test('Browse falls back to the authenticated catalogue RPC when personalization returns malformed data, without dropping filters',async()=>{
 const calls=[];
 const valid={products:[{id:'real',business_id:'store',title:'Tote bag',merchant_name:'Store',price_minor:500,skus:[]}],categories:[],colors:[],suggestions:[],has_more:false};
 const marketSearch=load('src/lib/marketSearch.ts',{'./supabase':{supabase:{rpc:(name,args)=>({abortSignal:async()=>{calls.push({name,args});return {data:name.endsWith('v6')?{products:null}:valid,error:null};}})}},'./homeSearch':{validHomeSearchQuery:()=>true},'./homeSearchEntry':{searchTerms:rows=>rows}});
 const filters={...marketSearch.DEFAULT_MARKET_FILTERS,color:'Black',stock:true,attributes:{size:'M'}};
 const result=await marketSearch.readMarketSearch('market','Tote bag',new AbortController().signal,'browse',filters,0,{});
 assert.equal(result.products[0].id,'real');assert.deepEqual(calls.map(c=>c.name),['wantiss_market_search_v6','wantiss_market_search_v5']);
 assert.equal(calls[1].args.p_mode,'browse');assert.equal(calls[1].args.p_color,'Black');assert.equal(calls[1].args.p_stock,true);assert.deepEqual(calls[1].args.p_attributes,{size:'M'});
});
