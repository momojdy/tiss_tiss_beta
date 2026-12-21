const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const migration=fs.readdirSync(path.join(root,'supabase/migrations')).find(name=>name.endsWith('_wantiss_general_favs_live.sql'));
const sql=read('supabase/migrations/'+migration);
test('General Favs uses the published General catalogue, immutable real author ownership and no seed publications',()=>{
 assert.match(sql,/general_publications/);
 assert.match(sql,/catalogue_visible\(c.id,m,u\)/);
 assert.match(sql,/general_member\(x.business_id,x.author_id\)/);
 assert.match(sql,/GENERAL_VERIFIED_PURCHASE_REQUIRED/);
 assert.match(sql,/state='approved'/);
 assert.match(sql,/general_favs_blocked/);
 assert.doesNotMatch(sql,/insert into .*general_favs_posts[^;]+values\s*\(\s*'/i);
});
test('Social RPCs are account-bound, bounded, private, market-scoped and authorization checked',()=>{
 assert.match(sql,/is_anonymous/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on wantiss_import_private.%I from public,anon,authenticated,service_role/);
 assert.match(sql,/grant execute on function %s to authenticated/);
 assert.match(sql,/primary key\(market_id,post_id,user_id\)/);
 assert.match(sql,/GENERAL_COMMENT_RATE/);
 assert.match(sql,/GENERAL_INVALID_REPLY/);
 assert.match(sql,/require_admin\('importer.moderation.review','manage'\)/);
 assert.match(sql,/wantiss_connection_action/);
 assert.match(sql,/wantiss_general_preference_change/);
});
test('Live Favs owns the existing Favs tab and uses identical shared rail, post, sheet and return-top presentation',()=>{
 const home=read('src/screens/Main/mainHomeScreen.tsx'),feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),shop=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.match(home,/const liveFollowingActive=!preview.enabled&&channel==='favs'/);
 assert.match(home,/suspended=\{followingActive\|\|liveFollowingActive\}/);
 assert.match(home,/liveFollowingActive&&!offline&&marketId&&addressBookOwner\?<View style=\{\{height:0\}\}/);
 assert.match(home,/renderFeed=\{\(\)=>null\}/);
 for(const name of ['followingFeedStyles','PreviewFollowingPost','PreviewFollowingShopAvatar','PreviewFollowingComments','PreviewFollowingCategories'])assert.ok(feed.includes(name));
 assert.doesNotMatch(feed,/FOLLOWING_POSTS|PREVIEW_PRODUCTS|selectPreviewProducts|createFollowingSession|sampleState|demoVoucher/);
 assert.match(feed,/onRequest\(\{kind:'saved'\}\)/);
 assert.match(feed,/kind:'shopCatalogue',product/);
 assert.match(shop,/request.kind==='saved'\)showSaved\(\)/);
 assert.match(shop,/request.kind==='shopCatalogue'\?'catalog':'home'/);
 assert.match(feed,/WalletPoints strict/);
});
test('Feed has actual loading, error, pagination, scope invalidation, durable writes and restart-safe comment request IDs',()=>{
 const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),api=read('src/lib/generalFavs.ts');
 for(const name of ['readFavs','readFavsAssets','engageFavs','recordFavsViews','readFavsComments','addFavsComment','actOnFavsComment','reportFavs'])assert.ok(feed.includes(name));
 assert.match(feed,/ticket===generation.current/);
 assert.match(feed,/onEndReached/);
 assert.match(feed,/readFavsComments\(marketId!,post.id/);
 assert.match(api,/readGeneralProductCards/);
 assert.match(api,/getGeneralPreviewMediaReader/);
 assert.match(feed,/readAbort.current\?\.abort\(\)/);
 assert.match(api,/getPublishedGeneralImages/);
 assert.doesNotMatch(api,/PREVIEW_PRODUCTS|FOLLOWING_POSTS|previewCatalog/);
});

test('Live filter uses only approved, started, nonexpired merchant broadcasts, with server-checked watch links',()=>{
 const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),api=read('src/lib/generalFavs.ts');
 assert.match(sql,/when 'live' then e.live_url is not null/);
 assert.match(sql,/live_started_at<=now\(\) and x.live_until>now\(\)/);
 assert.match(sql,/author_id=u and kind='merchant' and state='approved'/);
 assert.match(sql,/GENERAL_STREAM_ENDED/);
 assert.match(feed,/watchFavsStream\(marketId,post.id\)/);
 assert.match(feed,/Linking.openURL\(url\)/);
 assert.match(api,/wantiss_general_favs_stream/);
});

test('Real catalogue updates cycle all four approved layouts independently of canonical post IDs and authored choices',()=>{
 const file=fs.readdirSync(path.join(root,'supabase/migrations')).find(name=>name.endsWith('_wantiss_general_favs_layout_variety.sql'));
 const change=read('supabase/migrations/'+file),api=read('src/lib/generalFavs.ts'),feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx');
 assert.match(change,/row_number\(\) over\(partition by business_id order by published_at desc,id\)/);
 for(const layout of ['portrait','mosaic2','mosaic3','prices'])assert.ok(change.includes("'"+layout+"'"));
 assert.match(change,/when p.authored then p.layout/);
 assert.match(change,/s.business_id=p.business_id and s.category is not distinct from p.category/);
 assert.match(change,/s.id<>p.id/);
 assert.match(change,/display_product_ids/);
 assert.match(change,/from page p join presentation d on d.id=p.id/);
 assert.match(api,/post.authored\?post.layout:post.display_layout\?\?post.layout/);
 assert.match(api,/page.posts.flatMap\(favsDisplayProducts\)/);
 assert.match(feed,/favsDisplayProducts\(post\).flatMap/);
 assert.match(feed,/post.product_ids.includes\(item.id\)/);
 assert.doesNotMatch(change,/insert into|update wantiss_import_private|delete from/i);
});

test('Favs removes the entire display-options control and does not leave an empty row',()=>{
 const files=['src/screens/Main/home/GeneralFollowingFeed.tsx','src/screens/Main/home/discovery/PreviewFollowingFeed.tsx'];
 const record=require('../docs/homepage/WTX_DEC21_FAVS_OPTIONS_REMOVAL.json');
 const {restoreMobileSession}=require('./restore-main-appearance.cjs');
 for(const file of files){
  const source=read(file);
  assert.doesNotMatch(source,/>Display options<|following-display-options|accessibilityLabel="Display options"|<FollowingDots\/>/);
  assert.match(source,/\{selectedLabel\?<View style=\{\[s\.previewLine,\{justifyContent:'flex-end'\}\]\}><Pressable[^\n]*setSellerFilter\(undefined\);setFilter\('all'\);[^\n]*<\/Pressable><\/View>:null\}/);
  assert.equal(restoreMobileSession(file,source).includes('>Display options<'),true);
  assert.throws(()=>restoreMobileSession(file,source+'\n// unauthorized change'),/Owner-authorized (?:complete Favs options control removal|stationary pull refresh)/);
  assert.ok(record.files[file]);
 }
 assert.doesNotMatch(read(files[0]),/setOverlay\(\{kind:'options'\}\)/);
 assert.match(read(files[1]),/>Preview states</);
});
