const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(file,mockRequire=()=>{throw Error('unexpected import')}){
 const m={exports:{}};
 new Function('module','exports','require',ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports,mockRequire);
 return m.exports;
}
const {moveGeneralPhoto}=load('src/screens/businessSpace/generalPhotoOrder.ts');
test('move any of 48 saved media IDs to any position without mutating the original order',()=>{
 const ids=Array.from({length:48},(_,i)=>'media-'+i);
 const reordered=moveGeneralPhoto(ids,47,0);
 assert.equal(reordered[0],'media-47');assert.equal(reordered[1],'media-0');
 assert.equal(ids[0],'media-0');assert.deepEqual([...reordered].sort(),[...ids].sort());
 assert.deepEqual(moveGeneralPhoto(reordered,0,47),ids);
 assert.deepEqual(moveGeneralPhoto(ids,-1,0),ids);
 assert.deepEqual(moveGeneralPhoto(ids,0,48),ids);
 assert.deepEqual(moveGeneralPhoto(ids,1,1),ids);
});
test('native export chooses a folder before renewing authorization and saves actual JPEG bytes',async()=>{
 const steps=[],jpeg=new Uint8Array([255,216,255,217]);
 const oldFetch=global.fetch;
 global.fetch=async url=>{assert.equal(url,'https://signed.example/photo');steps.push('fetch');return new Response(jpeg,{headers:{'content-type':'image/jpeg'}})};
 try{
  const {downloadGeneralPhoto}=load('src/screens/businessSpace/generalPhotoDownload.ts',name=>name==='react-native'?{Platform:{OS:'ios'}}:{Directory:{pickDirectoryAsync:async()=>{steps.push('pick');return {createFile:(name,mime)=>{assert.match(name,/^wantiss-product-media-\d+\.jpg$/);assert.equal(mime,'image/jpeg');steps.push('create');return {write:async bytes=>{assert.deepEqual(bytes,jpeg);steps.push('write')}}}}}}});
  assert.equal(await downloadGeneralPhoto(async()=>{steps.push('authorize');return 'https://signed.example/photo'},'media'),true);
  assert.deepEqual(steps,['pick','authorize','fetch','create','write']);
 }finally{global.fetch=oldFetch}
});
test('canceled picker performs no authorization or download',async()=>{
 const {downloadGeneralPhoto}=load('src/screens/businessSpace/generalPhotoDownload.ts',name=>name==='react-native'?{Platform:{OS:'android'}}:{Directory:{pickDirectoryAsync:async()=>{throw Error('The file picker was cancelled by the user')}}});
 assert.equal(await downloadGeneralPhoto(()=>{throw Error('must not authorize')},'media'),false);
});
test('invalid type never writes an exported file',async()=>{
 const oldFetch=global.fetch;global.fetch=async()=>new Response('bad',{headers:{'content-type':'text/html'}});
 try{
  const {downloadGeneralPhoto}=load('src/screens/businessSpace/generalPhotoDownload.ts',name=>name==='react-native'?{Platform:{OS:'android'}}:{Directory:{pickDirectoryAsync:async()=>({createFile:()=>{throw Error('must not write')}})}});
  await assert.rejects(downloadGeneralPhoto(async()=>'https://signed.example/photos','media'),/PHOTO_DOWNLOAD_FORMAT/);
 }finally{global.fetch=oldFetch}
});
test('published ordering preserves stable media IDs and requires current authorized full permutation',()=>{
 const sql=read('supabase/migrations/20261218101717_wantiss_general_reorder_published_media.sql');
 assert.match(sql,/auth.uid\(\) is null or not coalesce\(wantiss_import_private.general_member/);
 assert.match(sql,/draft.revision is distinct from p_revision/);
 assert.match(sql,/cardinality\(p_media_ids\)>48/);
 assert.match(sql,/count\(distinct supplied.id\)/);
 assert.match(sql,/unique\(product_id,position\) deferrable initially immediate/);
 assert.match(sql,/update wantiss_import_private.general_catalogue_media as media\s+set position=ordered.pos/);
 assert.doesNotMatch(sql,/delete from|update wantiss_import_private.general_catalogue_skus|update wantiss_import_private.general_variant_media/i);
 const screen=read('src/screens/businessSpace/GeneralProductsWorkspace.tsx');
 assert.match(screen,/editable\|\|d.status==='published'/);
 assert.match(screen,/Save photo order/);assert.match(screen,/Make cover/);assert.match(screen,/Move to…/);
 assert.match(screen,/downloadGeneralPhoto\(async\(\)=>/);assert.match(screen,/fresh.find\(a=>a.id===asset.id\)/);
});
test('agents and both readmes reference canonical import instructions',()=>{
 for(const path of ['AGENTS.md','README.md','README_GENERAL_SHOPPING.md'])assert.match(read(path),/APIFY_IMPORT_AGENT_PROMPT.md/);
 const prompt=read('docs/general-import/APIFY_IMPORT_AGENT_PROMPT.md');
 for(const term of ['48-photo','private draft','Supplier size chart — shoe internal length (mm)','Supplier size chart — height/weight (cm/kg)','source SKU ID','Never dump every size×color','explicitly authorized publication'])assert.ok(prompt.includes(term),term);
});
