'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function load(p){const m={exports:{}};new Function('module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);return m.exports;}
const {CATEGORY_BRANDS,categoryThemeIconSources}=load('src/lib/homeCarouselContract.ts');
const cms=load('src/lib/wantissHomeContent.ts');
test('all 20 category assets resolve independently through the published CMS contract',()=>{
 const payload={},assets=[];
 for(const b of CATEGORY_BRANDS){const k='cat_'+cms.homeCategorySlug(b.label);payload[k+'_asset_key']=k+'-light';payload[k+'_dark_asset_key']=k+'-dark';for(const theme of ['light','dark'])assets.push({asset_key:k+'-'+theme,url:'https://example.test/'+k+'-'+theme});}
 const copy=cms.mergeHomeCopy(payload),images=cms.resolveHomeImages(copy,assets);
 for(const b of CATEGORY_BRANDS){const k='cat_'+cms.homeCategorySlug(b.label),l=images[k+'_asset_key'],d=images[k+'_dark_asset_key'];assert.ok(l&&d);assert.deepEqual(categoryThemeIconSources(l,d,'original',false),[l,'original']);assert.deepEqual(categoryThemeIconSources(l,d,'original',true),[d,l,'original']);assert.deepEqual(categoryThemeIconSources(l,undefined,'original',true),[l,'original']);assert.deepEqual(categoryThemeIconSources(undefined,d,'original',true),[d,'original']);assert.equal(cms.mergeHomeCopy({})[k+'_dark_asset_key'],'');}
});
test('the actual category renderer uses authored dark artwork first and masks only the audited original fallback',()=>{
 const icon=read('src/lib/HomeCategoryIcon.tsx'),carousel=read('src/screens/Main/home/MainDragCarousel.tsx');
 assert.match(icon,/categoryThemeIconSources\(override===CAROUSEL_BASE\+item.file\?original:override,darkOverride,original,dark\)/);
 assert.match(carousel,/darkOverride=\{im\['cat_'\+slug\+'_dark_asset_key'\]\} dark=\{dark\}/);
 assert.match(icon,/dark&&loaded&&uri===pinnedBase\+item.file&&uri!==darkOverride\?masks.icons\[item.file\]/);
 assert.doesNotMatch(icon,/tintColor/);
 const masks=JSON.parse(read('src/lib/homeCategoryGradientMasks.json'));assert.equal(Object.keys(masks.icons).length,20);assert.equal(Object.values(masks.icons).filter(x=>x.path).length,19);
 assert.match(icon,/width:52,height:52,borderRadius:26/);
});
test('sample listings default to internal design builds and remain off in production',()=>{
 const hook=read('src/screens/Main/home/discovery/useHomeDesignPreview.ts');
 const expr=hook.match(/export const homeDesignPreviewAvailable=\(\)=> ([^;]+);/)[1];
 const eligible=new Function('__DEV__','process','return '+expr);
 assert.equal(eligible(true,{env:{}}),true);assert.equal(eligible(false,{env:{EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW:'1'}}),true);assert.equal(eligible(false,{env:{EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW:'0'}}),false);assert.equal(eligible(false,{env:{}}),false);
 const profiles=JSON.parse(read('eas.json')).build;
 assert.equal(profiles.production.env.EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW,'0');
 assert.equal(profiles['design-preview'].distribution,'internal');
 assert.equal(profiles['design-preview'].env.EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW,'1');
 const home=read('src/screens/Main/mainHomeScreen.tsx');
 assert.match(home,/homeDesignPreviewAvailable\(\)&&!preview.enabled\?<HomePreviewModeBar/);
 assert.match(home,/preview.enabled\?<DiscoveryPreviewFeed/);
});

test('native product photos use a measured frame and in-flow 10dp backing rather than nested absolute sizing',()=>{
 const s=read('src/screens/Main/home/discovery/PreviewPrimitives.tsx');
 assert.match(s,/onLayout=\{Platform.OS==='web'\?undefined:event=>/);
 assert.match(s,/width:nativeFrame\?\.width\?\?'100%',height:nativeFrame\?\.height\?\?'100%'/);
 assert.match(s,/nativeBackedTile:\{width:'100%',padding:10\}/);
 assert.match(s,/nativeBackedTileImage:\{flex:1,alignSelf:'stretch',borderRadius:7\}/);
 assert.match(s,/source=\{useFallback \? fallbackImage : source\}/);
});
