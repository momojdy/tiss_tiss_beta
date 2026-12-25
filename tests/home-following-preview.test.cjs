const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),directory=path.join(root,'src/screens/Main/home/discovery');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8'));
const {restoreGeneralEngagement,restoreSearchRecentGrid,restoreMainAppearance,restoreProtectedSurface,restoreOriginalHomeSurface,restoreRecentAccountAndWishlist}=require('./restore-main-appearance.cjs');
function gitBlob(file,restore=restoreProtectedSurface){
 const current=fs.readFileSync(path.join(root,file),'utf8');
 const bytes=Buffer.from(restore(file,current));
 return crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
test('WTX-TB-003 freezes existing approved Home source, with exact authorized integrations',()=>{
 assert.equal(manifest.authorizedIntegration.length,8);
 assert.ok(Object.keys(manifest.protected).length>=100);
 for(const [file,hash] of Object.entries(manifest.protected))assert.equal(gitBlob(file,restoreOriginalHomeSurface),hash,'Protected surface changed: '+file);
 for(const entry of manifest.authorizedIntegration){assert.notEqual(entry.before,entry.after);assert.equal(manifest.protected[entry.path],entry.after);}
});
test('Dec 19 authorized reconciliation retains original source hashes and rejects every unapproved edit',()=>{
 const record=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SEARCH_FAVS_RECONCILED.json'),'utf8'));
 assert.deepEqual(Object.keys(record.files).sort(),[
  'App.tsx','src/screens/Main/home/HomeSearchResults.tsx','src/screens/Main/home/discovery/PreviewFollowingActionsSheet.tsx',
  'src/screens/Main/home/discovery/PreviewFollowingPost.tsx','src/screens/Main/mainHomeScreen.tsx'
 ].sort());
 for(const [file,entry] of Object.entries(record.files)){
  const current=fs.readFileSync(path.join(root,file),'utf8');
  assert.equal(gitBlob(file,restoreSearchRecentGrid),entry.after);
  assert.equal(gitBlob(file,restoreOriginalHomeSurface),manifest.protected[file]);
  assert.throws(()=>restoreOriginalHomeSurface(file,current+'\n// unauthorized change'),/Owner-authorized General quantity pricing|Owner-authorized Fit District supplier size evidence|Owner-authorized live Group Buy without checkout|Owner-authorized personalized discovery|Owner-authorized chat notice read sync|Owner-authorized visual quota and footprint|Owner-authorized visual search and unread completion|Owner-authorized (?:Me icons, Footprints and crop search|shopping tags and photo search|Android, Browse and pull stability|stationary pull refresh|complete Favs options control removal|Favs options label removal|pull presentation correction|General localization|shopper functional continuity|pull refresh correction|live read latency improvements|search and Favs integration reconciliation|New arrivals grid|live engagement icons|search feedback and footprints|channel hub navigation boundary|Footprints feature Channels navigation)|Pre-existing committed General live integration/);
 }
});
test('New arrivals grid authorization preserves the preceding exact search host and rejects other edits',()=>{
 const record=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SEARCH_RECENT_GRID.json'),'utf8'));
 const file='src/screens/Main/home/HomeSearchResults.tsx',entry=record.files[file],current=fs.readFileSync(path.join(root,file),'utf8');
 assert.deepEqual(Object.keys(record.files),[file]);
 assert.equal(gitBlob(file,restoreGeneralEngagement),entry.after);
 assert.equal(gitBlob(file,restoreSearchRecentGrid),JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_COMMITTED_LIVE_INTEGRATION.json'),'utf8')).files[file].before);
 assert.equal(gitBlob(file,restoreOriginalHomeSurface),manifest.protected[file]);
 assert.throws(()=>restoreOriginalHomeSurface(file,current+'\n// unauthorized change'),/Owner-authorized General quantity pricing|Owner-authorized Fit District supplier size evidence|Owner-authorized live Group Buy without checkout|Owner-authorized personalized discovery|Owner-authorized chat notice read sync|Owner-authorized visual quota and footprint|Owner-authorized visual search and unread completion|Owner-authorized Me icons, Footprints and crop search|Owner-authorized shopping tags and photo search|Owner-authorized Android, Browse and pull stability|Owner-authorized stationary pull refresh|Owner-authorized complete Favs options control removal|Owner-authorized Favs options label removal|Owner-authorized pull presentation correction|Owner-authorized General localization|Owner-authorized shopper functional continuity|Owner-authorized pull refresh correction|Owner-authorized live read latency improvements|Owner-authorized New arrivals grid|Owner-authorized live engagement icons|Owner-authorized search feedback and footprints|Owner-authorized channel hub navigation boundary|Owner-authorized Footprints feature Channels navigation/);
});
test('preceding independently committed General live integration restores exact historical source',()=>{
 const record=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_COMMITTED_LIVE_INTEGRATION.json'),'utf8'));
 assert.equal(Object.keys(record.files).length,5);
 for(const [file,entry] of Object.entries(record.files)){
  const current=fs.readFileSync(path.join(root,file),'utf8');
  assert.equal(gitBlob(file,restoreSearchRecentGrid),entry.before);
  assert.equal(gitBlob(file,restoreOriginalHomeSurface),manifest.protected[file]);
  assert.throws(()=>restoreOriginalHomeSurface(file,current+'\n// unauthorized change'),/Owner-authorized General quantity pricing|Owner-authorized Fit District supplier size evidence|Owner-authorized live Group Buy without checkout|Owner-authorized personalized discovery|Owner-authorized chat notice read sync|Owner-authorized visual quota and footprint|Owner-authorized visual search and unread completion|Owner-authorized Me icons, Footprints and crop search|Owner-authorized shopping tags and photo search|Owner-authorized Android, Browse and pull stability|Owner-authorized stationary pull refresh|Owner-authorized complete Favs options control removal|Owner-authorized Favs options label removal|Owner-authorized pull presentation correction|Owner-authorized General localization|Owner-authorized shopper functional continuity|Owner-authorized pull refresh correction|Owner-authorized live read latency improvements|Owner-authorized New arrivals grid|Pre-existing committed General live integration|Owner-authorized live arrivals metadata|Owner-authorized live engagement icons|Owner-authorized search feedback and footprints|Owner-authorized channel hub navigation boundary|Owner-authorized Footprints feature Channels navigation/);
 }
});
const historical=file=>restoreMainAppearance(file,fs.readFileSync(path.join(root,file),'utf8'));
const historicalBlob=file=>{const source=historical(file);return crypto.createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');};
const modules=new Map();
let slots=[],cursor=0,returnTopDark=false;
const react={createElement:(type,props,...children)=>({type,props:props??{},children}),Fragment:'Fragment',
 useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}]},
 useRef:initial=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},
 useMemo:factory=>factory(),useEffect:()=>{},useCallback:fn=>fn,useImperativeHandle:()=>{},forwardRef:fn=>fn};
const native={View:'View',Image:'Image',Text:'Text',TextInput:'TextInput',Pressable:'Pressable',ScrollView:'ScrollView',FlatList:'FlatList',RefreshControl:'RefreshControl',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'ios'},StyleSheet:{create:x=>x,absoluteFill:{}},Animated:{View:'Animated.View',Value:class{constructor(value){this.value=value;}setValue(v){this.value=v;}}},useWindowDimensions:()=>({width:390,height:844})};
const primitives={colors:{accent:'#BF008E',ink:'#211923',muted:'#605567',bg:'#fff',surface:'#fff',blush:'#FBE8EF',soft:'#F6F0F3',line:'#EDE5E9',gold:'#DAAE67',red:'#BE4456'},PreviewImage:'Image',PreviewEmpty:'Empty'};
const h=react.createElement;
let profileActivity;
function load(name){
 const base=path.join(directory,name),file=fs.existsSync(base+'.ts')?base+'.ts':base+'.tsx';
 if(modules.has(file))return modules.get(file);
 const source=fs.readFileSync(file,'utf8'),compiled=ts.transpileModule(source,{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 assert.equal(compiled.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,'Syntax: '+name);
 const mod={exports:{}};
 new Function('require','module','exports','setTimeout','clearTimeout',compiled.outputText)(request=>{
  if(request==='react')return react;
  if(request==='react-native')return native;
  if(request.startsWith('.')&&path.resolve(path.dirname(file),request)===path.resolve(root,'src/shared/appearance/useAppearance'))return {useMainAppearance:()=>({dark:returnTopDark})};
  if(request==='react-native-svg')return {default:'Svg',Path:'Path',Circle:'Circle',Defs:'Defs',LinearGradient:'LinearGradient',Stop:'Stop',__esModule:true};
  if(request==='react-native-safe-area-context')return {useSafeAreaInsets:()=>({top:0,bottom:20,left:0,right:0})};
  if(request==='../homeConstants')return {F_INTER:'System',GOLD:'#DAAE67',LAVENDER:'#A789B1'};
  if(request==='./PreviewPrimitives')return primitives;
  if(request==='../../../../shared/appearance/commerceStyles')return {useCommerceTheme:(styles,colors)=>({styles,colors,dark:false})};
  if(request==='../../../../lib/wantissLanguage')return {useWantissLanguage:()=>({locale:'en',t:source=>source})};
  if(request==='../../../../lib/useProfileActivity')return {useProfileActivity:owner=>({
   ...profileActivity.snapshot(owner),toggle:(kind,id)=>profileActivity.toggle(owner,kind,id),
  })};
  if(/\.(jpg|png|webp)$/.test(request)){const asset=path.resolve(path.dirname(file),request);assert.ok(fs.existsSync(asset),asset);return asset;}
  if(request.startsWith('.'))return load(path.relative(directory,path.resolve(path.dirname(file),request)));
  throw Error('Unexpected dependency: '+request);
 },mod,mod.exports,()=>1,()=>{});
 modules.set(file,mod.exports);return mod.exports;
}
const m=load('previewFollowingModel'),catalog=load('previewCatalog'),sellers=m.FOLLOWING_SAMPLE_SELLERS;
const activityStorage=new Map();
profileActivity=load('../../../../lib/profileActivityStore').createProfileActivityStore({
 getItem:async key=>activityStorage.get(key)??null,setItem:async(key,value)=>activityStorage.set(key,value),
});
const initial=m.createFollowingSession;
const first=m.FOLLOWING_POSTS[0],merchant=m.FOLLOWING_POSTS.find(p=>p.kind==='merchant');
const ids=list=>list.map(p=>p.id);
test('WTX-TB-003 publication fixtures use only existing sample IDs, merchant identity and distinct content layouts',()=>{
 assert.equal(m.FOLLOWING_POSTS.length,15);
 assert.equal(new Set(ids(m.FOLLOWING_POSTS)).size,15);
 assert.deepEqual(new Set(m.FOLLOWING_POSTS.map(p=>p.layout)),new Set(['portrait','mosaic2','mosaic3','prices']));
 for(const post of m.FOLLOWING_POSTS){assert.ok(post.productIds.length);for(const id of post.productIds){const product=catalog.getPreviewProduct(id);assert.ok(product);assert.equal(product.sellerId,post.sellerId);}}
 assert.equal(m.selectFollowingPosts(initial(),sellers,'all')[0].id,first.id);
 assert.ok(m.selectFollowingPosts(initial(),[],'all').every(p=>p.suggested));
 assert.equal(m.followingShops(sellers).length,sellers.length);
});
test('WTX-TB-003 every filter applies independently, with no fictitious production data',()=>{
 const all=m.selectFollowingPosts(initial(),sellers,'all');
 const expected={new:p=>p.fresh,activity:p=>p.activity,preview:p=>p.preview,seasonal:p=>p.seasonal,purchased:p=>p.purchased,offers:p=>p.offer,live:p=>m.followingProducts(p).some(i=>i.live)};
 for(const [key,predicate] of Object.entries(expected)){const filtered=m.selectFollowingPosts(initial(),sellers,key);assert.deepEqual(ids(filtered),ids(all.filter(predicate)));assert.ok(filtered.length,key);}
 const style=m.selectFollowingPosts(initial(),sellers,'category','Style');assert.ok(style.length);assert.ok(style.every(p=>m.followingProducts(p).some(i=>i.category==='Style')));
 assert.deepEqual(m.selectFollowingPosts(initial(),sellers,'special'),[]);
 const special=m.toggleSpecialFollowing(initial(),merchant);
 assert.deepEqual(ids(m.selectFollowingPosts(special,sellers,'special')),ids(all.filter(p=>p.authorId===merchant.authorId)));
 const recent=merchant.productIds[0];
 assert.ok(m.selectFollowingPosts(initial(),sellers,'frequent','All',undefined,[recent]).every(p=>p.sellerId===merchant.sellerId));
 assert.ok(m.selectFollowingPosts(initial(),sellers,'all','All',merchant.sellerId).every(p=>p.sellerId===merchant.sellerId));
 assert.equal(m.FOLLOWING_FILTERS.length,11);
});
test('WTX-TB-003 follow and feedback isolate creator, merchant, publication and collection scopes',()=>{
 let state=initial();
 assert.equal(m.isFollowingAuthor(first,state,sellers),false);
 state=m.setCreatorFollow(state,first,true);state=m.setCreatorFollow(state,first,true);
 assert.deepEqual(state.creators,[first.authorId]);assert.equal(m.isFollowingAuthor(first,state,sellers),true);
 assert.equal(m.isFollowingAuthor(merchant,state,sellers),true);
 state=m.setCreatorFollow(state,first,false);assert.deepEqual(state.creators,[]);
 const all=m.selectFollowingPosts(state,sellers,'all');
 for(const reason of ['seen','quality'])assert.deepEqual(ids(m.selectFollowingPosts(m.applyFollowingFeedback(state,merchant,reason),sellers,'all')),ids(all.filter(p=>p.id!==merchant.id)));
 assert.deepEqual(ids(m.selectFollowingPosts(m.applyFollowingFeedback(state,merchant,'author'),sellers,'all')),ids(all.filter(p=>p.authorId!==merchant.authorId)));
 assert.deepEqual(ids(m.selectFollowingPosts(m.applyFollowingFeedback(state,merchant,'collection'),sellers,'all')),ids(all.filter(p=>p.authorId!==merchant.authorId||p.layout!==merchant.layout)));
 state=m.likeFollowingPost(state,first.id);assert.deepEqual(state.liked,[first.id]);state=m.likeFollowingPost(state,first.id);assert.deepEqual(state.liked,[]);
 assert.equal(m.addFollowingComment(state,first.id,'   '),state);
 assert.deepEqual(m.addFollowingComment(state,first.id,'  Nice! ').comments[first.id],['Nice!']);
});
test('WTX-TB-003 scroll direction hysteresis reproduces collapse, reverse reveal, overscroll and return to top',()=>{
 let scroll=m.stepFollowingScroll(m.initialFollowingScroll,0,86,43);
 assert.equal(scroll.filterY,86);assert.equal(scroll.deep,false);
 scroll=m.stepFollowingScroll(scroll,60,86,43);assert.equal(scroll.filterY,26);
 scroll=m.stepFollowingScroll(scroll,160,86,43);assert.equal(scroll.filterY,-43);assert.equal(scroll.filterVisible,false);assert.equal(scroll.deep,true);
 scroll=m.stepFollowingScroll(scroll,155,86,43);assert.equal(scroll.direction,'forward');
 scroll=m.stepFollowingScroll(scroll,148,86,43);assert.equal(scroll.direction,'reverse');assert.equal(scroll.filterY,0);assert.equal(scroll.filterVisible,true);
 scroll=m.stepFollowingScroll(scroll,151,86,43);assert.equal(scroll.direction,'reverse');
 scroll=m.stepFollowingScroll(scroll,156,86,43);assert.equal(scroll.direction,'forward');
 scroll=m.stepFollowingScroll(scroll,-50,86,43);assert.equal(scroll.filterY,136);assert.equal(scroll.deep,false);
 scroll=m.stepFollowingScroll(scroll,0,86,43);assert.equal(scroll.filterY,86);
});
// Model the FlatList contract explicitly: inspect its data separately, and
// render selected rows via the same renderItem function used by the native list.
const nodes=e=>Array.isArray(e)?e.flatMap(nodes):e&&typeof e==='object'?[e,...nodes(e.children),...(e.type==='FlatList'?nodes(e.props.ListHeaderComponent):[])]:[];
const byId=(e,id)=>nodes(e).find(n=>n.props?.testID===id);
const postModule=load('PreviewFollowingPost'),actions=load('PreviewFollowingActionsSheet'),feed=load('PreviewFollowingFeed');
test('WTX-TB-003 actual creator and shop menu layouts expose distinct controls and do not mutate on close',()=>{
 const calls=[];
 for(const [post,merchantMenu] of [[first,false],[merchant,true]]){
  slots=[];cursor=0;
  const view=actions.PreviewFollowingActionsSheet({post,following:true,special:false,onClose:()=>calls.push('close'),onFollow:()=>calls.push('follow'),onSpecial:()=>calls.push('special'),onFeedback:reason=>calls.push(reason),reducedMotion:true});
  assert.equal(!!byId(view,'following-special-action'),merchantMenu);
  assert.equal(!!byId(view,'following-feedback-collection'),merchantMenu);
  assert.ok(byId(view,'following-feedback-seen'));assert.ok(byId(view,'following-feedback-quality'));assert.ok(byId(view,'following-feedback-author'));
  assert.ok(byId(view,'following-relation-action'));byId(view,'following-feedback-quality').props.onPress();assert.equal(calls.pop(),'quality');
  view.props.onClose();assert.equal(calls.pop(),'close');assert.equal(calls.length,0);
 }
});
test('WTX-TB-003 actual feed callbacks retain post identity, route to existing shop products and update filter state',()=>{
 slots=[];cursor=0;const calls=[];let followed=[...sellers];
 const model={get followedSellerIds(){return followed;},recentProductIds:[],setSellerFollowing:(id,value)=>{followed=value?[...new Set([...followed,id])]:followed.filter(x=>x!==id);},openShopProducts:id=>calls.push(['shop',id]),openProduct:id=>calls.push(['product',id]),openLive:id=>calls.push(['live',id]),openSavedProducts:()=>calls.push(['saved'])};
 const render=()=>{cursor=0;return feed.PreviewFollowingFeed({model,active:true,onDepthChange:()=>{},onExitPreview:()=>{}},null);};
 const posts=view=>{const list=byId(view,'following-vertical-feed');assert.equal(list.type,'FlatList');assert.equal(list.props.initialNumToRender,2);assert.equal(list.props.maxToRenderPerBatch,2);assert.equal(list.props.windowSize,5);return list.props.data.map((item,index)=>list.props.renderItem({item,index}));};
 let view=render();assert.ok(byId(view,'following-shop-rail'));assert.ok(byId(view,'following-filter-rail'));assert.equal(posts(view).length,15);
 byId(view,'following-saved-products').props.onPress();assert.deepEqual(calls.pop(),['saved']);
 const post=posts(view)[0];assert.equal(post.props.post.id,first.id);
 post.props.onFollow();view=render();assert.equal(posts(view)[0].props.following,true);
 post.props.onProduct(first.productIds[0]);assert.deepEqual(calls.pop(),['product',first.productIds[0]]);
 const merchantPost=posts(view).find(n=>n.props.post.id===merchant.id);merchantPost.props.onShop();assert.deepEqual(calls.pop(),['shop',merchant.sellerId]);
 byId(view,'following-filter-new').props.onPress();view=render();assert.ok(posts(view).length);assert.ok(posts(view).every(n=>n.props.post.fresh));
 byId(view,'following-filter-all').props.onPress();view=render();assert.equal(posts(view).length,15);
 posts(view)[0].props.onMore();view=render();
 const menu=nodes(view).find(n=>n.type===actions.PreviewFollowingActionsSheet);assert.ok(menu);menu.props.onClose();view=render();assert.equal(posts(view).length,15);
 posts(view)[0].props.onMore();view=render();nodes(view).find(n=>n.type===actions.PreviewFollowingActionsSheet).props.onFeedback('quality');view=render();assert.equal(posts(view).length,14);assert.ok(posts(view).every(n=>n.props.post.id!==first.id));
});
test('a signed-in member’s publication Like is written to their profile and the button reflects the stored value',async()=>{
 slots=[];cursor=0;
 const owner='following-profile-test';
 const model={followedSellerIds:[...sellers],recentProductIds:[]};
 const render=()=>{
  cursor=0;
  const view=feed.PreviewFollowingFeed({model,active:true,memberUserId:owner,onDepthChange:()=>{},onExitPreview:()=>{}},null);
  const list=byId(view,'following-vertical-feed');
  return list.props.renderItem({item:list.props.data[0],index:0});
 };
 const row=render();
 assert.equal(row.props.liked,false);
 row.props.onLike();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(profileActivity.snapshot(owner).liked,[row.props.post.id]);
 assert.equal(render().props.liked,true);
 render().props.onLike();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(profileActivity.snapshot(owner).liked,[]);
});
test('WTX-TB-003 preview-only integration retains real channels, one vertical body, existing shop journey and no network or payment dependency',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8'),base='src/screens/Main/home/discovery/';
 const home=read('src/screens/Main/mainHomeScreen.tsx'),tabs=read('src/screens/Main/home/MainTabSelector.tsx'),nav=read('src/screens/Main/home/BottomNav.tsx'),journey=read(base+'HomePreviewJourney.tsx');
 assert.match(home,/const followingActive=preview.enabled&&channel==='favs'/);
 assert.match(home,/followingMounted\?<View key=\{followingScope\}/);assert.match(home,/suspended=\{followingActive\|\|liveFollowingActive\}/);assert.match(home,/display:followingActive\?'flex':'none'/);
 assert.match(home,/followingActive&&followingDeep\?<PreviewReturnTopButton testID="following-return-top"/);
 assert.doesNotMatch(nav,/FollowingHomeGlyph|homeReturnToTop|following-home-dock/);
 assert.doesNotMatch(tabs,/home-channel-following|onFollowingPress/);
 assert.match(tabs,/visibleHomeChannels\(h.channel_order\)/);
 assert.doesNotMatch(journey,/FollowingJourneyModal|followingEntry/);assert.match(journey,/presentationStyle="fullScreen"/);
 assert.match(journey,/initialPane=\{route.shopPane\}/);
 assert.doesNotMatch(read('src/lib/homeChannelSelection.ts'),/following-preview/);
 const src=read(base+'PreviewFollowingFeed.tsx');
 assert.match(src,/<FlatList ref=\{body\}/);assert.match(src,/following-vertical-feed/);assert.match(src,/following-shop-rail/);assert.match(src,/following-filter-rail/);
 assert.match(src,/model.openShopProducts\(sellerId\)/);
 assert.match(src,/RefreshControl refreshing=\{refreshing\}/);
 assert.doesNotMatch(src,/Release to refresh|pullThreshold|setPullReady/);
 assert.match(src,/tintColor="transparent" colors=\{\['transparent'\]\} progressBackgroundColor="transparent"/);
 assert.match(src,/refreshing&&active\?<StaticHomeRefreshFeedback/);
 const refresh=src.slice(src.indexOf('const refresh=()=>'),src.indexOf('const reset=()=>'));
 assert.match(refresh,/refreshTimer\.current!==undefined/);assert.doesNotMatch(refresh,/resetRails|scrollToOffset|setFilter\(|setSession\(/);
 for(const name of ['PreviewFollowingFeed.tsx','PreviewFollowingPost.tsx','PreviewFollowingActionsSheet.tsx','previewFollowingModel.ts'])assert.doesNotMatch(read(base+name),/from ['"][^'"]*(supabase|stripe|wallet|storage)|\bfetch\(|\.rpc\(|\.from\(['"]/i);
});


test('WTX-TB-003 hotfix rejects unsupported React Native absolute-fill property and restores the original journey',()=>{
 const base='src/screens/Main/home/discovery/';
 for(const file of ['src/screens/Main/mainHomeScreen.tsx','src/screens/Main/home/BottomNav.tsx',base+'PreviewFollowingActionsSheet.tsx',base+'PreviewFollowingFeed.tsx'])assert.doesNotMatch(fs.readFileSync(path.join(root,file),'utf8'),/StyleSheet\.absoluteFillObject/);
 assert.equal(gitBlob(base+'HomePreviewJourney.tsx'),manifest.protected[base+'HomePreviewJourney.tsx']);
 const body=fs.readFileSync(path.join(root,'src/lib/HomeChannelScrollView.tsx'),'utf8');assert.match(body,/if\(suspended\)return null;/);
 const src=fs.readFileSync(path.join(root,base+'PreviewFollowingPost.tsx'),'utf8');assert.match(src,/width:portraitWidth,height:portraitHeight/);
});


test('WTX-TB-003 founder correction shares the existing product Top appearance and preserves the original dock and tabs',()=>{
 const base='src/screens/Main/home/discovery/';
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const component=load('PreviewReturnTopButton').PreviewReturnTopButton;
 let pressed=0;const view=component({testID:'top-check',bottom:101,onPress:()=>pressed++});
 assert.equal(view.props.accessibilityLabel,'Return to top');assert.equal(view.props.style[0].width,42);assert.equal(view.props.style[0].height,44);assert.equal(view.props.style[0].borderRadius,9);
 assert.ok(nodes(view).some(node=>node.type==='Text'&&node.children.includes('Top')));view.props.onPress();assert.equal(pressed,1);
 const arrow=tree=>nodes(tree).find(node=>node.props?.strokeWidth===1.4);
 const label=tree=>nodes(tree).find(node=>node.type==='Text');
 assert.equal(view.props.style[0].backgroundColor,'rgba(255,255,255,0.97)');assert.equal(arrow(view).props.stroke,'rgba(0,0,0,0.87)');
 try{ returnTopDark=true;const darkView=component({testID:'top-dark',bottom:101,onPress:()=>pressed++});assert.deepEqual(darkView.props.style[2],{backgroundColor:'#221C27',borderColor:'#3C3341'});assert.equal(arrow(darkView).props.stroke,'#F5EFF6');assert.equal(label(darkView).props.style[1].color,'#B7ABB9');assert.deepEqual(darkView.props.style[0],view.props.style[0]);darkView.props.onPress();assert.equal(pressed,2); }finally{returnTopDark=false;}
 const store=read(base+'PreviewStorefrontScreen.tsx');assert.match(store,/testID="preview-store-return-top" bottom=\{dockClearance\+49\} right=\{9\} onPress=\{resetCatalog\}/);assert.doesNotMatch(store,/preview-store-position|setPosition\(|positionLine/);
 assert.equal(gitBlob('src/screens/Main/home/BottomNav.tsx'),manifest.protected['src/screens/Main/home/BottomNav.tsx']);assert.match(read('src/shared/ui/WantissBottomDock.tsx'),/testID="home-dock-home"[^\n]+onPress=\{onHomePress\}/);assert.equal(historicalBlob('src/screens/Main/home/MainTabSelector.tsx'),'03d321c5424445b773bc20fdf9f3a6a8082b0f57');
});


test('WTX-TB-003 shop rings use existing preview and live availability and exact Wantiss palette',()=>{
 const live={id:'sample',title:'sample',host:'sample',poster:1},shop=catalog.PREVIEW_PRODUCTS[0],avatar=load('PreviewFollowingShopAvatar').PreviewFollowingShopAvatar;
 assert.equal(m.followingShopMedia([]),'none');
 assert.equal(m.followingShopMedia([{images:[1]}]),'none');
 assert.equal(m.followingShopMedia([{images:[1,2]}]),'video');
 assert.equal(m.followingShopMedia([{images:[1],live}]),'live');
 assert.equal(m.followingShopMedia([{images:[1,2]},{images:[1],live}]),'both');
 for(const [media,stroke] of [['none',undefined],['video','#A789B1'],['live','#DAAE67'],['both','url(#following-media-'+shop.sellerId.replace(/[^a-zA-Z0-9_-]/g,'-')+')']]){
  const view=avatar({shop,media}),ring=nodes(view).find(node=>node.type==='Circle');
  assert.equal(ring?.props.stroke,stroke);
  if(media==='both')assert.deepEqual(nodes(view).filter(node=>node.type==='Stop').map(node=>node.props.stopColor),['#A789B1','#DAAE67']);
  assert.equal(nodes(view).find(node=>node.type===postModule.FollowingAvatar).props.size,43);
 }
 const feedSource=fs.readFileSync(path.join(directory,'PreviewFollowingFeed.tsx'),'utf8');
 assert.match(feedSource,/media=followingShopMedia\(products\)/);
 assert.match(feedSource,/<PreviewFollowingShopAvatar shop=\{shop\} media=\{media\}/);
});


test('Founder correction: Home dock switches to For You or resets the current vertical owner',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8'),home=read('src/screens/Main/mainHomeScreen.tsx');
 assert.match(home,/onChannelPress\(DEFAULT_HOME_CHANNEL\);return;/);
 assert.match(home,/topRequest=\{homeTopRequest\}/);
 assert.match(read('src/lib/HomeChannelScrollView.tsx'),/activation.current\?\.returnToTop\(\)/);
 assert.match(read('src/lib/homeScrollMemory.ts'),/memory.reset\(token,channel\);move\(0\)/);
});


test('Founder correction: lifted cart has solid backing and dock finish; caption expansion and Top are reusable',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const drag=read('src/screens/Main/home/discovery/PreviewCartDrag.tsx');assert.match(drag,/backgroundColor:'#F8F5F7'/);assert.match(drag,/backgroundColor:'rgba\(255,255,255,0\.88\)'/);assert.match(drag,/drag.held!==keyFor\(kind,id\)/);
 const post=read('src/screens/Main/home/discovery/PreviewFollowingPost.tsx');assert.doesNotMatch(post,/caption.length>78/);assert.match(post,/captionOverflow\?/);assert.match(post,/Read more/);
 assert.match(read('src/shared/ui/ReturnToTopButton.tsx'),/width:42,height:44,borderRadius:9/);
});


test('Founder correction: sample comment count, empty state, replies and likes are scoped to the publication',()=>{
 const populated=m.FOLLOWING_POSTS.find(row=>row.comments>0),rows=m.followingCommentRows(populated);
 assert.equal(rows.length,populated.comments);assert.equal(rows[0].text,populated.comment);assert.ok(rows[0].photo);assert.ok(rows[0].purchased);
 assert.deepEqual(m.followingCommentRows(first),[]);
 let state=initial();state=m.addFollowingComment(state,first.id,'Nice!');state=m.addFollowingComment(state,first.id,'Reply','local-0');
 assert.deepEqual(state.comments[first.id],['Nice!','Reply']);
 assert.equal(m.followingCommentRows(first,state.comments[first.id],state.commentReplies[first.id])[1].replyTo,'You');
 state=m.toggleFollowingCommentLike(state,first.id,'local-0');assert.deepEqual(state.commentLikes[first.id],['local-0']);
 assert.equal(m.toggleFollowingCommentLike(state,populated.id,'local-0'),state);
 state=m.toggleFollowingCommentLike(state,first.id,'local-0');assert.deepEqual(state.commentLikes[first.id],[]);
 slots=[];cursor=0;
 const empty=actions.PreviewFollowingComments({post:first,comments:[],onAdd:()=>{},onClose:()=>{},reducedMotion:true});
 assert.equal(empty.props.title,'Comments (0)');assert.ok(byId(empty,'following-comments-empty'));assert.ok(byId(empty,'following-comment-input'));assert.equal(byId(empty,'following-comment-send'),undefined);
 slots=[];cursor=0;
 const calls=[],ready=actions.PreviewFollowingComments({post:populated,comments:[],likedIds:['sample-0'],onLike:id=>calls.push(id),onAdd:()=>{},onClose:()=>{},reducedMotion:true});
 assert.equal(ready.props.title,'Comments ('+populated.comments+')');assert.ok(byId(ready,'following-comment-row-sample-0'));assert.equal(byId(ready,'following-comment-like-sample-0').props.accessibilityState.selected,true);
 byId(ready,'following-comment-like-sample-0').props.onPress();assert.deepEqual(calls,['sample-0']);
});


test('Founder correction: Home, Cart and Me use the same dock with selected color and scoped preview owner',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const dock=read('src/shared/ui/WantissBottomDock.tsx'),nav=read('src/screens/Main/home/BottomNav.tsx'),cart=read('src/screens/Main/home/discovery/PreviewCartWorkspaceScreen.tsx'),me=read('src/screens/Main/mainMeScreen.tsx'),home=read('src/screens/Main/mainHomeScreen.tsx');
 assert.match(nav,/<WantissBottomDock activeTab=/);
 assert.match(cart,/<WantissBottomDock activeTab="cart"/);
 assert.match(me,/<WantissBottomDock activeTab="me"/);
 assert.match(historical('src/shared/ui/WantissBottomDock.tsx'),/activeTab===tab\?MAGENTA:NAV_MUTED/);
 assert.match(historical('src/shared/ui/WantissBottomDock.tsx'),/activeTab===tab\?\{color:MAGENTA\}:undefined/);
 assert.match(dock,/strokeWidth=\{1\.25\}/);
 assert.match(dock,/accessibilityState=\{state\('cart',onCartPress\)\}/);
 assert.match(dock,/accessibilityState=\{state\('me',onMePress\)\}/);
 assert.match(home,/renderMe\?renderMe\(meDock\)/);
 assert.match(restoreProtectedSurface('src/screens/Main/mainHomeScreen.tsx',home),/onCartPress:preview.enabled\?preview.openCart:undefined/);
 assert.match(read('App.tsx'),/<HomeScreen renderMe=\{renderMe\}/);
 assert.doesNotMatch(me,/function BottomNav|function MessageBadge/);
 assert.doesNotMatch(dock,/\bsupabase\b|\.rpc\(|\.from\(/);
});
test('Founder-approved Me typography and row glyphs preserve all font sizes and authorized source',()=>{
 const fingerprint=source=>{let h=0xcbf29ce484222325n;for(let i=0;i<source.length;i++){h^=BigInt(source.charCodeAt(i));h=BigInt.asUintN(64,h*0x100000001b3n);}return h.toString(16).padStart(16,'0');};
 assert.equal(manifest.meTypographyCorrection.files.length,7);
 for(const baseline of manifest.meTypographyCorrection.files){
  const expected=manifest.meSavingsAmountCorrection.files.find(entry=>entry.path===baseline.path)??manifest.meActionIconCorrection.files.find(entry=>entry.path===baseline.path)??manifest.meHeaderCorrection.files.find(entry=>entry.path===baseline.path)??baseline;
  const source=historical(expected.path);
  assert.deepEqual(expected.fontSizes,baseline.fontSizes);
  assert.equal(fingerprint(source.replace(/(fontWeight:\s*')\d{3}'/g,"$1WEIGHT'")),expected.nonWeightFingerprint,expected.path+' non-weight changes');
  assert.deepEqual([...source.matchAll(/fontSize:\s*([\d.]+)/g)].map(m=>m[1]),expected.fontSizes,expected.path+' size changes');
  assert.deepEqual([...source.matchAll(/fontWeight:\s*'(\d{3})'/g)].map(m=>m[1]),expected.weights,expected.path+' weight changes');
  assert.equal(historicalBlob(expected.path),expected.after);
 }
 const me=fs.readFileSync(path.join(root,'src/screens/Main/mainMeScreen.tsx'),'utf8');
 assert.match(me,/name:\{color:INK,fontSize:19,lineHeight:23,fontWeight:'700'/);
 assert.match(me,/compactName:\{flex:1,color:INK,fontSize:19,fontWeight:'700'/);
 assert.match(me,/feedAreaText:\{fontSize:16,fontWeight:'500'/);
 const savings=manifest.meTypographyCorrection.files.find(entry=>entry.path==='src/components/me/MeSavingsCard.tsx');
 const savingsSource=historical(savings.path);
 assert.match(savingsSource,/amount: \{ fontSize: 18, fontWeight: '700'/);
 const restoredSavings=Buffer.from(savingsSource.replace("amount: { fontSize: 18, fontWeight: '700'","amount: { fontSize: 18, fontWeight: '800'"));
 assert.equal(crypto.createHash('sha1').update('blob '+restoredSavings.length+'\0').update(restoredSavings).digest('hex'),savings.before,'Only the savings amount weight may differ from the original card');
 const quickLinks=historical('src/components/me/MeQuickLinksRow.tsx');
 assert.match(quickLinks,/icon: 'followed-shops' as const, label: 'Followed Shops', onPress: onPressFollowedShops/);
 assert.match(quickLinks,/<MeActionIcon name=\{item.icon\} size=\{22\} color="#25232A"\/>/);
 assert.match(quickLinks,/fontSize:10\.5,lineHeight:13,color:'#1C1C1C',fontWeight:'400'/);
});


test('Founder-approved original Me silhouettes use balanced outlines, preserve both row layouts and dispatch original callbacks',()=>{
 const dir='src/components/me/',read=name=>fs.readFileSync(path.join(root,dir+name+'.tsx'),'utf8');
 const compile=src=>ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 const dep={'react':react,'react-native':native,'react-native-svg':{__esModule:true,default:'Svg',Path:'Path',Circle:'Circle',G:'G',Rect:'Rect'},'@expo/vector-icons':{Ionicons:'Ionicons'}};
 let dark=false;dep['../../shared/appearance/useAppearance']={useMainAppearance:()=>({dark})};dep['../../shared/appearance/mainStyles']={MAIN_DARK:{ink:'#F5EFF6'},useMainStyles:styles=>styles};
 const loadRow=name=>{const mod={exports:{}};new Function('require','module','exports',compile(read(name)))(request=>{assert.ok(request in dep,request);return dep[request];},mod,mod.exports);return mod.exports;};
 let locale='en';
 dep['../../lib/wantissLanguage']={useWantissLanguage:()=>({locale,t:label=>label})};
 for(const file of ['meCopy','useMeCopy']){
  const mod={exports:{}};
  const source=fs.readFileSync(path.join(root,dir+file+'.ts'),'utf8');
  new Function('require','module','exports',compile(source))(request=>{assert.ok(request in dep,request);return dep[request];},mod,mod.exports);
  dep['./'+file]=mod.exports;
 }
 dep['./MeActionIcon']=loadRow('MeActionIcon');
 const glyph=dep['./MeActionIcon'].MeActionIcon;
 const specs=[
  ['MeQuickLinksRow',[['Express','express','onPressExpress'],['Favorites','favorites','onPressFavorites'],['Followed Shops','followed-shops','onPressFollowedShops'],['Footprints','footprints','onPressBrowsingHistory']]],
  ['MeOrdersCard',[['To Pay','to-pay','onPressToPay'],['To Ship','to-ship','onPressToShip'],['To Receive','to-receive','onPressToReceive'],['To Review','to-review','onPressToReview'],['Refund / Support','refund-support','onPressRefund']]]
 ];
 const paths=new Set();
 for(const [component,items] of specs){
  const calls=[],props=Object.fromEntries(items.map(([,name,callback])=>[callback,()=>calls.push(name)]));
  const view=loadRow(component).default(props),buttons=nodes(view).filter(n=>n.type==='Pressable'&&nodes(n).some(child=>child.type===glyph));
  assert.equal(buttons.length,items.length);
  buttons.forEach((button,index)=>{
   const [label,name]=items[index],icon=nodes(button).find(n=>n.type===glyph),text=nodes(button).find(n=>n.type==='Text');
   assert.ok(text.children.includes(label));assert.equal(icon.props.name,name);assert.equal(icon.props.size,22);assert.equal(icon.props.color,'#25232A');
   button.props.onPress();
   const svg=glyph(icon.props);assert.equal(svg.type,'Svg');assert.equal(svg.props.width,22);assert.equal(svg.props.height,22);assert.equal(svg.props.viewBox,'0 0 24 24');assert.equal(svg.props.strokeWidth,1.2);assert.equal(svg.props.fill,'none');assert.equal(svg.props.stroke,'#25232A');assert.equal(svg.props.strokeLinecap,'round');assert.equal(svg.props.strokeLinejoin,'round');
   const geometry=nodes(svg).filter(n=>['Path','Circle','Rect'].includes(n.type));assert.ok(geometry.length);
   const dots=geometry.filter(n=>n.props.fill!==undefined&&n.props.fill!=='none');
   assert.equal(dots.length,name==='to-pay'?1:name==='to-review'?3:0);
   assert.ok(dots.every(n=>n.type==='Circle'&&n.props.r===20&&n.props.stroke==='none'&&n.props.fill==='#25232A'));
   for(const group of nodes(svg).filter(n=>n.type==='G'))assert.ok(Math.abs(group.props.scale*group.props.strokeWidth-1.2)<1e-8,'Original SVG coordinate system has the same effective stroke');
   paths.add(JSON.stringify(geometry.map(n=>n.props)));
  });
  assert.deepEqual(calls,items.map(([,name])=>name));
  for(locale of ['fr','ht','es','zh-Hans']){
   const changed=nodes(loadRow(component).default(props)).filter(n=>n.type==='Pressable'&&nodes(n).some(child=>child.type===glyph));
   assert.equal(changed.length,items.length);
   changed.forEach((button,index)=>{
    const expected=dep['./meCopy'].translateMe(items[index][0],locale);
    assert.notEqual(expected,items[index][0]);
    assert.ok(nodes(button).find(n=>n.type==='Text').children.includes(expected));
   });
  }
  locale='en';
  const record=manifest.meActionIconCorrection.files.find(x=>x.path===dir+component+'.tsx');
  const style=historical(dir+component+'.tsx').split('const styles=')[1];
  const fingerprint=source=>{let h=0xcbf29ce484222325n;for(let i=0;i<source.length;i++){h^=BigInt(source.charCodeAt(i));h=BigInt.asUintN(64,h*0x100000001b3n);}return h.toString(16).padStart(16,'0');};
  assert.equal(fingerprint(style),record.originalStyleFingerprint);assert.equal(historicalBlob(record.path),record.after);
 }
 dark=true;for(const [component,items] of specs){const view=loadRow(component).default({});const icons=nodes(view).filter(n=>n.type===glyph);assert.equal(icons.length,items.length);assert.ok(icons.every(icon=>icon.props.color==='#F5EFF6'&&icon.props.size===22));}
 assert.equal(paths.size,9,'Each action has a distinct outline glyph');
 const shape=name=>nodes(glyph({name})).filter(n=>n.type==='Path').map(n=>n.props.d).join(' ');
 assert.match(shape('express'),/M3 17\.1101V6\.88992/);
 assert.match(shape('favorites'),/M12 20\.9 4\.5 13\.6/);
 assert.match(shape('to-ship'),/M448,341\.37V170\.61/);
 assert.match(shape('to-review'),/M87\.48,380/);
 assert.match(shape('refund-support'),/M288,193/);
 assert.match(shape('to-receive'),/M6\.65 5\.25h10\.3/);
 assert.match(shape('followed-shops'),/m13\.5 15\.4 1\.5 1\.5 3-3\.2/);
 assert.match(shape('footprints'),/M7\.4 9\.8/);assert.equal(nodes(glyph({name:'footprints'})).filter(n=>n.type==='Circle').length,5);
 assert.equal(gitBlob(dir+'MeActionIcon.tsx'),manifest.meIconBalanceCorrection.after);
});

test('WTX-TB-004 locked Me and separate local profile journey',()=>{
 const readFile=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.equal(gitBlob('src/screens/Main/mainMeScreen.tsx'),'66acffdc393495546c8981b6ea3992a66d293179');
 const host=readFile('App.tsx'),entry=readFile('src/screens/Main/profilePreview/MeProfilePreviewEntry.tsx'),pages=readFile('src/screens/Main/profilePreview/ProfilePages.tsx'),tools=readFile('src/screens/Main/profilePreview/ProfileTools.tsx');
 assert.match(host,/onAvatarPress=\{open\} onNamePress=\{open\}/);
 assert.match(entry,/menu\?<View[^\n]+accessibilityViewIsModal/);assert.match(entry,/label=\{accountCopy\([^\n]+t\('Share profile'\)\)\}/);assert.ok(entry.includes('onRequestClose={()=>backRef.current()}'));
 assert.ok(pages.includes('stickyHeaderIndices={[1]}'));assert.ok(pages.includes('onMoveShouldSetPanResponder'));
 assert.doesNotMatch([entry,pages,tools].join('\n'),/supabase|\.rpc\(|\.upload\(/i);
 const mod={exports:{}};new Function('module','exports',ts.transpileModule(readFile('src/screens/Main/profilePreview/profilePreviewModel.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
 const p=mod.exports;assert.equal(p.RECORDS.length,11);assert.deepEqual(p.TABS,['Works','Liked','Collections','Reactions']);
 assert.equal(p.filterPosts(p.POSTS,'Works').length,0);assert.equal(p.filterPosts(p.POSTS,'Liked').length,2);assert.equal(p.filterPosts(p.POSTS,'Reactions').length,2);assert.equal(p.filterPosts(p.POSTS,'Collections').length,0);
 for(const [filter,kind] of [['Videos','video'],['Photos','photo'],['Live Photos','live']]){const items=p.filterMedia(p.MEDIA,filter);assert.ok(items.length>0);assert.ok(items.every(x=>x.kind===kind));}
 const rootRoute=[p.ROOT],social=p.pushRoute(rootRoute,{id:'social',page:'social'}),media=p.pushRoute(social,{id:'media',page:'media'});assert.deepEqual(p.popRoute(media),social);assert.equal(p.pushRoute(social,social[1]),social);
 assert.deepEqual(p.toggleSelection(['a'],'a'),[]);assert.deepEqual(p.toggleSelection([],'b'),['b']);
});

test('WTX-TB-004B uses glass surfaces and shared wishlist/preview avatar without changing Me',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');const p=read('src/screens/Main/profilePreview/ProfilePages.tsx'),t=read('src/screens/Main/profilePreview/ProfileTools.tsx'),h=read('src/screens/Main/mainHomeScreen.tsx'),x=read('src/screens/Main/home/discovery/PreviewProductMediaExtras.tsx'),a=read('src/screens/Main/profilePreview/ProfilePreviewContext.tsx');
 assert.equal(gitBlob('src/screens/Main/mainMeScreen.tsx'),'66acffdc393495546c8981b6ea3992a66d293179');assert.ok(p.includes('rgba(255,255,255,0.48)'));assert.match(p,/<FloatingGiftAvatar c=\{c\} recognition=\{privateRecognition\}/);assert.ok(p.includes('profile-crisp-highlights'));assert.doesNotMatch(p,/opacity:motion.interpolate/);assert.ok(h.includes('recognition={wishRecognition(preview.wishSession,WISH_ME)}'));assert.ok(x.includes('useProfilePreview()'));assert.ok(a.includes('Sculpted head-to-toe avatar illustration'));assert.ok(t.includes("radio('membership',['Public','Private'])"));assert.ok(t.includes("radio('moments',['Public','Friends only','Private'])"));
});

test('WTX-TB-004C profile badges enter shared gift activity and privacy',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');const p=read('src/screens/Main/profilePreview/ProfilePages.tsx'),e=read('src/screens/Main/profilePreview/MeProfilePreviewEntry.tsx'),t=read('src/screens/Main/profilePreview/ProfileTools.tsx');
 assert.equal(gitBlob('src/screens/Main/mainMeScreen.tsx'),'66acffdc393495546c8981b6ea3992a66d293179');assert.ok(p.includes("giftDirection:kind==='received'?'Received':'Granted'"));assert.ok(e.includes('initialPane="history"'));assert.ok(t.includes('patch:{publicDiscovery:value}'));
});


test('WTX-TB-004D gift bubbles float around the private avatar, respecting motion and existing gift history',()=>{
 const read=p=>restoreRecentAccountAndWishlist(p,fs.readFileSync(path.join(root,p),'utf8'));const p=read('src/screens/Main/profilePreview/ProfilePages.tsx'),w=read('src/screens/Main/home/discovery/PreviewWishlistScreen.tsx'),e=read('src/screens/Main/profilePreview/MeProfilePreviewEntry.tsx');
 assert.ok(p.includes('profile-avatar-gift-bubbles'));assert.ok(p.includes('profile-gift-bubble-received'));assert.ok(p.includes('profile-gift-bubble-granted'));assert.ok(p.includes('left:42,top:-12'));assert.ok(p.includes('left:58,top:24'));assert.ok(p.includes('if(reduce||!active)return'));assert.ok(p.includes('useNativeDriver:true,isInteraction:false'));assert.ok(p.includes('loop.stop()'));assert.ok(p.includes('active={active&&!collapsed}'));assert.ok(e.includes('active={r===current&&!sheet&&!menu}'));assert.ok(w.includes('bubble&&{width:30,height:30,minHeight:30'));assert.ok(w.includes('bubble?18:compact?14:20'));assert.ok(w.includes('hitSlop={bubble?8:compact?4:0}'));assert.ok(w.includes('WishBubbleGlass tint={item.color} dark={dark}'));assert.ok(w.includes('fill="url(#wishBubbleBody)"'));assert.ok(w.includes("left:14.25,top:14,width:12,textAlign:'center'"));assert.doesNotMatch(w,/bubble&&\{[^}]*backgroundColor:colors.surface/);assert.ok(w.includes('onPress={()=>onExplain(item.kind)}'));assert.ok(p.includes('bubble showGranted={false}'));assert.ok(p.includes('bubble showReceived={false}'));assert.doesNotMatch(p,/paddingLeft:79,marginTop:-4/);assert.equal(gitBlob('src/screens/Main/mainMeScreen.tsx'),'66acffdc393495546c8981b6ea3992a66d293179');
});

 test('WTX-TB-004G centered gift bubbles and inline compact social recognition',()=>{
  const read=p=>restoreRecentAccountAndWishlist(p,fs.readFileSync(path.join(root,p),'utf8'));const p=read('src/screens/Main/profilePreview/ProfilePages.tsx'),w=read('src/screens/Main/home/discovery/PreviewWishlistScreen.tsx');
  assert.ok(w.includes("position:'absolute',left:6,top:4"));assert.equal(6+18/2,30/2);assert.equal(14.25+12/2,6+19*18/24);assert.ok(w.includes('compact&&!bubble&&{fontSize:10,lineHeight:13}'));assert.match(p,/testID="profile-social-stats-with-gifts"[\s\S]*?connections.map[\s\S]*?count\(account\?\.\[connection\]\)[\s\S]*?<WishRecognitionIcons[\s\S]*?compact/);assert.ok(p.includes('bubble showGranted={false}'));assert.ok(p.includes('bubble showReceived={false}'));
 });

test('WTX-TB-004H compact membership and glass journey cards retain preview actions',()=>{
 const file='src/screens/Main/profilePreview/ProfilePages.tsx';
 const p=restoreRecentAccountAndWishlist(file,fs.readFileSync(path.join(root,file),'utf8'));
 assert.ok(p.includes('testID="profile-membership-card"'));assert.ok(p.includes("open('membership','Membership center')"));assert.ok(p.includes('borderRightWidth:StyleSheet.hairlineWidth'));assert.ok(p.includes("width:'46.9%'"));assert.ok(p.includes('testID="profile-journey-card"'));assert.ok(p.includes('Wantiss journey'));assert.doesNotMatch(p,/Sample metrics|Design preview/);assert.ok(p.includes("open(liveAccount ? id : label,label)"));assert.ok(p.includes("open(achievementRoute,'Achievements')"));assert.match(fs.readFileSync(path.join(root,'src/screens/Main/profilePreview/useMemberAchievements.ts'),'utf8'),/achievementRoute = 'achievements'/);assert.ok(p.includes('achievementPreviewGlyphs.map'));assert.match(p,/earnedAchievements===undefined\?'progress unavailable':earnedAchievements\+' of '\+achievementGoal/);assert.ok(p.includes('profile-social-stats-with-gifts'));assert.ok(p.includes('profile-avatar-gift-bubbles'));
});

test('WTX-TB-004I wish discovery uses two balanced columns and thin settings icon',()=>{
 const w=fs.readFileSync(path.join(root,'src/screens/Main/home/discovery/PreviewWishlistScreen.tsx'),'utf8');
 assert.ok(w.includes('testID="wish-discovery-masonry"'));assert.ok(w.includes('columns:[typeof wishes,typeof wishes]=[[],[]]'));assert.ok(w.includes('heights[0]<=heights[1]'));assert.ok(w.includes('aspectRatio:product.imageRatio'));assert.ok(w.includes('wishes={discovered} onOpen={item=>openList(item,WISH_ME)}'));assert.ok(w.includes('testID="wish-discovery-settings"'));assert.ok(w.includes('strokeWidth={1.25}'));assert.ok(w.includes('history.map(gift=>'));assert.ok(w.includes('discoverWishes(session,context,WISH_ME,Date.now())'));
});

test('WTX-TB-005 recording membership preview, tier eligibility and protected host integration',()=>{
 const dir='src/screens/Main/profilePreview/membership/',read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const model=read(dir+'membershipPreviewModel.ts'),ui=read(dir+'MembershipPreview.tsx'),media=read(dir+'WardrobeImportPreview.tsx'),host=read('src/screens/Main/profilePreview/MeProfilePreviewEntry.tsx'),app=read('App.tsx');
 const mod={exports:{}};new Function('module','exports',ts.transpileModule(model,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
 const m=mod.exports;
 assert.equal(m.CURRENT_TIER,'silver');assert.equal(m.SAMPLE_GROWTH,469);
 assert.deepEqual(m.TIERS.map(t=>t.id),['basic','bronze','silver','gold','platinum','diamond','black']);
 assert.deepEqual(m.TIERS.map(t=>m.benefitCount(t.id)),[0,12,14,15,16,16,19]);
 assert.equal(m.progressFor('silver'),469/600);
 assert.equal(m.nextTier('basic',-1),'basic');assert.equal(m.nextTier('basic',1),'bronze');assert.equal(m.nextTier('bronze',-1),'basic');assert.equal(m.nextTier('black',1),'black');
 assert.equal(m.nextTier('silver',1),'gold');assert.equal(m.nextTier('silver',-1),'bronze');
 assert.equal(new Set(m.BENEFITS.map(b=>b.id)).size,m.BENEFITS.length);
 assert.equal(new Set(m.OFFERS.map(b=>b.id)).size,m.OFFERS.length);
 for(const cat of m.CATEGORIES){const cols=m.offerColumns(cat);assert.ok(cols.length);assert.ok(cols.every(col=>col.length<=(cat==='Shopping'?1:2)));assert.deepEqual(cols.flat(),m.visibleOffers(cat));}
 const b=m.BENEFITS.find(b=>b.id==='late');assert.notEqual(m.benefitTerms('platinum',b),m.benefitTerms('diamond',b));
 const claim=m.claimPreview([],m.OFFERS[0].id);assert.equal(claim.length,1);assert.equal(m.claimPreview(claim,claim[0]),claim);assert.equal(m.claimPreview(claim,'unknown'),claim);
 assert.ok(ui.includes('offerOffsets.current[category]'));assert.ok(ui.includes("setCatalogTier(tier);setPage('benefits')"));assert.ok(ui.includes("if(menu){setMenu(false);return true;}"));
 assert.ok(ui.includes('if(reduce||!active||!direction)'));assert.ok(ui.includes('membership-all-benefits-scroll'));assert.ok(ui.includes('membership-overflow'));
 assert.ok(host.includes("if(current.id==='membership'&&membershipBack.current?.())return;"));assert.ok(host.includes("if(route.page==='record'&&route.record==='wardrobe')"));assert.ok(media.includes('wardrobe-source-sheet'));
 assert.ok(app.includes('onMembershipPress={openMembership} onMemberCenterPress={openMembership}'));
 assert.equal(gitBlob('src/screens/Main/mainMeScreen.tsx'),'66acffdc393495546c8981b6ea3992a66d293179');
 assert.equal(gitBlob('src/screens/Main/profilePreview/ProfilePages.tsx'),'69e1aefcde1448dd26ad69042ac7a258f858a82a');
 assert.equal(gitBlob('src/screens/Main/home/discovery/PreviewWishlistScreen.tsx'),'2fb095d391be3b13cac191a9f6b663cad95e9eba');
 assert.doesNotMatch([model,ui,media].join('\n'),/supabase|\.rpc\(|\.upload\(|fetch\(/i);
});

test('WTX-TB-005B original Wantiss membership visual identity preserves interactions',()=>{
 const file='src/screens/Main/profilePreview/membership/MembershipPreview.tsx',ui=fs.readFileSync(path.join(root,file),'utf8');
 assert.ok(ui.includes('wantiss-membership-glass-card'));assert.ok(ui.includes('CircleEmblem'));assert.ok(ui.includes('WANTISS · MEMBERSHIP'));assert.doesNotMatch(ui,/function Mascot\(/);
 assert.ok(ui.includes('width:\'25%\''));assert.ok(ui.includes("membershipMaterialFor(catalogTier).night"));assert.ok(ui.includes('offerOffsets.current[category]'));assert.ok(ui.includes("setCatalogTier(tier);setPage('benefits')"));
 assert.equal(gitBlob('src/screens/Main/profilePreview/ProfilePages.tsx'),'69e1aefcde1448dd26ad69042ac7a258f858a82a');
});

test('WTX-TB-005C all seven tiers are reachable and native pager tracks selected tier',()=>{
 const ui=fs.readFileSync(path.join(root,'src/screens/Main/profilePreview/membership/MembershipPreview.tsx'),'utf8');
 assert.ok(ui.includes('testID="membership-tier-selector"'));
 assert.ok(ui.includes('TIERS.map(t=><Pressable'));
 assert.ok(ui.includes('testID="membership-tier-pager" horizontal pagingEnabled'));
 assert.ok(ui.includes('TIERS.map(t=>renderHero(t.id))'));
 assert.ok(ui.includes('onMomentumScrollEnd'));
 assert.ok(ui.includes('onScroll={syncPager}'));
 assert.ok(ui.includes('tierIndex(value)*pagerWidth'));
 assert.ok(ui.includes('<TierScrollIndicator tier={tier} onSelect={selectTier}'));assert.ok(ui.includes('tier={catalogTier} onSelect={setCatalogTier}'));
 assert.doesNotMatch(ui,/PanResponder/);
});

test('WTX-TB-005D membership overview renders for every selected tier without unbound identifiers',()=>{
 const dir='src/screens/Main/profilePreview/membership/',read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const compile=(file,load)=>{const mod={exports:{}};const result=ts.transpileModule(read(dir+file),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}});assert.deepEqual((result.diagnostics??[]).filter(d=>d.category===ts.DiagnosticCategory.Error),[]);new Function('require','module','exports',result.outputText)(load,mod,mod.exports);return mod.exports;};
 const model=compile('membershipPreviewModel.ts',()=>{throw Error('Unexpected model import');});
 let stateIndex=0,selected='silver';
 const react={createElement:(type,props,...children)=>({type,props,children}),useState:initial=>[stateIndex++===0?selected:initial,()=>{}],useRef:current=>({current}),useCallback:fn=>fn,useEffect:()=>{}};
 const native={Animated:{Value:class{constructor(v){this.value=v;}},View:'AnimatedView'},StyleSheet:{create:x=>x,absoluteFill:{},hairlineWidth:1},Pressable:'Pressable',ScrollView:'ScrollView',Switch:'Switch',Text:'Text',View:'View',useWindowDimensions:()=>({width:390,height:844})};
 const modules={'../../../../lib/useManagedAccountCopy':{useManagedScreenText:()=>value=>value},'react':react,'react-native':native,'expo-linear-gradient':{LinearGradient:'LinearGradient'},'expo-status-bar':{StatusBar:'StatusBar'},'react-native-svg':{},'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})},'../profilePrimitives':{Glyph:'Glyph',Header:'Header',Row:'Row',Empty:'Empty'},'./membershipPreviewModel':model};
 const {MembershipPreview}=compile('MembershipPreview.tsx',name=>{assert.ok(Object.hasOwn(modules,name),'Unexpected import '+name);return modules[name];});
 const c={bg:'#fff',surface:'#fff',raised:'#eee',ink:'#222',muted:'#666',line:'#ddd',pink:'#fce4f1',accent:'#bf008e'};
 for(const tier of model.TIERS){for(const dark of [false,true]){selected=tier.id;stateIndex=0;assert.doesNotThrow(()=>MembershipPreview({c,dark,active:true,reduce:false,back:()=>{},registerBack:()=>()=>{},membershipVisibility:'Private',setMembershipVisibility:()=>{}}),tier.name+' dark='+dark);}}
});


test('WTX-TB-005F original card layout and material scroll indicator',()=>{
 const ui=fs.readFileSync(path.join(root,'src/screens/Main/profilePreview/membership/MembershipPreview.tsx'),'utf8');
 assert.ok(ui.includes("silver:{light:['#A7A7A7','#E8E8E8','#929292'],night:['#353535','#686868','#292929']"));
 assert.ok(ui.includes("const ink=dark?theme.nightInk:theme.lightInk"));
 assert.ok(ui.includes("TIERS.map(t=>renderHero(t.id))}</ScrollView></View><TierScrollIndicator tier={tier}"));
 assert.ok(ui.includes('tier={catalogTier} onSelect={setCatalogTier}'));
 assert.ok(ui.includes('selectedTierBelowCurrent?'));
 assert.ok(ui.includes('WANTISS · MEMBERSHIP'));assert.ok(ui.includes('wantiss-orbit-'));assert.ok(ui.includes('backgroundColor:dark?theme.glow:theme.tone'));assert.ok(ui.includes('left:(index*step'));assert.ok(ui.includes('accessibilityRole="adjustable"'));assert.doesNotMatch(ui,/<TierRail tier=\{tier\}/);assert.ok(ui.includes("isBasic?(dark?'#8054A0':'#D58BC7'):t.edge"));assert.ok(ui.includes("isBasic?'#FFF1D9':t.glow"));
});


test('WTX-TB-005H purple Basic tier preserves compact cards and dynamic pager',()=>{
 const ui=fs.readFileSync(path.join(root,'src/screens/Main/profilePreview/membership/MembershipPreview.tsx'),'utf8');
 assert.ok(ui.includes("basic:{light:['#FFF5FB','#EDE6F7','#E4ECFA']"));assert.ok(ui.includes('step=100/TIERS.length'));assert.ok(ui.includes('return circleThemes[tier]??circleThemes.silver'));assert.ok(ui.includes("if(tier==='basic')return"));assert.ok(ui.includes('paddingHorizontal:14,paddingVertical:11,gap:8'));assert.ok(ui.includes('size={94}'));
});

test('Live General Favs renders approved publication components with supplied real-data contracts without fixture lookup',()=>{
 const product={...catalog.getPreviewProduct(merchant.productIds[0]),id:'general-product-test',catalogue:true,currency:'USD',price:12.34,soldLabel:'',images:[{uri:'https://example.invalid/authorized-test-image'}]};
 const post={...merchant,id:'general-post-test',productIds:[product.id],authorName:'Actual-author contract',caption:'Authorized publication contract',layout:'portrait',views:'42',comments:3,offer:true};
 let picked,liked=0;
 cursor=0;slots=[];
 const tree=postModule.PreviewFollowingPost({post,liveData:{products:[product],avatar:null,likes:7,offerLabel:'Save USD 2.00'},following:true,special:false,liked:true,commentCount:3,onFollow:()=>{},onMore:()=>{},onLike:()=>liked++,onComments:()=>{},onShop:()=>{},onProduct:id=>picked=id});
 assert.ok(tree,'A non-fixture product ID must be rendered from the explicit live data');
 const serialized=JSON.stringify(tree);
 assert.match(serialized,/USD 12\.34/);assert.match(serialized,/Save USD 2\.00/);assert.doesNotMatch(serialized,/Voucher .* estimate|Sample buyer/);
 assert.ok(nodes(tree).some(row=>row.type==='Text'&&row.children.includes(7)));
 byId(tree,'following-product-'+post.id+'-'+product.id).props.onPress();assert.equal(picked,product.id);
 byId(tree,'following-like-'+post.id).props.onPress();assert.equal(liked,1);
 cursor=0;slots=[];
 const sheet=actions.PreviewFollowingComments({post,comments:[],liveRows:[{id:'server-comment',author:'Actual member',text:'Real comment contract',date:'1h ago',purchased:false}],liveProducts:[product],onAdd:()=>{},onClose:()=>{},reducedMotion:true});
 assert.ok(byId(sheet,'following-comment-row-server-comment'));assert.doesNotMatch(JSON.stringify(sheet),/Sample buyer|The details look lovely/);
});

test('Live Favs renders each original preview layout with real distinct tiles and correct product navigation',()=>{
 const sample=catalog.getPreviewProduct(merchant.productIds[0]);
 const products=Array.from({length:9},(_,i)=>({...sample,id:'actual-test-'+i,title:'Actual product '+i,catalogue:true,currency:'USD',price:10+i,soldLabel:'',images:[{uri:'https://example.invalid/product-'+i}]}));
 for(const [layout,count,columns] of [['mosaic2',4,2],['mosaic3',9,3],['prices',6,3]]){
  const post={...merchant,id:'live-'+layout,layout,productIds:products.map(p=>p.id),offer:false,comment:undefined};
  const picked=[];cursor=0;slots=[];
  const tree=postModule.PreviewFollowingPost({post,liveData:{products,likes:0},following:true,special:false,liked:false,commentCount:0,onFollow:()=>{},onMore:()=>{},onLike:()=>{},onComments:()=>{},onShop:()=>{},onProduct:id=>picked.push(id)});
  const tiles=nodes(tree).filter(n=>n.type==='Pressable'&&n.props.accessibilityLabel?.startsWith('Open Actual product '));
  assert.equal(tiles.length,count,layout);
  for(const tile of tiles){assert.equal(tile.props.style.width,Math.floor((390-77-(columns-1)*3)/columns));tile.props.onPress();}
  assert.deepEqual(picked,products.slice(0,count).map(p=>p.id));
  if(layout==='prices')assert.match(JSON.stringify(tree),/USD 15\.00/);
 }
 const post={...merchant,id:'sparse-grid',layout:'mosaic3',productIds:[products[0].id,products[1].id],offer:false,comment:undefined};
 const sparse=[{...products[0],images:[{uri:'https://example.invalid/cover'},{uri:'https://example.invalid/cover'},{uri:'https://example.invalid/other-angle'}]},products[1]];
 cursor=0;slots=[];
 const tree=postModule.PreviewFollowingPost({post,liveData:{products:sparse,likes:0},following:true,special:false,liked:false,commentCount:0,onFollow:()=>{},onMore:()=>{},onLike:()=>{},onComments:()=>{},onShop:()=>{},onProduct:()=>{}});
 const tiles=nodes(tree).filter(n=>n.type==='Pressable'&&n.props.accessibilityLabel?.startsWith('Open Actual product '));
 assert.equal(tiles.length,3,'Two real covers plus one distinct gallery angle, no recycled cover');
});
