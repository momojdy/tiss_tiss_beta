const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const m={exports:{}};new Function('module','exports',ts.transpileModule(read('src/lib/generalCategoryModel.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {taxonomyIndex,categoryName,searchGeneralCategories,taxonomyToken}=m.exports;
const row=(id,parent_id,name_en,sort_order,is_leaf,name_fr=null,name_ht=null)=>({id,parent_id,name_en,name_fr,name_ht,sort_order,is_leaf,product_count:0,cover_product_id:null});
const rows=[
 row('department',null,'Bags',2,false,'Sacs','Sak'),
 row('other',null,'Shoes',1,false,'Chaussures','Soulye'),
 row('group','department','Handbags',1,false),
 row('family','group','Small bags',1,false),
 row('crossbody','family','Crossbody bags',1,true,'Sacs bandoulière'),
 row('shoe','other','Boots',1,true),
 row('extra','crossbody','Specialization',1,true)
];
test('parent hierarchy is stable, sibling order is sorted, arbitrary depth is supported',()=>{
 const index=taxonomyIndex(rows);
 assert.deepEqual(index.children.get(null).map(x=>x.id),['other','department']);
 assert.deepEqual(index.path('extra').map(x=>x.id),['department','group','family','crossbody','extra']);
 assert.deepEqual(index.path('absent'),[]);
});
test('category names use translated values with English fallback and search matches breadcrumbs',()=>{
 assert.equal(categoryName(rows[0],'ht'),'Sak');
 assert.equal(categoryName(rows[4],'ht'),'Crossbody bags');
 assert.equal(categoryName(rows[4],'fr'),'Sacs bandoulière');
 assert.equal(searchGeneralCategories(rows,'crossbody bags','en',true)[0].id,'crossbody');
 assert.ok(searchGeneralCategories(rows,'handbags','en',true).every(x=>x.is_leaf));
 assert.ok(searchGeneralCategories(rows,'Sacs bandoulière','fr',true).some(x=>x.id==='crossbody'));
 assert.deepEqual(searchGeneralCategories(rows,'missing','fr'),[]);
 assert.equal(taxonomyToken('crossbody'),'@taxonomy:crossbody');
});
test('all three consumer-side routes use the shared server category contract',()=>{
 const home=read('src/screens/Main/mainHomeScreen.tsx'),shopping=read('src/screens/Main/home/GeneralShopping.tsx'),vendor=read('src/screens/businessSpace/GeneralProductsWorkspace.tsx'),api=read('src/lib/generalCategories.ts');
 assert.match(home,/id==='categories'.*openGeneral\(\{kind:'categories'\}\)/);
 assert.match(shopping,/kind:'categoryResults',categoryId:node.id/);
 assert.match(api,/wantiss_general_categories/);
 assert.match(api,/wantiss_general_category_products/);
 assert.match(vendor,/taxonomyToken\(categoryId\)/);
 assert.match(vendor,/!categoryReady/);
});
test('migration contains exactly the approved four-level seed, scoped visibility, and permission guard',()=>{
 const sql=read('supabase/migrations/20261218123416_wantiss_general_shared_category_taxonomy.sql');
 const seed=sql.split('insert into wantiss_import_private.general_categories(id,parent_id,name_en,sort_order) values\n')[1].split(';')[0].split('\n');
 assert.equal(seed.length,3360);
 assert.equal(seed.filter(x=>/^\('[^']+',null,/.test(x)).length,25);
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,auth.uid\(\)\)/);
 assert.match(sql,/return public.wantiss_general_product_cards\(p_market_id,ids\)/);
 assert.match(sql,/require_admin\('importer.moderation.review','manage'\)/);
 assert.match(sql,/GENERAL_CATEGORY_LEAF_REQUIRED/);
 assert.match(sql,/general_catalogue_taxonomy_before/);
 assert.doesNotMatch(sql,/update wantiss_import_private.settings/i);
});

test('all browsing categories have a unique direct image, while exact product types do not inherit artwork',()=>{
 const sql=read('supabase/migrations/20261218123416_wantiss_general_shared_category_taxonomy.sql');
 const seed=sql.split('insert into wantiss_import_private.general_categories(id,parent_id,name_en,sort_order) values\n')[1].split(';')[0].split('\n');
 const parsed=seed.map(line=>{
  const match=line.match(/^\('([^']+)',(null|'[^']+'),'((?:[^']|'')*)',(\d+)\)[,;]?$/);
  assert.ok(match,'Invalid category row');
  return row(match[1],match[2]==='null'?null:match[2].slice(1,-1),match[3].replaceAll("''","'"),Number(match[4]),true);
 });
 const parents=new Set(parsed.map(n=>n.parent_id));
 const seeds=fs.readdirSync('supabase/migrations').filter(p=>p.includes('wantiss_general_distinct_category_art_')||p.includes('wantiss_general_category_thumbnail_and_health'));
 const media=seeds.map(p=>read('supabase/migrations/'+p)).join('\n');
 const assets=[...media.matchAll(/^\('([^']+)',decode\('([A-Za-z0-9+/=]+)','base64'\)\)[,;]?$/gm)];
 assert.equal(assets.length,713);
 const curated=new Set(assets.map(x=>x[1]));
 assert.equal(curated.size,713);
 const hashes=new Set(assets.map(x=>require('node:crypto').createHash('sha256').update(Buffer.from(x[2],'base64')).digest('hex')));assert.equal(hashes.size,713);
 const jpeg=require('jpeg-js');
 for(const [,id,base64] of assets){
  const bytes=Buffer.from(base64,'base64');
  assert.ok(bytes.length<=65536&&bytes.length>=64,id);
  const decoded=jpeg.decode(bytes,{useTArray:true});
  assert.equal(decoded.width,192,id);assert.equal(decoded.height,192,id);
 }
 for(const node of parsed){node.is_leaf=!parents.has(node.id);node.thumbnail_revision=curated.has(node.id)?1:null;}
 const index=taxonomyIndex(parsed);
 const levels={};let leaves=0;
 for(const node of parsed){
  const path=index.path(node.id);
  assert.equal(path.at(-1).id,node.id);
  assert.equal(path[0].parent_id,null);
  assert.equal(path.length,new Set(path.map(n=>n.id)).size);
  assert.ok(path.length>=1&&path.length<=4);
  levels[path.length]=(levels[path.length]??0)+1;
  if(node.is_leaf)leaves++;
  const art=m.exports.directCategoryArt(node);
  if(node.is_leaf)assert.equal(art,undefined,node.id);else assert.deepEqual(art,{id:node.id,revision:1},node.id);
 }
 assert.equal(index.byId.size,3360);assert.deepEqual(levels,{1:25,2:157,3:531,4:2647});assert.equal(leaves,2647);
 const allFashion=searchGeneralCategories(parsed,'fashion','en',true);
 assert.ok(allFashion.length>60);
 assert.equal(new Set(allFashion.map(n=>n.id)).size,allFashion.length);
 const browser=read('src/screens/Main/home/general-category-browser.tsx'),picker=read('src/screens/businessSpace/general-category-picker.tsx');
 assert.match(browser,/results\.slice\(page\*80,\(page\+1\)\*80\)/);
 assert.match(picker,/choices\.slice\(actualPage\*60,\(actualPage\+1\)\*60\)/);
 assert.match(browser,/onPress=\{\(\)=>choose\(group\)\}/);
 assert.match(browser,/thumbnail_revision!=null/);
 assert.match(browser,/node\.is_leaf&&node\.cover_product_id/);
 assert.doesNotMatch(read('src/lib/generalCategoryArt.ts'),/nearestCategoryArt|index\.path/);
});
test('thumbnail selection uses category\'s own ID and revision, with accent-insensitive multilingual search',()=>{
 const artRows=rows.map(x=>({...x,thumbnail_revision:x.id==='department'?1:x.id==='family'?7:null}));
 const index=taxonomyIndex(artRows);
 assert.deepEqual(m.exports.directCategoryArt(index.byId.get('crossbody')),undefined);
 assert.deepEqual(m.exports.directCategoryArt(index.byId.get('family')),{id:'family',revision:7});
 assert.equal(m.exports.artKey({id:'family',revision:7}),'family:7');
 assert.equal(m.exports.directCategoryArt(index.byId.get('shoe')),undefined);
 const multilingual=[{...rows[0],name_fr:'Sacs à main'}];
 assert.equal(searchGeneralCategories(multilingual,'sacs a main','en')[0].id,'department');
});
test('category media is bounded and staff protected; results narrow branch before visibility; work queue stays tenant scoped',()=>{
 const media=read('supabase/migrations/20261218130523_wantiss_general_category_thumbnail_and_health.sql');
 const perf=read('supabase/migrations/20261218131011_wantiss_general_category_filter_performance.sql');
 const work=read('supabase/migrations/20261218131408_wantiss_general_category_classification_queue.sql');
 assert.match(media,/general_category_thumbnails enable row level security/);
 assert.match(media,/octet_length\(custom_jpeg\) between 64 and 65536/);
 assert.match(media,/require_admin\('importer.moderation.review','manage'\)/);
 assert.match(media,/p_expected_revision/);assert.match(media,/general_category_events/);
 assert.match(perf,/candidates as materialized/);assert.match(perf,/catalogue_visible\(c.id,p_market_id,auth.uid\(\)\)/);
 assert.match(work,/general_member\(p_business_id,auth.uid\(\)\)/);
 assert.match(work,/d.business_id=p_business_id/);
 assert.match(read('src/screens/businessSpace/GeneralProductsWorkspace.tsx'),/wantiss_general_list_category_work/);
});
