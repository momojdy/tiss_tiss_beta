const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const m={exports:{}};new Function('module','exports',ts.transpileModule(read('src/lib/generalSizeGuide.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {readGeneralSizeGuide,matchGeneralSize}=m.exports;
test('shoe guidance never fabricates unprovided sizes or confuses internal length with foot length',()=>{
 const sizes=['36','37','38','39','40','41','42','43','44','45'];
 const chart=readGeneralSizeGuide('Supplier size chart — shoe internal length (mm): 39=245; 40=250; 41=255; 42=260; 43=265; 44=270.',sizes);
 assert.equal(chart.rows.length,6);assert.equal(matchGeneralSize(chart,sizes,255),'41');assert.equal(matchGeneralSize(chart,sizes,230),null);assert.equal(matchGeneralSize(chart,['39'],255),null);
 assert.equal(readGeneralSizeGuide('Size 36–45',sizes),null);assert.equal(readGeneralSizeGuide('Supplier size chart — shoe internal length (mm): 39=245; 46=270.',sizes),null);
});
test('garment guides use seller ranges, reject ambiguous measurements, and hide unsupported sizes',()=>{
 const guide=readGeneralSizeGuide('Supplier size chart — height/weight (cm/kg): S=155-165/45-55; M=160-175/50-65.',['S','M']);
 assert.equal(matchGeneralSize(guide,['S','M'],162,52),null);
 assert.equal(matchGeneralSize(guide,['S','M'],170,62),'M');
 assert.equal(matchGeneralSize(guide,['S'],170,62),null);
});
test('all General photo count paths allow 48, still guarded by limits and unique ordering',()=>{
 const limit=read('supabase/migrations/20261218100058_wantiss_general_raise_photo_limit_to_48.sql'),published=read('supabase/migrations/20261218100402_wantiss_general_catalogue_gallery_48.sql');
 assert.match(limit,/lim integer:=48/);assert.match(limit,/least\(48,coalesce\(p.max_assets,48\)\)/);
 assert.match(limit,/cardinality\(p_media_ids\)>48/);assert.match(limit,/GENERAL_MEDIA_NOT_SELECTED/);assert.match(published,/position between 1 and 48/);
 assert.match(read('supabase/functions/wantiss-merchant-manager/tools.ts'),/photo_ids: z.array\(id\).max\(48\)/);
});
test('authorized image signing is batched and hero is bounded to adjacent photos',()=>{
 const edge=read('supabase/functions/wantiss-general-media/index.ts'),screen=read('src/screens/Main/home/discovery/PreviewProductScreen.tsx');
 assert.match(edge,/createSignedUrls\(\[\.\.\.new Set<string>\(media.map\(a=>a.path\)\)\],300\)/);
 assert.match(screen,/Math.abs\(index-mediaIndex\)<=1/);assert.match(screen,/defer=\{!!catalogue&&!detailsReady\}/);
 assert.match(read('src/screens/Main/home/GeneralCoverMedia.tsx'),/galleryPending/);
 assert.match(read('src/screens/Main/home/discovery/PreviewPrimitives.tsx'),/cachePolicy="memory"/);
});
test('localized descriptions never control supplier size data; preserve decimal ranges and canonical SKU labels',()=>{
 const chart=readGeneralSizeGuide('Supplier size chart — height/weight (cm/kg): M=160-165/45-52.5; 2XL=175-180/70-80; 3XL=180-185/80-90.',['M','XXL','XXXL']);
 assert.equal(chart.rows[0].weight[1],52.5);assert.equal(matchGeneralSize(chart,['XXL'],178,75),'XXL');assert.equal(chart.rows[2].size,'XXXL');
 assert.equal(readGeneralSizeGuide('Supplier size chart — height/weight (cm/kg): 2XL=175-180/70-80; XXL=180-185/80-90.',['XXL']),null);
 assert.match(read('src/screens/Main/home/GeneralProductPresentation.tsx'),/product\.source_description\?\?product\.description/);
});
test('native garment measurements preserve decimals, reject unknown columns and do not generalize mixed garments',()=>{
 const {readGeneralGarmentTables}=m.exports;
 const src='Supplier garment measurements (cm; length/chest/shoulder/sleeve length): M 70/108/49/21.5; 2XL 76/120/53.5/23. Manual tolerance 1–3 cm.';
 const tables=readGeneralGarmentTables(src,['M','XXL']);
 assert.equal(tables[0].rows[1].size,'XXL');assert.equal(tables[0].rows[0].measurements[3],21.5);
 assert.deepEqual(readGeneralGarmentTables('Separate supplier option is different.\n'+src,['M','XXL']),[]);
 assert.deepEqual(readGeneralGarmentTables('Supplier garment measurements (cm; invented): M 70/108; L 71/109.',['M','L']),[]);
 assert.deepEqual(readGeneralGarmentTables(src,['M']),[]);
});
test('reviewed size evidence is source-scoped, keeps unknown units, and never creates SKU options',()=>{
 const {readVerifiedGarmentTables}=m.exports;
 const table={scope:'featured',unit:'unlabelled',part:'top',columns:['chest','center back length'],rows:[
  {size:'M',measurements:[108,69]},{size:'2XL',measurements:[120,75]},{size:'5XL',measurements:[132,79]}]};
 const result=readVerifiedGarmentTables([table],['M','XXL']);
 assert.deepEqual(result[0].rows.map(r=>r.size),['M','XXL']);assert.equal(result[0].unit,'unlabelled');
 assert.deepEqual(readVerifiedGarmentTables([{...table,scope:'any'}],['M','XXL']),[]);
 assert.deepEqual(readVerifiedGarmentTables([{...table,rows:[{size:'M',measurements:[108,-1]},{size:'2XL',measurements:[120,75]}]}],['M','XXL']),[]);
 assert.deepEqual(readVerifiedGarmentTables([table],['M']),[]);
 const sql=read('supabase/migrations/20261225082308_wantiss_general_source_backed_size_evidence.sql');
 assert.match(sql,/enable row level security/);assert.match(sql,/catalogue_visible\(c.id,p_market_id,auth.uid\(\)\)/);assert.match(sql,/require_admin\('importer.moderation.review','view'\)/);
 assert.match(sql,/s\.apify_snapshot->'description_images'->>e\.image_index=e\.source_url/);
 assert.doesNotMatch(sql,/update wantiss_import_private\.general_catalogue/);
});
test('source size aliases with trailing punctuation match existing seller SKUs',()=>{
 const {readVerifiedGarmentTables}=m.exports;
 const table={scope:'featured',unit:'cm',part:'garment',columns:['length','chest'],rows:[{size:'M',measurements:[67,100]},{size:'2XL',measurements:[75,120]}]};
 assert.deepEqual(readVerifiedGarmentTables([table],['M.','Xxl.'])[0].rows.map(r=>r.size),['M.','Xxl.']);
});
test('truncated published photo ordering preserves every approved asset and all existing authorization gates',()=>{
 const sql=read('supabase/migrations/20261225083538_wantiss_general_published_gallery_prefix_compatibility.sql');
 assert.match(sql,/general_member\(p_business_id,auth.uid\(\)\)/);
 assert.match(sql,/draft.revision is distinct from p_revision/);
 assert.match(sql,/draft.status='published' and draft.rights_confirmed and cardinality\(p_media_ids\)=24/);
 assert.match(sql,/cardinality\(approved_ids\) between 25 and 48/);
 assert.match(sql,/not exists\(select 1 from unnest\(p_media_ids\) u\(id\) where not \(u.id=any\(approved_ids\)\)\)/);
 assert.match(sql,/where not \(u.id=any\(p_media_ids\)\) order by u.pos/);
 assert.match(sql,/cardinality\(p_media_ids\)>48/);
 assert.match(sql,/where product_id=listing.id order by media_id/);
 assert.doesNotMatch(sql,/delete from wantiss_import_private.general_catalogue_media/);
});
