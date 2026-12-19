const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const directory=read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx');
const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx');
const post=read('src/screens/Main/home/discovery/PreviewFollowingPost.tsx');
const host=read('src/screens/Main/home/GeneralShopping.tsx');
const app=read('App.tsx');
test('directory opens expanded and exposes all five tabs, then switches to compact management',()=>{
 assert.match(directory,/\[expanded,setExpanded\]=useState\(true\)/);
 assert.match(directory,/\['following','Followed'\].*\['recommended','Recommended'\].*\['frequent','Frequent'\].*\['purchased','Purchased'\].*\['delivery','Flash delivery'\]/);
 assert.match(directory,/setExpanded\(old=>!old\)/);
 assert.match(directory,/Switched to compact view/);
 assert.match(directory,/cleanupQuery.current=null;if\(prior\)setQ\(prior\)/);
 assert.match(directory,/setManage\(true\);setExpanded\(false\)/);
 assert.match(directory,/initialNumToRender=\{4\}/);
});
test('filter choices use server counts, and advanced filter reset does not change live query until confirm',()=>{
 assert.match(directory,/page\.status_counts/);
 assert.match(directory,/page\.category_counts/);
 assert.match(directory,/setPreviousDropdown\(directoryDropdown\(menu\)\)/);
 assert.match(directory,/setMenu\(previousDropdown\)/);
 assert.match(directory,/setDraftFilters\(q\);setMenu\('filters'\)/);
 assert.match(directory,/setQ\(draftFilters\);setMenu\(null\)/);
 assert.match(directory,/dropdownLayer/);
});
test('shop search begins with actual frequent visits and searches followed and other shops, restores directory',()=>{
 assert.match(directory,/setQ\(\{\.\.\.defaults,tab:'frequent'\}\)/);
 assert.match(directory,/readShopDirectory\(marketId,\{\.\.\.q,tab:'following'\}/);
 assert.match(directory,/readShopDirectory\(marketId,\{\.\.\.q,tab:'recommended'\}/);
 assert.match(directory,/queryMore\.current=Math\.max\(followed\.total,other\.total\)/);
 assert.match(directory,/previousDirectory\.current=\{query:q,input,expanded,manage,selected,scroll:scrollY\.current,page,assets,offset:offset\.current\}/);
 assert.match(directory,/resumeDirectory.current=saved/);
 assert.match(directory,/setPage\(saved.page\);setAssets\(saved.assets\);setSelected\(saved.selected\)/);
 assert.match(directory,/restoreY\.current=saved\.scroll/);
 assert.match(directory,/setQ\(saved\?\.query\?\?defaults\)/);
});
test('batch grouping uses actual account-scoped groups separately from special follows',()=>{
 const sheet=read('src/screens/Main/home/GeneralShopManagementSheet.tsx');
 assert.match(directory,/changeShopDirectory\(marketId,ids,action\)/);
 assert.match(directory,/onPress=\{\(\)=>setMenu\('group'\)\}/);
 assert.match(directory,/confirmUnfollow\(selected\)/);
 assert.match(directory,/selectDirectoryShops\(page.shops,page.total,SELECTION_LIMIT/);
 assert.match(directory,/ids=\{selected\}/);
 assert.match(sheet,/organizeFollowedShops\(marketId,action==='delete_group'\?\[\]:ids,action,group,value\)/);
});
test('signature quick-menu uses the shared exact action contract and real unread summary',()=>{
 const contract=read('src/shared/quickMenu/menuContract.ts');
 for(const action of ['home','messages','notifications','wallet','saved','orders','activity','help','feedback','business','dark'])assert.ok(contract.includes("['"+action+"'"));
 assert.match(directory,/<PaletteQuickMenu inline visible=\{menu==='more'\}/);
 assert.match(directory,/inbox=useUnreadSummary\(dark\)/);
 assert.match(directory,/toggleMainAppearance\(\)/);
 assert.match(host,/action==='orders'\)showOrders\(\)/);
 assert.match(host,/action==='saved'\)showSaved\(\)/);
 assert.match(host,/cartHost.onMessages\(\)/);
 assert.match(app,/setQuickMenuReturnScreen\('home'\);setBuyerScreen\(action==='wallet'\?'wallet':'universalActivity'\)/);
 assert.match(app,/setMessageHubInitialTab\(action\)/);
 assert.match(app,/handleOpenBusinessSpace\('home'\)/);
});
test('Favs uses regular and medium Wantiss typography without heavy fonts or layout changes',()=>{
 assert.match(directory,/shopName:\{fontFamily:F_INTER,fontSize:14,fontWeight:'400'/);
 assert.match(directory,/avatarWrap:\{[^}]*borderWidth:0\.5/);
 assert.match(directory,/chipText:\{fontFamily:F_INTER,fontSize:12,fontWeight:'400'/);
 assert.match(post,/authorName:\{fontFamily:F_INTER,fontSize:15,fontWeight:'500'/);
 for(const source of [directory,post,feed,read('src/screens/Main/home/discovery/PreviewFollowingActionsSheet.tsx'),read('src/screens/Main/home/discovery/PreviewFollowingFeed.tsx')]){
  assert.doesNotMatch(source,/fontWeight:\s*['"](?:600|700|800|900|bold)['"]/);
  assert.doesNotMatch(source,/strongTypography|liveAuthorName|liveFollowingFeedStyles/);
 }
 assert.match(feed,/useCommerceTheme\(followingFeedStyles,baseColors\)/);
 assert.doesNotMatch(directory,/PREVIEW_PRODUCTS|FOLLOWING_POSTS|sampleShop/);
});
