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
