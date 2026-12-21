const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
function model(path){
 const source=fs.readFileSync(path,'utf8'),m={exports:{}};
 new Function('module','exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports,()=>{throw Error('unexpected runtime dependency')});
 return m.exports;
}
const {filterVisualProducts,visualCategories,DEFAULT_VISUAL_FILTERS}=model('src/lib/homeVisualSearchModel.ts');
const {generalShoppingText}=model('src/lib/generalShoppingCopy.ts');
const products=[
 {id:'a',title:'Chemise bleue',source_title:'Blue shirt',category:'shirts',display_category:'Chemises',merchant_name:'A',currency:'USD',price_minor:3000,delivered_units:3},
 {id:'b',title:'T-shirt rouge',source_title:'Red shirt',category:'shirts',display_category:'Chemises',merchant_name:'B',currency:'USD',price_minor:1000,delivered_units:12},
 {id:'c',title:'Sac à main',source_title:'Handbag',category:'bags',display_category:'Sacs',merchant_name:'C',currency:'HTG',price_minor:700,delivered_units:4},
 {id:'d',title:'Robe',source_title:'Dress',category:'dress',display_category:'Robes',merchant_name:'D',currency:'USD',price_minor:1000}
];
const ids=rows=>rows.map(p=>p.id);
test('visual relevance follows the eligible server order without mutating input',()=>{
 assert.deepEqual(ids(filterVisualProducts(products,DEFAULT_VISUAL_FILTERS)),['a','b','c','d']);
 assert.deepEqual(ids(products),['a','b','c','d']);
});
test('accent-insensitive refinement uses localized and original titles, categories and real shop names',()=>{
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,query:'sac a main'})),['c']);
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,query:'blue shirt'})),['a']);
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,query:'chemises red',category:'shirts'})),['b']);
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,query:'nonexistent'})),[]);
 assert.deepEqual(visualCategories(products),[{id:'shirts',label:'Chemises'},{id:'bags',label:'Sacs'},{id:'dress',label:'Robes'}]);
});
test('sales and price use actual returned fields with stable relevance and no currency conversion',()=>{
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,sort:'sales'})),['b','c','a','d']);
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,sort:'priceLow'})),['b','d','a','c']);
 assert.deepEqual(ids(filterVisualProducts(products,{...DEFAULT_VISUAL_FILTERS,sort:'priceHigh'})),['a','b','d','c']);
});
test('new tags and photo search controls have five locale entries, including count substitution',()=>{
 const labels=['JUST IN','NEW','SHOWCASE','SHOP','New arrivals','New arrivals calendar','{count} new','{count} products','Live','Followed shops','Saved finds','Rewards','Unavailable','Save {amount}','Current seller','Price drops','Back in stock','New promotions','Search with a photo','Photo search results','Change photo','Take a photo','Choose from photos','Filter visual matches','Best match','Most sold','Filter','Sort','Price: low to high','Price: high to low','No matches for these filters','Searching your photo…','Photo search unavailable. Try again.','Too many photo searches. Try again later.'];
 for(const key of labels)for(const locale of ['en','fr','ht','es','zh-Hans']){
  const text=generalShoppingText(key,locale,{count:12,amount:'USD 3.00'});
  assert.ok(text.trim(),key+' '+locale);
  assert.doesNotMatch(text,/\{(?:count|amount)\}/);
  // Some cognates are naturally identical across languages; require all new
  // distinctive badge and capture copy to differ rather than English fallback.
  if(locale!=='en'&&['JUST IN','NEW','SHOWCASE','SHOP','New arrivals calendar','Search with a photo','Filter visual matches','Searching your photo…'].includes(key))assert.notEqual(text,key,key+' '+locale);
 }
 assert.equal(generalShoppingText('JUST IN','ht'),'FÈK RIVE');
 assert.equal(generalShoppingText('JUST IN','zh-Hans'),'新品');
});
test('affected shared badges and arrivals display use the reactive locale, not hard-coded English',()=>{
 const read=path=>fs.readFileSync(path,'utf8');
 const tile=read('src/screens/Main/home/discovery/PreviewPrimitives.tsx'),arrivals=read('src/screens/Main/home/discovery/PreviewStorefrontScreen.tsx'),feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx');
 assert.match(tile,/t\('JUST IN'\)/);assert.match(tile,/t\('SHOWCASE'\)/);assert.doesNotMatch(tile,/>JUST IN<|>SHOWCASE</);
 assert.match(arrivals,/t\('New arrivals calendar'\)/);assert.match(arrivals,/dayLabel\(day,locale\)/);assert.match(feed,/t\('\{count\} new',\{count:data.new_count\}\)/);
 assert.match(read('src/screens/Main/home/GeneralArrivals.tsx'),/generalEngagementLabel\(product,locale\)/);
});
test('photo results reuse scoped real catalogue cards and the 100px themed header',()=>{
 const ui=fs.readFileSync('src/screens/Main/home/HomeVisualSearchView.tsx','utf8');
 assert.match(ui,/height:100,flexDirection:'row',alignItems:'flex-end'/);
 assert.match(ui,/GeneralCoverMedia marketId=\{marketId\} ownerId=\{ownerId\}/);
 assert.match(ui,/VisualProductGrid products=\{matches\}/);
 assert.match(ui,/onProduct=\{onProduct\} onShop=\{onShop\}/);
 assert.doesNotMatch(ui,/PREVIEW_PRODUCTS|previewCatalog|dummy|mockProduct/);
});
test('Goodies retains Lokalité for the legacy Localities display while keeping canonical category IDs',()=>{
 const source=fs.readFileSync('src/features/Goodies/content.ts','utf8');
 assert.match(source,/groceries: \(\) => 'Lokalité'/);
 assert.match(source,/id === 'groceries' && \/\^localities\$\/i\.test\(translated\.trim\(\)\)\) return 'Lokalité'/);
 assert.match(source,/id: c.id, name: categoryDisplayName\(c.id, c.name\)/);
});

test('scanning has no titled header and the results have one compact thumbnail/search/close row',()=>{
 const ui=fs.readFileSync('src/screens/Main/home/HomeVisualSearchView.tsx','utf8');
 assert.match(ui,/if\(photo&&busy&&!cropSearching\)return <PhotoScan/);
 assert.match(ui,/testID="visual-results-search-row"/);
 assert.match(ui,/testID="visual-photo-scanning"/);
 assert.doesNotMatch(ui,/s\.acquire|Photo search results|Choose an image of the item you want to find/);
 assert.match(ui,/onPress=\{onTake\}/);
 assert.match(ui,/iconButton\('x','Close',onClose\)/);
 assert.match(ui,/Animated\.loop/);
 assert.match(ui,/visual-product-photo[^\n]*?aspectRatio:1/);
 assert.match(ui,/resizeMode="cover" style=\{StyleSheet.absoluteFill\}/);
});
