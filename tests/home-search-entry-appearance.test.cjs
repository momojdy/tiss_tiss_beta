const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react');
const source=fs.readFileSync('src/screens/Main/home/HomeSearchEntry.tsx','utf8');
const guideModule={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync('src/lib/shoppingGuideContent.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(guideModule,guideModule.exports);
const metrics=['popular','best_selling','most_saved','top_rated','repeat_purchases','newest','top_shops'];
const product={id:'actual-fixture-product',business_id:'actual-fixture-shop',merchant_name:'Studio shop',title:'Very long canvas shoe title for compact display',price_minor:1800,currency:'USD'};
const page={basis:'newest',tabs:[{id:'shoes',name_en:'Shoes',name_fr:'Chaussures',name_ht:'Soulye'}],suggestions:['Long suggested product title in two columns','Woven tote bag','Cotton shirt'],entries:[{rank:1,product}],has_more:true,next:{rankOffset:18,recentOffset:null,basis:'newest'},has_more_suggestions:false};
const palette={background:'#17131B',surface:'#221C27',raised:'#2D2533',ink:'#F5EFF6',muted:'#B7ABB9',line:'#3C3341',accent:'#F485D2'};
function fixture(dark=false,locale='en'){
 const state=[],refs=[],writes=[],calls=[];let index=0,refIndex=0;
 const hooks={...React,useState(initial){const i=index++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],x=>{state[i]=typeof x==='function'?x(state[i]):x;}];},useRef(initial){const i=refIndex++;return refs[i]??(refs[i]={current:initial});},useEffect(){}};
 const native={ActivityIndicator:'ActivityIndicator',Alert:{alert:(_title,_msg,buttons)=>buttons.at(-1).onPress()},FlatList:'FlatList',Keyboard:{dismiss(){}},KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'ios'},Pressable:'Pressable',ScrollView:'ScrollView',StyleSheet:{create:x=>x,hairlineWidth:.5,absoluteFill:{position:'absolute',top:0,left:0,bottom:0,right:0}},Text:'Text',TextInput:'TextInput',View:'View'};
 const modules={react:hooks,'react-native':native,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},'@expo/vector-icons':{Feather:'Icon'},'expo-image':{Image:'Image'},'@react-native-async-storage/async-storage':{setItem:(...args)=>{writes.push(args);return Promise.resolve();}},'../../../shared/appearance/mainStyles':{MAIN_DARK:palette},'../../../shared/appearance/useAppearance':{useMainAppearance:()=>({dark})},'../../../lib/wantissLanguage':{useWantissLanguage:()=>({locale})},'../../../lib/homeSearch':{validHomeSearchQuery:x=>!!x,HOME_QUERY_LIMIT:96},'../../../lib/goodiesDiscoveryRpc':{},'../../../lib/supabase':{},'../../../lib/marketSearch':{highlightedSearchParts:(term)=>[{text:term,match:false}]},'../../../lib/homeSearchEntry':{SEARCH_METRICS:metrics,SEARCH_BOARD_LIMIT:18,searchTerms:x=>x},'./GeneralCoverMedia':{GeneralCoverMedia:'GeneralCoverMedia',useGeneralCover:()=>({url:'https://fixture.invalid/real-cover.jpg'})},'../../../lib/shoppingGuideContent':guideModule.exports,'./homeConstants':{MAGENTA:'#BF008E',F_INTER:'System'}};
 const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText)(id=>{assert.ok(id in modules,id);return modules[id];},mod,mod.exports);
 const props={owner:'owner',marketId:'market',offline:false,initialQuery:'',history:['bag','shoes','clothes','hat','shirts','sandals'],photos:[{id:'history-photo',jpeg:'/9j/AA==',at:1}],onBack:()=>calls.push('back'),onSearch:q=>calls.push(['search',q]),onGuide:q=>calls.push(['guide',q]),onCapture:()=>calls.push(['capture','library']),onPhoto:p=>calls.push(['photo',p.id]),onProduct:p=>calls.push(['product',p.id]),onShop:p=>calls.push(['shop',p.business_id]),onClearHistory:()=>calls.push('clear'),onRemoveText:q=>calls.push(['delete',q]),onRemovePhoto:id=>calls.push(['deletePhoto',id])};
 function collect(x,out=[]){if(Array.isArray(x)){x.forEach(a=>collect(a,out));return out;}if(!React.isValidElement(x))return out;out.push(x);if(typeof x.type==='function')collect(x.type(x.props),out);else{collect(x.props.children,out);if(x.type==='FlatList'){collect(x.props.ListHeaderComponent,out);x.props.data.forEach((item,index)=>collect(x.props.renderItem({item,index}),out));collect(x.props.ListFooterComponent,out);}}return out;}
 function tree(){index=0;refIndex=0;return collect(mod.exports.HomeSearchEntry(props));}
 tree();
 const scope=JSON.stringify(['owner','market']);
 function seedBoard(metric='popular',basis=page.basis,department=null){state[9]={key:JSON.stringify(['owner','market',department,metric]),scope,page:{...page,basis},rows:page.entries};state[10]='ready';}
 seedBoard();state[11]={terms:page.suggestions,more:false,tabs:page.tabs,scope:JSON.stringify(['owner','market'])};state[12]='ready';
 return {tree,props,state,writes,calls,seedBoard};
}
const style=x=>Object.assign({},...[x].flat(Infinity).filter(Boolean));
const byId=(nodes,id)=>nodes.find(x=>x.props.testID===id);
const byLabel=(nodes,label)=>nodes.find(x=>x.type==='Pressable'&&x.props.accessibilityLabel===label);
const list=nodes=>nodes.find(x=>x.type==='FlatList');
test('compact search has a photo-first borderless chart, one-line terms and no heavy font weights',()=>{
 const f=fixture(),nodes=f.tree(),tile=byId(nodes,'home-search-rank-tile'),input=byId(nodes,'home-search-entry-input'),rankings=byId(nodes,'home-search-floating-rankings');
 assert.ok(tile&&input&&rankings);
 assert.equal(style(tile.props.style).borderWidth,undefined);assert.equal(style(tile.props.style).padding,4);
 const title=nodes.find(n=>n.type==='Text'&&n.props.children===product.title);assert.equal(title.props.numberOfLines,1);
 const suggested=nodes.find(n=>n.type==='Text'&&n.props.children===page.suggestions[0]);assert.equal(suggested.props.numberOfLines,1);assert.equal(suggested.props.ellipsizeMode,'tail');
 for(const text of nodes.filter(n=>n.type==='Text'))assert.ok(!['600','700','800','900','bold'].includes(style(text.props.style).fontWeight),'no bold search typography');
 const float=style(rankings.props.style);assert.equal(float.position,'absolute');assert.equal(float.left,12);assert.ok(float.minHeight<40);assert.equal(float.width,undefined);assert.ok(style(list(nodes).props.contentContainerStyle).paddingBottom>float.minHeight);
 assert.ok(byLabel(nodes,'Voice search'));assert.equal(nodes.some(x=>/feedback/i.test(String(x.props.accessibilityLabel??''))),false);
 assert.ok(nodes.some(x=>x.type==='Image'&&x.props.source?.uri==='https://fixture.invalid/real-cover.jpg'));
});
test('floating ranking visibility hides and restores live board without disabling search and persists owner preference',()=>{
 const f=fixture();let nodes=f.tree();byId(nodes,'home-search-floating-rankings').props.onPress();
 nodes=f.tree();assert.equal(list(nodes).props.data.length,0);assert.equal(byId(nodes,'home-search-floating-rankings').props.accessibilityLabel,'Show rankings');assert.ok(byId(nodes,'home-search-entry-input'));assert.equal(f.writes.at(-1)[0],'@wantiss/search-entry-visibility/v1/owner');assert.equal(JSON.parse(f.writes.at(-1)[1]).board,false);
 byId(nodes,'home-search-floating-rankings').props.onPress();nodes=f.tree();assert.equal(list(nodes).props.data.length,1);assert.equal(byId(nodes,'home-search-floating-rankings').props.accessibilityLabel,'Hide rankings');
 byId(nodes,'home-search-entry-input').props.onChangeText('canvas');nodes=f.tree();assert.equal(byId(nodes,'home-search-floating-rankings'),undefined);
});
test('existing photo, history, suggestion, guide and product actions remain reachable',()=>{
 const f=fixture();let nodes=f.tree();
 assert.equal(byId(nodes,'home-search-entry-add-photo'),undefined);byLabel(nodes,'Search with a photo').props.onPress(); // image button
 nodes.filter(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Search with a photo').at(-1).props.onPress();
 byLabel(nodes,'bag').props.onPress();byLabel(nodes,'bag').props.onLongPress();byLabel(nodes,'Show more').props.onPress();nodes=f.tree();assert.ok(byLabel(nodes,'sandals'));
 assert.equal(nodes.filter(n=>n.props?.testID==='home-search-entry-guide').length,1);assert.equal(byId(nodes,'home-search-entry-guide').props.accessibilityLabel,'Shopping guide '+page.suggestions[0]);byLabel(nodes,'Shopping guide '+page.suggestions[0]).props.onPress();byLabel(nodes,page.suggestions[0]).props.onPress();byId(nodes,'home-search-rank-tile').props.onPress();
 assert.deepEqual(f.calls,[['capture','library'],['photo','history-photo'],['search','bag'],['delete','bag'],['guide',page.suggestions[0]],['search',page.suggestions[0]],['product',product.id]]);
 byLabel(nodes,'Clear history').props.onPress();assert.equal(f.calls.at(-1),'clear');
});
test('all seven ranking controls still work, shop tiles open storefronts, pagination retained',()=>{
 const f=fixture();let nodes=f.tree();
 assert.equal(byId(nodes,'home-search-metric-options'),undefined);byId(nodes,'home-search-metric-toggle').props.onPress();nodes=f.tree();
 for(const label of ['Popular','Best sellers','Most saved','Top rated','Repeat buys','Newest listings','Top shops'])assert.ok(nodes.some(n=>n.type==='Text'&&n.props.children===label),label);
 const tab=nodes.find(n=>n.type==='Pressable'&&n.props.children?.props?.children==='Top shops');tab.props.onPress();f.seedBoard('top_shops','top_shops');nodes=f.tree();byId(nodes,'home-search-rank-tile').props.onPress();assert.deepEqual(f.calls.at(-1),['shop',product.business_id]);
 list(nodes).props.onEndReached();assert.deepEqual(f.state[5],page.next);
});
test('same compact design and floating hide label work in dark mode, French and Haitian Creole',()=>{
 for(const [locale,label] of [['fr','Masquer les classements'],['ht','Kache klasman']]){
  const f=fixture(true,locale),nodes=f.tree(),toggle=byId(nodes,'home-search-floating-rankings');assert.equal(toggle.props.accessibilityLabel,label);assert.equal(style(toggle.props.style).backgroundColor,palette.surface);assert.ok(nodes.some(n=>n.type==='SafeAreaView'&&style(n.props.style).backgroundColor===palette.background));
 }
});


test('empty history remains visible without invented searches and clear is disabled',()=>{
 const f=fixture();f.props.history=[];f.props.photos=[];const nodes=f.tree();
 assert.ok(nodes.some(n=>n.type==='Text'&&n.props.children==='Search history'));
 assert.ok(nodes.some(n=>n.type==='Text'&&n.props.children==='No recent searches'));
 assert.equal(byLabel(nodes,'Clear history').props.disabled,true);
 assert.equal(byId(nodes,'home-search-entry-add-photo'),undefined);
});
test('unranked products are honestly labelled and open details even on the shop board',()=>{
 const f=fixture();let nodes=f.tree();byId(nodes,'home-search-metric-toggle').props.onPress();nodes=f.tree();const tab=nodes.find(n=>n.type==='Pressable'&&n.props.children?.props?.children==='Top shops');tab.props.onPress();
 f.seedBoard('top_shops','top_shops');f.state[9].rows=[{rank:null,product}];nodes=f.tree();
 assert.ok(byLabel(nodes,'Discover · '+product.title));
 assert.ok(nodes.some(n=>n.type==='Text'&&n.props.children==='Recent listings'));
 byId(nodes,'home-search-rank-tile').props.onPress();assert.deepEqual(f.calls.at(-1),['product',product.id]);
 assert.equal(nodes.some(n=>n.type==='Text'&&n.props.children==='#null'),false);
});

test('live autocomplete uses a bounded dedicated RPC, preserves matching text, and passes filters and cancellation',async()=>{
 const code=ts.transpileModule(fs.readFileSync('src/lib/marketSearch.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const calls=[];const signal=new AbortController().signal;
 let payload={suggestions:['Tote bag','Tote bag','Canvas tote'],products:[],colors:['Pink','Pink'],categories:['Bags'],has_more:false};
 const modules={'./supabase':{supabase:{rpc:(name,params)=>({abortSignal:async s=>{calls.push([name,params,s]);return {data:payload,error:null};}})}},'./homeSearch':{validHomeSearchQuery:q=>!!q.trim()},'./homeSearchEntry':{searchTerms:terms=>[...new Set(terms)]}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>modules[name],mod,mod.exports);
 const api=mod.exports;
 const response=await api.readMarketSearch('market',' Tote ',signal,'suggestions');
 assert.deepEqual(response.suggestions,['Tote bag','Canvas tote']);
 assert.equal(calls[0][0],'wantiss_market_search_v4');assert.equal(calls[0][1].p_query,'Tote');assert.equal(calls[0][1].p_limit,10);assert.equal(calls[0][2],signal);
 assert.deepEqual(api.highlightedSearchParts('Canvas Tote Bag','tote bag'),[{text:'Canvas ',match:false},{text:'Tote',match:true},{text:' ',match:false},{text:'Bag',match:true}]);
 assert.deepEqual(api.highlightedSearchParts('C++ bag','C++'),[{text:'C++',match:true},{text:' bag',match:false}]);
 payload={...payload,products:[{...product,skus:[]}],has_more:true,metadata:{[product.id]:{units_30d:3,review_count:1,rating:5,photo_count:2,recent:true},unscoped:{units_30d:999}}};
 const page=await api.readMarketSearch('market','Tote',signal,'shops',{sort:'sales',category:'Bags',color:'Pink',stock:true,recent:true},24);
 assert.equal(page.products[0].id,product.id);assert.deepEqual(page.metadata,{[product.id]:{units_30d:3,review_count:1,rating:5,photo_count:2,recent:true}});assert.deepEqual(page.colors,['Pink']);assert.equal(page.has_more,true);
 assert.deepEqual(calls[1][1],{p_market_id:'market',p_query:'Tote',p_mode:'shops',p_sort:'sales',p_category:'Bags',p_color:'Pink',p_stock:true,p_recent:true,p_deals:false,p_offset:24,p_limit:24,p_attributes:{},p_min_price:null,p_max_price:null,p_currency:null});
 payload={...payload,attributes:{size:['Standard','Standard'],material:['Canvas'],unknown:['ignored']},price_ranges:[{currency:'USD',min:100,max:200},{currency:'bad',min:0,max:300}]};
 const priced=await api.readMarketSearch('market','Tote',signal,'products',{...api.DEFAULT_MARKET_FILTERS,sort:'price_asc',attributes:{size:'Standard'},minPrice:100,maxPrice:200,currency:'USD'});
 assert.deepEqual(priced.attributes,{size:['Standard'],material:['Canvas']});
 assert.deepEqual(priced.priceRanges,[{currency:'USD',min:100,max:200}]);
 assert.deepEqual(calls.at(-1)[1].p_attributes,{size:'Standard'});assert.equal(calls.at(-1)[1].p_min_price,100);assert.equal(calls.at(-1)[1].p_max_price,200);
 for(const mode of ['deals','browse','content']){
  payload={...payload,content:{[product.id]:{rating:5,body:'Approved review'},other:{rating:5,body:'Unscoped review'}}};
  const page=await api.readMarketSearch('market','Tote',signal,mode);
  assert.equal(calls.at(-1)[0],'wantiss_market_search_v5');assert.equal(calls.at(-1)[1].p_mode,mode);
  assert.deepEqual(page.content,mode==='content'?{[product.id]:{rating:5,body:'Approved review'}}:{});
 }
 assert.equal(api.displayedComparison({...product,compare_at_minor:null,price_minor:100,skus:[{price_minor:100,regular_price_minor:160,available:true}]}),160);
 assert.equal(api.displayedComparison({...product,compare_at_minor:null,price_minor:100,skus:[{price_minor:200,regular_price_minor:300,available:true}]}),0);
 payload={...payload,products:[{id:'invalid'}]};await assert.rejects(api.readMarketSearch('market','Tote',signal),/MARKET_SEARCH_INVALID/);
 await assert.rejects(api.readMarketSearch('market',' ',signal),/INVALID_SEARCH/);
});

test('market search migration preserves scoped catalogue visibility and reads real sale and variant data',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261218175358_wantiss_market_search_v2.sql','utf8');
 assert.match(sql,/account_allowed\(u\)/);assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);
 assert.match(sql,/p_mode='suggestions' then '\[\]'::jsonb else public.wantiss_general_product_cards/);
 assert.match(sql,/p_sort='sales'.*payment_state='paid'.*state='delivered'/);
 assert.match(sql,/k.active and k.stock>0/);assert.match(sql,/k.option_values/);
 assert.match(sql,/security invoker set search_path=''/);
 assert.match(sql,/revoke all on function public.wantiss_market_search_v2.*from public,anon,authenticated,service_role/);
 const results=fs.readFileSync('src/screens/Main/home/HomeSearchResults.tsx','utf8');
 assert.match(results,/onPreferencesChange/);assert.match(results,/readMarketSearch\(marketId,requestQuery,operation.signal,rpcMode,requestFilters,offset,generalResult\?\.sessionId/);
});

test('exact repetitive catalogue titles are expanded only with genuine broader hits',async()=>{
 const code=ts.transpileModule(fs.readFileSync('src/lib/marketSearch.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const queries=[],signal=new AbortController().signal;
 const rows={'Woven tote bag':['Woven tote bag'],'tote bag':['Woven tote bag','Canvas tote bag','Tote Bags'],'tote':['Woven tote bag','Canvas tote bag','Mini tote','Everyday tote']};
 const modules={'./supabase':{supabase:{rpc:(_,p)=>({abortSignal:async()=>{queries.push(p.p_query);return {data:{suggestions:rows[p.p_query]??[],products:[],categories:[],colors:[],has_more:false},error:null};}})}},'./homeSearch':{validHomeSearchQuery:q=>!!q.trim()},'./homeSearchEntry':{searchTerms:terms=>[...new Set(terms)].filter(Boolean)}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>modules[name],mod,mod.exports);
 const partial=[];const terms=await mod.exports.readMarketSuggestions('market','Woven tote bag',signal,t=>partial.push(t));
 assert.deepEqual(queries,['Woven tote bag','tote bag','tote']);
 assert.ok(terms.includes('Canvas tote bag'));assert.ok(terms.includes('Tote Bags'));assert.ok(terms.includes('Mini tote'));assert.ok(!terms.includes('Woven tote bag'));assert.ok(partial.length>=2);
 assert.deepEqual(await mod.exports.readMarketSuggestions('market','Nonexistent phrase',signal),[]);
});
test('editorial guide previews, expands, collapses back and closes; no heavy guide or search weights',()=>{
 const guide=fs.readFileSync('src/screens/Main/home/HomeShoppingGuide.tsx','utf8'),results=fs.readFileSync('src/screens/Main/home/HomeSearchResults.tsx','utf8'),cards=fs.readFileSync('src/screens/Main/home/MarketSearchPresentation.tsx','utf8');
 assert.match(guide,/if\(!expanded\)return <View/);assert.match(guide,/testID="shopping-guide-example"/);assert.match(results,/<ShoppingGuide[\s\S]*?expanded=\{guideMode==='expanded'\}[\s\S]*?\{resultsControls\}/);
 assert.match(results,/changeGuide\('preview'\)/);assert.match(results,/changeGuide\('closed'\)/);assert.match(results,/effectiveQuery=refinement\?\?query/);
 assert.doesNotMatch(guide+results+cards,/fontWeight:\s*['"](?:600|700|800|900|bold)['"]/);
 assert.match(cards,/aspectRatio:1,borderRadius:6/);
 assert.doesNotMatch(results,/row\.category,row\.merchant_name/);
});

test('owner-approved homepage presentation stays locked during search changes',()=>{
 const crypto=require('node:crypto'),manifest=JSON.parse(fs.readFileSync('docs/homepage/HOMEPAGE_UI_LOCK.json','utf8'));
 const {restoreChatNoticeReadSync}=require('./restore-main-appearance.cjs');
 for(const [file,expected] of Object.entries(manifest))assert.equal(crypto.createHash('sha256').update(restoreChatNoticeReadSync(file,fs.readFileSync(file,'utf8'))).digest('hex'),expected,'Protected homepage: '+file+' — explicit owner authorization is required before updating the lock');
});

test('new tabs use scoped publishable media and actual discount/review data before pagination',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261218183147_wantiss_market_search_v3.sql','utf8');
 assert.match(sql,/account_allowed\(u\)/);assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);
 assert.match(sql,/p_mode<>'deals' or exists/);assert.match(sql,/general_price\(c.id,k.price_minor,setting.general_commission_bps\)/);
 assert.match(sql,/k.active and k.stock>0/);assert.match(sql,/general_catalogue_media a/);assert.match(sql,/m.state='ready'/);
 assert.match(sql,/r.state='approved'/);assert.match(sql,/o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'/);
 assert.match(sql,/revoke all on function public.wantiss_market_search_v3.*from public,anon,authenticated,service_role/);
 assert.match(sql,/security invoker set search_path=''/);
});

test('v4 metadata and deals stay market-scoped and the guide scrolls with results',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261218184457_wantiss_market_search_v4.sql','utf8');
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);assert.match(sql,/not coalesce\(p_deals,false\)/);assert.match(sql,/o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'/);assert.match(sql,/r.state='approved'/);assert.match(sql,/revoke all on function public.wantiss_market_search_v4.*from public,anon,authenticated,service_role/);
 const result=fs.readFileSync('src/screens/Main/home/HomeSearchResults.tsx','utf8');assert.match(result,/stickyHeaderIndices=\{\[1\]\}/);assert.match(result,/y:guideHeight.current/);
});

test('category tabs are available from discovery before ranked and recent rows finish loading',()=>{
 const f=fixture();f.state[9]=undefined;f.state[10]='loading';
 const nodes=f.tree();
 assert.ok(nodes.some(n=>n.type==='Text'&&n.props.children==='Shoes'));
 assert.equal(list(nodes).props.data.length,0);
 f.props.marketId='different-market';
 assert.equal(f.tree().some(n=>n.type==='Text'&&n.props.children==='Shoes'),false,'market-specific tabs cannot leak');
});

test('shop summaries use authorized listings and approved seller-rating aggregates without invented rows',async()=>{
 const code=ts.transpileModule(fs.readFileSync('src/lib/marketSearch.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const representative={...product,skus:[{id:'sku',available:true,price_minor:1800}],compare_at_minor:2000};
 const second={...representative,id:'second'},different={...representative,id:'different',business_id:'other-shop'};
 const calls=[],updates=[],signal=new AbortController().signal;
 let valid=true;
 const modules={'./supabase':{supabase:{rpc:(name,p)=>({abortSignal:async s=>{calls.push([name,p,s]);return name==='wantiss_general_shop_discover'?{data:{products:[representative,second,second,different],shop_count:20}}:{data:{seller_rating:valid?4.25:99,seller_rating_count:valid?3:0}};}})}},'./homeSearch':{validHomeSearchQuery:q=>!!q.trim()},'./homeSearchEntry':{searchTerms:terms=>terms}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>modules[name],mod,mod.exports);
 const rows=await mod.exports.readMarketShopExamples('market','tote',[representative],signal,mod.exports.DEFAULT_MARKET_FILTERS,partial=>updates.push(partial));
 assert.deepEqual(rows[representative.business_id],{products:[representative,second],listingCount:20,sellerRating:4.25,sellerRatingCount:3});
 assert.ok(updates.length>=2);assert.ok(calls.every(call=>call[1].p_market_id==='market'&&call[2]===signal));
 valid=false;const noRating=await mod.exports.readMarketShopExamples('market','tote',[representative],signal,mod.exports.DEFAULT_MARKET_FILTERS);
 assert.equal(noRating[representative.business_id].sellerRating,undefined);
});
test('tab layouts and the recent empty state are intentionally separate',()=>{
 const cards=fs.readFileSync('src/screens/Main/home/MarketSearchPresentation.tsx','utf8'),results=fs.readFileSync('src/screens/Main/home/HomeSearchResults.tsx','utf8');
 assert.match(cards,/all:1,products:0.82,deals:0.82,recent:1,browse:0.74,content:0.86/);
 for(const part of ['CommerceResultCard','BrowseResultCard','ContentResultCard','search-shop-preview-strip','search-shop-metadata','SearchEmptyState'])assert.ok(cards.includes(part));
 assert.match(results,/recent:mode==='recent',sort:mode==='recent'\?'newest'/);assert.match(results,/filters.sort!==defaultTabFilters\(tab\).sort/);assert.match(results,/updateFilters\(defaultTabFilters\(tab\)\)/);assert.match(results,/savePreferences\(\{kind:value,tab:nextTab,filters:next,list:nextList,browseFocus:undefined\}\)/);assert.match(results,/defaultList=\(mode:MarketSearchTab\)=>mode==='content'/);assert.match(cards,/testID="search-recent-date"/);assert.match(results,/emptyCatalogue\?<SearchEmptyState/);
});

test('recent cards format authentic publication days compactly in all five locales',()=>{
 const mod={exports:{}};
 const src=fs.readFileSync('src/screens/Main/home/MarketSearchPresentation.tsx','utf8');
 new Function('require','module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText)(id=>id==='react'?React:id==='./homeConstants'?{F_INTER:'Inter',MAGENTA:'#BF008E'}:{},mod,mod.exports);
 const date=mod.exports.searchArrivalDate;
 const p={first_published_at:'2026-12-17T23:59:00Z',published_at:'2026-12-19T00:00:00Z'};
 for(const [locale,label] of Object.entries({en:'12/17',fr:'17/12',ht:'17/12',es:'17/12','zh-Hans':'12/17'}))assert.equal(date(p,locale),label);
 assert.equal(date({published_at:p.published_at}), '12/19');
 for(const invalid of [undefined,'','2026-02-30','2026-12-17-invalid','not a date'])assert.equal(date({published_at:invalid}),undefined);
 assert.match(src,/testID="search-recent-date"[^\n]+fontSize:10\.5,fontWeight:'400'/);
});
test('New arrivals and Browse have independently stacked Wantiss grids, selectable layouts and real product actions',()=>{
 const mod={exports:{}},src=fs.readFileSync('src/screens/Main/home/MarketSearchPresentation.tsx','utf8');
 const variantsModule={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync('src/lib/generalVariantOptions.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(()=>({}),variantsModule,variantsModule.exports);
 const factsModule={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync('src/lib/generalCardFacts.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(()=>variantsModule.exports,factsModule,factsModule.exports);
 const modules={react:React,'../../../lib/generalCardFacts':factsModule.exports,'react-native':{View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView'},'./homeConstants':{F_INTER:'Inter',MAGENTA:'#BF008E'},'../../../shared/appearance/mainStyles':{MAIN_DARK:palette},'../../../lib/generalCommerce':{generalMoney:(value,currency)=>currency+' '+(value/100).toFixed(2)},'../../../lib/marketSearch':{displayedComparison:p=>p.compare_at_minor??p.price_minor,MARKET_ATTRIBUTES:[]}};
 new Function('require','module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText)(id=>modules[id]??{},mod,mod.exports);
 const {SearchProductResults,marketSearchCopy}=mod.exports;
 const products=Array.from({length:5},(_,i)=>({...product,id:'recent-'+i,first_published_at:'2026-12-17T00:00:00Z',is_new:true,compare_at_minor:null}));
 const opened=[],props={products,marketId:'market',locale:'en',words:marketSearchCopy('en'),shops:false,tab:'recent',onProduct:p=>opened.push(p.id),onShop:p=>opened.push(p.business_id)};
 for(const dark of [false,true]){
  const grid=SearchProductResults({...props,dark,list:false});
  assert.equal(grid.props.testID,'market-search-grid');
  assert.equal(grid.props.style.flexDirection,'row');
  const cols=grid.props.children;
  assert.deepEqual(cols.map(col=>col.props.children.map(card=>card.props.product.id)),[['recent-0','recent-2','recent-4'],['recent-1','recent-3']]);
  const component=cols[0].props.children[0],card=component.type(component.props);
  assert.equal(card.props.style.flexDirection,'column');
  const [photo,details]=card.props.children;
  assert.equal(photo.props.style.width,'100%');
  const dateBadge=photo.props.children[1];assert.equal(dateBadge.props.children.props.children,'12/17');
  assert.equal(dateBadge.props.children.props.style.fontWeight,'400');
  const title=details.props.children[0];assert.equal(title.props.children.props.style.fontWeight,'400');assert.equal(title.props.children.props.style.color,dark?palette.ink:'#29232A');title.props.onPress();
  const shop=details.props.children.at(-1),shopLink=shop.type(shop.props);shopLink.props.onPress();
  const list=SearchProductResults({...props,dark,list:true});
  assert.equal(list.props.testID,'market-search-list');
  const listCard=list.props.children[0];assert.equal(listCard.type(listCard.props).props.style.flexDirection,'row');
 }
 assert.deepEqual(opened,['recent-0',product.business_id,'recent-0',product.business_id]);
 for(const dark of [false,true]){
  for(const columns of [3,2]){
   const grid=SearchProductResults({...props,dark,tab:'browse',list:true,browseColumns:columns});
   assert.equal(grid.props.testID,'market-search-browse');assert.equal(grid.props.children.length,columns);
   assert.deepEqual(grid.props.children.map(col=>col.props.children.map(card=>card.props.product.id)),columns===3?[['recent-0','recent-3'],['recent-1','recent-4'],['recent-2']]:[['recent-0','recent-2','recent-4'],['recent-1','recent-3']]);
   const first=grid.props.children[0].props.children[0],card=first.type(first.props);
   assert.equal(card.props.style.flexDirection,'column');
   assert.equal(card.props.children[0].props.style.width,'100%');
   const loading=mod.exports.SearchResultsLoading({dark,label:'Loading',tab:'browse',list:true,browseColumns:columns});
   assert.equal(loading.props.children[0].props.children.length,columns);
   const selected=[];
   const toolbar=mod.exports.SearchFilterBar({filters:{sort:'relevance'},setFilters:()=>{},dark,words:props.words,list:false,tab:'browse',browseColumns:columns,onBrowseColumns:v=>selected.push(v),onLayout:()=>{},onFilter:()=>{},onSection:()=>{}});
   const selector=toolbar.props.children[0].props.children[1];assert.equal(selector.props.testID,'search-browse-layout');
   for(const option of selector.props.children){const n=Number(option.props.testID.at(-1));assert.equal(option.props.accessibilityState.selected,n===columns);option.props.onPress();}
   assert.deepEqual(selected,[2,3]);
  }
 }

});
test('v5 applies price and variant filters before pagination with the same visible catalogue and currency',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261219032718_wantiss_market_search_v5.sql','utf8');
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);
 assert.match(sql,/av.sku_id=v.sku_id and av.key=a.key and av.value=a.value/);
 assert.match(sql,/pr.price>=p_min_price/);assert.match(sql,/pr.price<=p_max_price/);
 assert.match(sql,/x.currency=p_currency/);assert.match(sql,/price_asc.*price end asc/);
 assert.match(sql,/general_price\(x.id,k.price_minor/);assert.match(sql,/security invoker set search_path=''/);
 assert.match(sql,/revoke all on function public.wantiss_market_search_v5.*from public,anon,authenticated,service_role/);
 const ui=fs.readFileSync('src/screens/Main/home/MarketSearchPresentation.tsx','utf8');
 assert.match(ui,/search-inline-/);assert.match(ui,/search-full-filter/);
 assert.match(ui,/return list\|\|kind==='content'/);
});
