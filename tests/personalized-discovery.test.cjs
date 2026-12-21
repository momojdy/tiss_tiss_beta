const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function model(cards,ids){
 const source=read('src/lib/personalizedDiscovery.ts'),m={exports:{}};
 const modules={'./supabase':{supabase:{rpc:(name,args)=>{assert.equal(name,'wantiss_general_discovery_ids');assert.equal(args.p_market_id,'market');return Promise.resolve({data:ids,error:null});}}},'./generalCommerce':{generalOperationId:()=> 'seed',readGeneralProductCards:cards}};
 new Function('module','exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports,name=>modules[name]);
 return m.exports;
}
test('discovery revisits use a ten minute absence, not ordinary scrolling',()=>{
 const {discoveryIsStale,DISCOVERY_AWAY_MS}=model(async()=>[],[]);
 assert.equal(DISCOVERY_AWAY_MS,600000);
 assert.equal(discoveryIsStale(undefined,1),false);assert.equal(discoveryIsStale(0,599999),false);assert.equal(discoveryIsStale(0,600000),true);
});
test('snapshot pagination follows the ranked IDs, skips unavailable pages and never duplicates cards',async()=>{
 const ids=Array.from({length:65},(_,i)=>String(i));
 const requested=[];
 const m=model(async(_,page)=>{requested.push(page);return page.filter(id=>Number(id)>=30).map(id=>({id})).reverse();},[...ids,ids[0]]);
 const first=await m.freshDiscovery('market');
 assert.deepEqual(first.ids,ids);assert.equal(first.next,60);assert.equal(first.more,true);
 assert.deepEqual(first.rows.map(x=>x.id),ids.slice(30,60));
 const second=await m.discoveryPage('market',first.ids,first.next);
 assert.deepEqual(second.rows.map(x=>x.id),ids.slice(60));assert.equal(second.more,false);
 assert.equal(requested.length,3);assert.equal(new Set(requested.flat()).size,65);
});
test('all unfiltered lanes start fresh sessions while selected filters and sorted searches stay scoped',()=>{
 const home=read('src/screens/Main/home/GeneralShopping.tsx'),favs=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),search=read('src/screens/Main/home/HomeSearchResults.tsx'),catalogue=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 assert.match(home,/freshDiscovery\(marketId\)/);assert.match(home,/discoveryPage\(marketId,order.ids,order.next\)/);assert.match(home,/useDiscoveryReturn\(showFeed/);
 assert.match(favs,/filter==='all'&&category==='All'&&!sellerFilter/);assert.match(favs,/readFavs\(marketId,filter,category,sellerFilter,start,controller.signal,seed\)/);
 assert.match(search,/useDiscoveryReturn\(generalEnabled&&tab==='browse'&&filters.sort==='relevance'/);
 assert.match(catalogue,/freshDiscovery\(marketId,categoryId\)/);
 assert.match(catalogue,/if\(active\)void recordGeneralProductView\(marketId,current.current\)/);
});
test('visual other-seller results have a separate qualified candidate pool and use cropped photo context',()=>{
 const sql=read('supabase/migrations/20261221145729_wantiss_personalized_discovery_and_seller_matches.sql');
 assert.match(sql,/'other_seller_product_ids'/);assert.match(sql,/v.business_id<>source_business/);
 assert.match(sql,/v.taxonomy_category_id=source_taxonomy or v.category=source_category/);
 assert.match(sql,/having min\(bit_count[\s\S]*?<=120/);
 assert.match(sql,/general_visible_catalogue_ids\(p_market_id,p_actor,null,null\)/);
 const sheet=read('src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx');
 assert.match(sheet,/tab==='sellers'\?otherSellers:live/);assert.match(sheet,/item.sellerId!==product.sellerId/);
 const edge=read('supabase/functions/wantiss-general-visual-search/index.ts');
 assert.match(edge,/p_product_id:input.product_id\?\?null/);
 assert.match(edge,/wantiss_general_visual_upload_permit/);
});
test('server affinity is market/account scoped, honors opt-out/reset and allows exploration',()=>{
 const sql=read('supabase/migrations/20261221145729_wantiss_personalized_discovery_and_seller_matches.sql');
 assert.match(sql,/v.viewer_id=u and v.market_id=m/);assert.match(sql,/x.buyer_id=u and x.market_id=m/);
 assert.match(sql,/p.buyer_id=u and p.market_id=m and not p.enabled/);assert.match(sql,/p.reset_at/);
 assert.match(sql,/when lane=1 then pos\*5 else pos\+\(pos-1\)\/4/);
 assert.match(sql,/general_visible_catalogue_ids\(m,u,null,null\)/);
 assert.match(sql,/revoke all on function public.wantiss_general_discovery_ids\(uuid,uuid,text\) from public,anon,authenticated,service_role/);
 const fixed=read('supabase/migrations/20261221145936_wantiss_browse_snapshot_top_level_cte.sql');
 assert.match(fixed,/then browse_score/);assert.match(fixed,/ranked_ids=\(select ordered from snapshot\)/);
 assert.doesNotMatch(fixed,/result := \(\s*with candidates/);
});
