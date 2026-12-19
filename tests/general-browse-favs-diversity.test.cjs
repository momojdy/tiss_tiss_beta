const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const read=path=>fs.readFileSync(path,'utf8');
const mod={exports:{}};
new Function('require','module','exports',ts.transpileModule(read('src/lib/generalCardFacts.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(()=>({}),mod,mod.exports);
const {generalCardTitle,generalCardFacts}=mod.exports;
test('generic catalogue names use only the recorded supplier title, never order or shipping copy',()=>{
 const a={title:'Tote bag',description:'Ceekay Original Niche Design Black Underarm Tote Bag for Women, Simple Commuter Shoulder Bag with Metal Buckle Decoration\n\nOptions: Black\nMinimum order: 2'};
 const b={title:'Tote bag',description:'Ceekay Mint Green Soft Tote Bag with Zip Closure\nOptions: Green'};
 assert.match(generalCardTitle(a),/Black Underarm Tote Bag/);
 assert.match(generalCardTitle(b),/Mint Green Soft Tote Bag/);
 assert.notEqual(generalCardTitle(a),generalCardTitle(b));
 assert.doesNotMatch(generalCardTitle(a),/Original|Niche|Minimum order|Options:/);
 assert.equal(generalCardTitle({title:'Tote bag',description:'Options: Tote bag in pink only'}),'Tote bag');
 assert.equal(generalCardTitle({title:'Tote bag',description:'Different product'}),'Tote bag');
});
test('only available real SKU options and colors are exposed',()=>{
 const f=generalCardFacts({skus:[{available:true,name:'Black',option_values:{Color:'Black'}},{available:true,name:'Mint',option_values:{Color:'Mint'}},{available:false,name:'Blue',option_values:{Color:'Blue'}},{available:true,name:'Default variant',option_values:null}]});
 assert.deepEqual(f,{inStock:true,availableOptions:3,colors:['Black','Mint'],optionLabels:['Black','Mint']});
 assert.deepEqual(generalCardFacts({skus:[]}),{inStock:false,availableOptions:0,colors:[],optionLabels:[]});
});
test('Browse and search arrivals use real facts and horizontal native paging',()=>{
 const src=read('src/screens/Main/home/MarketSearchPresentation.tsx');
 assert.match(src,/horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled/);
 assert.match(src,/onScrollBeginDrag=\{\(\)=>\{if\(!gallery\)void loadGallery\(\)/);
 assert.match(src,/metadata\.units_30d>0/);
 assert.match(src,/metadata\.review_count>0/);
 assert.match(src,/displayedComparison\(product\)/);
 assert.match(src,/generalCardTitle\(product\)/);
 assert.match(src,/search-card-facts/);
 assert.match(read('src/screens/Main/home/GeneralArrivals.tsx'),/merch=\{product\.merchant_name\}/);
 assert.match(read('src/screens/Main/home/GeneralCoverMedia.tsx'),/previews:\(id:string\)=>previews\.read\(id\)/);
});
test('signature menu uses compact intrinsic height without removing actions',()=>{
 const src=read('src/shared/featurePalette/PaletteQuickMenu.tsx');
 assert.match(src,/compact\?\{flexGrow:0,flexShrink:1\}/);
 assert.match(src,/primaryQuickActions\.map/);assert.match(src,/secondaryQuickActions\.map/);
 assert.match(read('src/screens/Main/home/GeneralSignatureMenu.tsx'),/regularTypography compact/);
 assert.match(read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx'),/regularTypography compact/);
});
test('shop diversity runs before pagination with deterministic priority and no response schema leak',()=>{
 const file=fs.readdirSync('supabase/migrations').find(p=>p.endsWith('_wantiss_general_favs_diverse_order.sql'));
 assert.ok(file);
 const sql=read('supabase/migrations/'+file);
 assert.match(sql,/general_favs_actor\(\)/);
 assert.match(sql,/general_favs_sources\(m,u\)/);
 assert.match(sql,/row_number\(\) over\(partition by coalesce\(e.business_id::text,e.author_key\)/);
 assert.match(sql,/order by r.shop_round,r.shop_priority desc,r.shop_shuffle,r.business_id,r.id offset p_offset limit 20/);
 assert.match(sql,/order by p.shop_round,p.shop_priority desc,p.shop_shuffle,p.business_id,p.id/);
 assert.match(sql,/to_jsonb\(p\)-'shop_round'-'shop_priority'-'shop_shuffle'/);
});
test('the live arrival enhancement reverses to the exact previously approved preview source',()=>{
 const crypto=require('node:crypto'),record=JSON.parse(read('docs/homepage/WTX_DEC19_LIVE_ARRIVAL_METADATA.json')).files;
 const file='src/screens/Main/home/discovery/PreviewStorefrontScreen.tsx',entry=record[file],current=Buffer.from(read(file));
 const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 assert.equal(blob(current),entry.after);
 let prior=current;for(const [offset,length,previous] of [...entry.reverseEdits].reverse())prior=Buffer.concat([prior.subarray(0,offset),Buffer.from(previous),prior.subarray(offset+length)]);
 assert.equal(blob(prior),entry.before);
 assert.equal(entry.before,JSON.parse(read('docs/homepage/WTX_DEC19_COMMITTED_LIVE_INTEGRATION.json')).files[file].after);
});
