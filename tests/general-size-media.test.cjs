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
