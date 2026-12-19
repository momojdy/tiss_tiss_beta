const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const root='src/screens/Main/home/';
test('General live typography preserves light and medium styles and makes heavy styles regular',()=>{
 const source=read('src/shared/appearance/commerceStyles.ts');
 const body=source.slice(source.indexOf('export function generalLiveTypography'),source.indexOf('export function useCommerceTheme'));
 const m={exports:{}};
 new Function('module','exports',ts.transpileModule(body,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
 const {generalLiveTypography}=m.exports;
 const regular={fontSize:14,fontWeight:'400',color:'#BF008E'},medium={fontSize:15,fontWeight:'500'};
 assert.deepEqual(generalLiveTypography({regular,medium,heavy:{fontSize:28,lineHeight:34,fontWeight:'700',color:'#222'}}),{regular,medium,heavy:{fontSize:20,lineHeight:26,fontWeight:'400',color:'#222'}});
 assert.match(source,/live\?generalLiveTypography\(themed\):themed/);
 assert.match(read(root+'GeneralShopping.tsx'),/GeneralLiveTypographyContext.Provider value=\{true\}/);
});
test('live shopping, search, storefront, arrivals and shop chat use the Wantiss signature menu',()=>{
 const menu=read(root+'GeneralSignatureMenu.tsx');
 assert.match(menu,/<PaletteQuickMenu inline visible/);
 assert.match(menu,/regularTypography/);
 assert.match(menu,/toggleMainAppearance/);
 assert.match(menu,/useUnreadSummary/);
 const routes=[['GeneralProductPresentation.tsx','general-product'],['GeneralProductPresentation.tsx','general-showcase'],['GeneralProductPresentation.tsx','general-store'],['GeneralArrivals.tsx','general-arrivals'],['HomeSearchResults.tsx','general-search'],['../mainMessagesScreen.tsx','general-shop-chat']];
 for(const [source,prefix] of routes)assert.match(read(root+source),new RegExp('testPrefix="'+prefix+'"'));
 const host=read(root+'GeneralShopping.tsx');
 for(const [action,handler] of [['home','goHome'],['orders','showOrders'],['saved','showSaved']])assert.ok(host.includes("action==='"+action+"')"+handler+"()"));
 assert.match(host,/onDirectoryAction\(action\)/);
 assert.match(host,/onUniversalAction=\{action=>/);
 const shop=read(root+'discovery/PreviewStorefrontScreen.tsx');
 assert.match(shop,/menu&&catalogue\?catalogue.menu/);
 assert.match(shop,/QUICK_MENU_DOT_SIZES.map/);
});
test('live review does not expose simulated voucher, note, or payment controls',()=>{
 const prepare=read(root+'discovery/PreviewPurchasePreparation.tsx');
 const checkout=read(root+'GeneralCheckoutWorkspace.tsx');
 assert.match(prepare,/\{!catalogue\?<Pressable accessibilityRole="button" accessibilityLabel=\{note\?/);
 assert.match(prepare,/page==='vouchers'&&!catalogue/);
 assert.match(checkout,/p.paymentEnabled&&p.onVoucherChoices\?<Pressable/);
 assert.doesNotMatch(checkout,/Saved in this review only|Ask a friend to pay|setNoteMerchant/);
});
