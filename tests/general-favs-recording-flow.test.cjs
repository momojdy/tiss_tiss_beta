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
test('batch grouping uses real special-follow and unfollow operations; no fictional custom groups',()=>{
 assert.match(directory,/changeShopDirectory\(marketId,ids,action\)/);
 assert.match(directory,/act\(selected,'special'\)/);
 assert.match(directory,/act\(selected,'unspecial'\)/);
 assert.match(directory,/confirmUnfollow\(selected\)/);
 assert.match(directory,/selectDirectoryShops\(page.shops,page.total,SELECTION_LIMIT/);
});
test('quick-menu destinations dispatch host navigation and use real unread count',()=>{
 for(const action of ['messages','home','me','cart','orders','activity','saved','help','feedback','report']) assert.ok(directory.includes("['"+action+"'"));
 assert.match(directory,/messageCount>99\?'99\+'/);
 assert.match(host,/action==='cart'\)showCart\(\)/);
 assert.match(host,/action==='orders'\)showOrders\(\)/);
 assert.match(host,/action==='saved'\)showSaved\(\)/);
 assert.match(host,/cartHost\.onMessages\(\)/);
 assert.match(host,/cartHost\.onMe\(\)/);
 assert.match(app,/setQuickMenuReturnScreen\('home'\);setBuyerScreen\('universalActivity'\)/);
 assert.match(app,/Report General shopping content/);
});
test('Favs uses regular and medium Wantiss typography without heavy fonts or layout changes',()=>{
 assert.match(directory,/shopName:\{fontFamily:F_INTER,fontSize:15,fontWeight:'500'/);
 assert.match(directory,/chipText:\{fontFamily:F_INTER,fontSize:12,fontWeight:'400'/);
 assert.match(post,/authorName:\{fontFamily:F_INTER,fontSize:15,fontWeight:'500'/);
 for(const source of [directory,post,feed,read('src/screens/Main/home/discovery/PreviewFollowingActionsSheet.tsx'),read('src/screens/Main/home/discovery/PreviewFollowingFeed.tsx')]){
  assert.doesNotMatch(source,/fontWeight:\s*['"](?:600|700|800|900|bold)['"]/);
  assert.doesNotMatch(source,/strongTypography|liveAuthorName|liveFollowingFeedStyles/);
 }
 assert.match(feed,/useCommerceTheme\(followingFeedStyles,baseColors\)/);
 assert.doesNotMatch(directory,/PREVIEW_PRODUCTS|FOLLOWING_POSTS|sampleShop/);
});
