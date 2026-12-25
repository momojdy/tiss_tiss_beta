const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('client and server use identical canonical source parser',async()=>{
 const c=await import('../src/screens/businessSpace/generalImportLinks.ts'),s=await import('../supabase/functions/wantiss-general-link/parse.ts');
 for(const input of ['https://item.taobao.com/item.htm?id=123','分享 https://m.1688.com/offer/123.html?token=private','https://detail.tmall.com/item.htm?id=123']){
  assert.deepEqual(c.parseSupplierLink(input),s.parseSupplierLink(input));assert.equal(c.parseSupplierLink(input).source_product_id,'123');
 }
 for(const input of ['https://m.tb.cn/x','https://qr.1688.com/x','http://item.taobao.com/item.htm?id=1','https://item.taobao.com.attacker.test/item.htm?id=1','https://item.taobao.com:444/item.htm?id=1','https://x@item.taobao.com/item.htm?id=1','https://item.taobao.com/item.htm?id=1&id=2','https://detail.1688.com/offer/abc.html','https://detail.1688.com/offer/1.html https://detail.1688.com/offer/2.html'])for(const parser of [c,s])assert.throws(()=>parser.parseSupplierLink(input),input);
});
test('source resolver and photo server reject uncontrolled redirects and bind to authenticated access',()=>{
 const l=read('supabase/functions/wantiss-general-link/index.ts'),m=read('supabase/functions/wantiss-general-media/index.ts'),i=read('supabase/functions/wantiss-general-media/image.ts');
 assert.match(l,/method:'HEAD',redirect:'manual'/);assert.match(l,/i<=3/);assert.match(l,/capability_enabled/);assert.match(l,/shortHosts.has/);
 assert.match(m,/auth.getUser/);assert.match(m,/wantiss_general_media_context/);assert.match(m,/wantiss_general_media_admit/);assert.match(m,/redirect:'error'/);assert.match(m,/createSignedUrl\(a.path,300\)/);
 assert.match(i,/maxResolutionInMP:12/);assert.match(i,/maxMemoryUsageInMB:90/);assert.match(i,/jpeg.encode/);
});
test('General editor never makes supplier cost a retail price or invents fulfillment',()=>{
 const w=read('src/screens/businessSpace/GeneralProductsWorkspace.tsx'),g=read('src/screens/businessSpace/BusinessSpaceGeneral.tsx'),f=read('src/screens/businessSpace/GeneralFulfillmentSettings.tsx');
 assert.match(w,/amount\(d.price_minor\)/);assert.match(w,/p_price_minor:minor\(price\)/);assert.match(w,/p_revision:d.revision/);
 assert.match(w,/wantiss_general_publish/);assert.match(w,/editable&&!d.merchant_direct_publication/);assert.match(w,/d.publication_enabled/);
 assert.match(g,/GeneralProductsWorkspace/);assert.match(g,/GeneralFulfillmentSettings/);
 assert.match(f,/wantiss_general_set_delivery_area/);assert.match(f,/wantiss_general_set_store_pickup/);
 assert.doesNotMatch(w,/APIFY_TOKEN|stripe\.com|service_role/);
});
test('published subscription catalogue is informational and complimentary quota has an explicit lifetime label',()=>{
 const g=read('src/screens/businessSpace/BusinessSpaceGeneral.tsx');
 assert.match(g,/wantiss_import_plan_catalogue/);assert.match(g,/Lifetime access · monthly allowance/);
 assert.match(g,/GeneralImportBilling/);
 const b=read('src/screens/businessSpace/GeneralImportBilling.tsx');assert.match(b,/wallet_purchases_enabled/);assert.match(b,/Purchases are paused/);
 assert.doesNotMatch(g,/create_payment_intent|stripe\.com|activate_billing/);
});


test('General production cart and merchant workspace are gated and use canonical RPCs',()=>{
 const home=read('src/screens/Main/mainHomeScreen.tsx'),shop=read('src/screens/Main/home/GeneralShopping.tsx'),api=read('src/lib/generalCommerce.ts'),merchant=read('src/screens/businessSpace/GeneralCommerceWorkspace.tsx'),billing=read('src/screens/businessSpace/GeneralImportBilling.tsx');
 assert.match(home,/!offline&&marketId&&addressBookOwner\?\s*<GeneralShopping/);
 assert.match(home,/showFeed=\{channel==='forYou'\}/);
 assert.match(home,/renderFeed=\{renderHomeFeed\}/);
 assert.match(shop,/if\(!state\|\|\(!state.catalogue_enabled&&!arrivals&&!routes.some\(route=>route.kind==='favShops'\)\)\)return renderFeed\(unavailableFeed\)/);
 for(const n of ['cart_set','cart_quote','begin_checkout','order_action','orders'])assert.match(api,new RegExp('wantiss_general_'+n));
 assert.match(merchant,/wantiss_general_set_payout_preference/);assert.match(merchant,/External payment destinations remain unavailable/);
 assert.match(billing,/wantiss_import_buy_topup_wallet/);assert.match(billing,/wantiss_import_buy_plan_wallet/);
 assert.doesNotMatch(shop,/wallet_transactions|service_role|APIFY_TOKEN/);
});
test('Published General products replace the neutral For you mosaic with the two-column shopping grid',()=>{
 const feed=read('src/screens/Main/home/HomeFeed.tsx'),shop=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.match(feed,/if \(catalogue\) \{\s*return <HomeStateSurface[^>]+state="ready"[^>]+>\{catalogue\}\{children\}\{additionalResults\}/);
 assert.match(shop,/renderFeed\(showFeed&&visibleProducts.length>0\?<\>[\s\S]*?<GeneralProductGrid products=\{visibleProducts\}/);
 assert.match(shop,/showFeed&&products.length>0&&recommendation.ready/);
 assert.match(shop,/columns\[index%2\]/);
 assert.match(shop,/useGeneralCover\(marketId,product\.id\)/);
 assert.match(read('supabase/functions/wantiss-general-media/index.ts'),/!isReview&&input.cover_only===true\?data.slice\(0,1\):data/);
 assert.doesNotMatch(shop,/<Text style=\{heading\}>General<\/Text>|previewCatalog|PREVIEW_PRODUCTS/);
 assert.match(shop,/<PreviewProductTile[\s\S]+?isNew:isGeneralJustIn\(product,/);
 assert.doesNotMatch(shop,/label=\{?'Cart \('/);
 const detail=read('src/screens/Main/home/GeneralProductPresentation.tsx'),search=read('src/screens/Main/home/HomeSearchResults.tsx');
 assert.match(detail,/<PreviewProductScreen/);
 assert.match(detail,/useGeneralGalleryReader\(marketId\)/);
 assert.match(detail,/if\(coverOnly\)return/);
 assert.match(detail,/gallery\(productId\)/);
 assert.match(detail,/return !coverOnly&&photos\?\.length\?photos:cover\?\[cover\]:undefined/);
 assert.match(read('src/screens/Main/home/discovery/PreviewMediaScreens.tsx'),/snapToInterval=\{panorama.entryHeight\}/);
 assert.doesNotMatch(detail,/PREVIEW_PRODUCTS|getPreviewReviews|PreviewWalletGroup/);
 assert.match(search,/readMarketSearch\(marketId,effectiveQuery,controller.signal/);
});
test('physical card service verifies signatures and uses authoritative amount, idempotency and isolated secrets',()=>{
 const s=read('supabase/functions/wantiss-general-payments/index.ts');
 assert.match(s,/GENERAL_STRIPE_APPROVED/);assert.match(s,/constructEventAsync/);assert.match(s,/auth.getUser/);assert.match(s,/wantiss_general_card_context/);assert.match(s,/wantiss_general_card_bind/);assert.match(s,/amount:p.total_minor/);assert.match(s,/idempotencyKey:'wantiss-general:'/);assert.match(s,/wantiss_general_card_refunded/);assert.match(s,/wantiss_general_card_expiry_queue/);assert.match(s,/GENERAL_COMMERCE_WORKER_SECRET/);
});
test('confirmed financial requests persist their operation and exact quote/terms before RPC',()=>{
 const s=read('src/screens/Main/home/GeneralShopping.tsx'),b=read('src/screens/businessSpace/GeneralImportBilling.tsx'),p=read('src/lib/generalPending.ts');
 assert.match(p,/AsyncStorage.setItem/);assert.match(p,/owner\+'\.'\+scope/);
 assert.match(s,/await writeGeneralPending\(storageKey,pending\);operation.current=pending/);
 assert.match(s,/pending.key,pending.quote/);assert.match(read('src/screens/Main/home/GeneralCheckoutWorkspace.tsx'),/Resume previous checkout/);
 assert.match(b,/await writeGeneralPending\(storageKey,pending\);op.current=pending/);assert.match(b,/p_key:pending.key,p_expected_minor:pending.price/);
 assert.doesNotMatch(p,/client_secret|paymentIntentClientSecret/);
});

test('native Stripe PaymentSheet is excluded from web bundling and availability',()=>{
 const web=read('src/screens/Main/home/GeneralCardPayment.web.tsx'),shop=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.doesNotMatch(web,/from ['"]@stripe\/stripe-react-native/);assert.match(shop,/s.card_enabled&&Platform.OS!=='web'/);
});

test('New Arrivals shares the preview calendar and automatically requests further authorized products',()=>{
 const home=read('src/screens/Main/mainHomeScreen.tsx'),arrivals=read('src/screens/Main/home/GeneralArrivals.tsx');
 const shop=read('src/screens/Main/home/GeneralShopping.tsx'),search=read('src/screens/Main/home/HomeSearchResults.tsx');
 const preview=read('src/screens/Main/home/discovery/PreviewStorefrontScreen.tsx');
 assert.match(home,/openGeneral\(\{kind:'arrivals'\}\)/);
 for(const source of [arrivals,preview]){
  assert.match(source,/<ShoppingArrivalsLayout/);
  assert.match(source,/<ShoppingArrivalCard/);
 }
 assert.match(arrivals,/readGeneralArrivals\(marketId,day,from\)/);
 for(const source of [arrivals,preview,search])assert.match(source,/nearShoppingEnd\(/);
 assert.doesNotMatch(shop+search,/See more products/);
});

test('General Group Buy drafts use the approved price and timer presentation without opening a session',()=>{
 const editor=read('src/screens/businessSpace/GeneralGroupBuyDraft.tsx');
 const visuals=read('src/screens/Main/home/discovery/PreviewWalletGroupBuy.tsx');
 assert.match(editor,/<ShoppingGroupBuyDraftPreview/);
 assert.match(editor,/p_minimum_buyers:fixedBuyers/);
 assert.match(editor,/p_group_duration_minutes:fixedMinutes/);
 assert.match(editor,/p_expected_updated_at:variant.updated_at/);
 assert.match(visuals,/\{previewGroupClock\(seconds\)\}/);
 assert.doesNotMatch(editor,/wantiss_general_begin_checkout|PreviewWalletGroupJoinOverlay/);
});

test('live Showcase, details and shop mount the original screens and retain routes on Back',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const showcase=read('src/screens/Main/home/discovery/PreviewMediaScreens.tsx');
 const details=read('src/screens/Main/home/discovery/PreviewProductScreen.tsx');
 for(const screen of ['PreviewProductScreen','PreviewDiscoveryScreen','PreviewStorefrontScreen']){
  assert.ok(adapter.includes('<'+screen));
 }
 assert.match(host,/routes\.map\(\(route,index\)=>/);
 assert.match(host,/StyleSheet.absoluteFill,\{opacity:visible\|\|behindSheet\?1:0\}/);
 assert.match(adapter,/positions.current.get\(id\)\?\?0/);
 assert.match(showcase,/galleryRef.current\?\.scrollTo\(\{x: next \* mediaWidth, animated: true\}\)/);
 assert.match(details,/catalogue\?\[\]:getPreviewReviews/);
 assert.match(details,/<PreviewProductHighlights product=\{product\}/);
 assert.match(details,/<PreviewProductDetailImages product=\{product\}/);
 assert.match(details,/testID="preview-product-sticky-tabs"/);
 assert.match(details,/testID="preview-product-buy" disabled=\{[^}]+\} accessibilityRole="button" onPress=\{\(\) => openOptions\('buy'\)\}/);
});

test('General arrivals opens details and Add to cart uses the preview sheet with canonical cart changes',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const cart=read('src/screens/Main/home/GeneralCartWorkspace.tsx');
 const migration=read('supabase/migrations/20261218050941_wantiss_general_shopping_cart_workspace.sql');
 assert.match(host,/<GeneralArrivals[\s\S]*onProduct=\{product=>openDetails\(product\)\} onQuick=\{quickAdd\}/);
 assert.match(adapter,/<PreviewStoreQuickOptions[\s\S]*onAdd=\{onSave\}/);
 assert.match(adapter,/<PreviewPurchasePreparation[\s\S]*intent=\{purchaseReview\?'buy':'cart'\}/);
 assert.match(host,/await update\(changes\);\s+setRoutes\(previous=>previous\.at\(-1\)\?\.kind==='prepare'\?previous\.slice\(0,-1\):previous\)/);
 assert.match(cart,/disabled=\{!selected.length\|\|busy\|\|belowMinimum\}/);
 assert.match(migration,/GENERAL_CART_CHANGED/);
 assert.match(migration,/GENERAL_ITEM_UNAVAILABLE/);
 assert.doesNotMatch(migration,/wantiss_general_begin_checkout|wallet_debit/);
});


test('General buyer actions reuse the preview shell while checkout stays paused',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const sheet=read('src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx');
 const store=read('src/screens/Main/home/discovery/PreviewStorefrontScreen.tsx');
 assert.match(host,/<ShoppingFavoriteChooser[\s\S]*onAssign=\{assignSave\}/);
 assert.match(host,/onMessage=\{\(\)=>messageShop\(route.product\)\}/);
 assert.match(host,/onSave=\{route.buy\?\(selection,review\)=>continuePurchase/);
 assert.match(host,/checkoutAvailable delivery=\{delivery\}/);
 assert.match(host,/Review is a navigation-only action/);
 assert.match(sheet,/checkoutUnavailable\?'Checkout unavailable'/);
 assert.match(sheet,/disabled=\{checkoutUnavailable\|\|/);
 assert.match(sheet,/const checkoutUnavailable=!!catalogue\?\.purchaseReview&&!catalogue.checkoutAvailable/);
 assert.match(store,/dockGroup: \{flex: 1, minWidth: 0, borderRadius: 999/);
 assert.match(store,/const SHOP_HOME_SIZE = 52/);
 assert.match(store,/dockSurface: \{height: SHOP_HOME_SIZE, borderRadius: SHOP_HOME_SIZE \/ 2/);
 const tile=host.slice(host.indexOf('function CatalogueProductTile'),host.indexOf('export function GeneralProductGrid'));
 assert.doesNotMatch(tile,/onSave=|saved=|onDiscover=/);
});

test('General cover batches and shop messages reuse scoped live contracts',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const edge=read('supabase/functions/wantiss-general-media/index.ts');
 assert.match(host,/freshDiscovery\(marketId\)\.then/);
 assert.match(host,/feedStatus==='loading'\?<GeneralFeedLoading/);
 assert.match(edge,/input.action==='buyer_covers'[\s\S]*?p_actor:user.id[\s\S]*?createSignedUrls/);
 const file=require('node:fs').readdirSync(require('node:path').join(__dirname,'../supabase/migrations')).find(name=>name.endsWith('_wantiss_general_shop_conversations_and_covers.sql'));
 const migration=read('supabase/migrations/'+file);
 assert.match(migration,/catalogue_visible\(c.id,p_market_id,p_actor\)/);
 assert.match(migration,/catalogue_visible\(c.id,p_market_id,actor\)/);
 assert.match(migration,/as restrictive for insert to authenticated/);
 assert.doesNotMatch(migration,/wantiss_general_begin_checkout|wallet_debit/);
});

test('General merchant thumbnails and live related search use authenticated catalogue data only',()=>{
 const workspace=read('src/screens/businessSpace/GeneralProductsWorkspace.tsx');
 const screen=read('src/screens/Main/home/discovery/PreviewProductScreen.tsx');
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const search=read('src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx');
 assert.match(workspace,/action:'list',business_id:businessId,draft_id:id/);
 assert.match(workspace,/<DraftCover url=\{covers\[d.id\]\}/);
 assert.match(workspace,/Math.min\(3,ids.length\)/);
 assert.match(screen,/onClose=\{\(\) => setGallerySearch\(null\)\}[^\n]+catalogue=\{catalogue\?\.similar\}/);
 assert.match(screen,/testID="preview-gallery-find-similar"[\s\S]*?disabled=\{!!gallerySearch \|\| imageCount === 0\}/);
 assert.match(adapter,/findGeneralSimilar\(marketId,product.id,media.id\)/);
 assert.match(read('supabase/migrations/20261218064134_wantiss_general_image_similarity.sql'),/a.product_id<>p_product_id/);
 assert.match(search,/catalogue\?\[\]:PREVIEW_PRODUCTS.filter/);
 assert.match(search,/catalogue.cover\(item.id,s.photo\)/);
 assert.match(search,/formatShoppingPrice\(item\)/);
});
test('General purchase sheet displays saved addresses and server prices and preserves real SKU IDs',()=>{
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const sheet=read('src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx');
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.match(host,/if\(!quick\)void loadAddresses\(\)/);
 assert.match(adapter,/delivery=\{accountDelivery\} onDelivery=\{onDelivery\}/);
 assert.match(sheet,/selectedAddress&&!selectedPickup\?<SavedAddressRow/);
 assert.match(sheet,/generalReviewSubtotal\(allSelections,catalogue.variants,'regularMinor'\)/);
 assert.match(sheet,/Items after discounts/);
 assert.match(sheet,/Product photos are shared across variants/);
 assert.match(host,/generalReviewRows\(direct.product,direct.review\?\.selections/);
 assert.match(host,/push\(\{kind:'checkout',direct:\{product,selection,review\}\}\)/);
});


test('live checkout shares approved preview geometry and never substitutes illustrative commerce data',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const checkout=read('src/screens/Main/home/GeneralCheckoutWorkspace.tsx');
 assert.match(checkout,/useCheckoutTheme/);
 assert.match(checkout,/CartAddressSheet delivery=/);
 assert.match(checkout,/p.quote\?\.payment_methods/);
 assert.match(checkout,/p.quote.total_minor/);
 assert.doesNotMatch(checkout,/PREVIEW_PRODUCTS|cartQuote\(|merchantDeliveryOptions\(|FRIENDS|addPreviewCartLine/);
 assert.match(host,/if\(reviewOnly\|\|!state\?\.checkout_enabled\)throw Error\('GENERAL_CHECKOUT_DISABLED'\)/);
 assert.match(host,/quoteGeneralCart\(marketId,groups\)/);
 assert.match(host,/!quote.payment_methods.includes\(rail\)/);
 assert.match(host,/onResume=\{operation.current&&retryReady/);
});

test('product delivery opens account-backed picker; cart related results use the original listing as context',()=>{
 const product=read('src/screens/Main/home/discovery/PreviewProductScreen.tsx');
 const host=read('src/screens/Main/home/GeneralShopping.tsx');
 const adapter=read('src/screens/Main/home/GeneralProductPresentation.tsx');
 const cart=read('src/screens/Main/home/GeneralCartWorkspace.tsx');
 assert.match(product,/catalogue&&active&&sheet==='delivery'\?<CartAddressSheet delivery=\{demoDelivery\}/);
 assert.match(adapter,/delivery=\{accountDelivery\} deliveryConfirmed=/);
 assert.match(host,/const openDetails=.*void loadAddresses\(\)/);
 assert.match(cart,/onSimilar\(row,row.product\)/);
 assert.match(host,/excludeId:row.product_id/);
 assert.match(adapter,/row.id!==excludeId/);
});

test('staged Apify imports preserve identities and exact photo provenance without copying supplier prices or inventory',()=>{
 const sql=read('supabase/migrations/20261218095141_wantiss_general_apify_staged_variants_and_photo_mapping.sql');
 assert.match(sql,/jsonb_build_object\('id',gen_random_uuid\(\),'source_sku_id',v->>'source_sku_id'/);
 assert.match(sql,/'price_minor',null,'stock',null/);
 assert.match(sql,/sku_rows=case when jsonb_array_length\(sku_rows\)=0 then source_rows else sku_rows end/);
 assert.match(sql,/split_part\(token,':',2\)=v->>'id'/);
 assert.match(sql,/m.source_url=sku.image_url/);
 assert.match(sql,/new.status<>'published' or old.status='published'/);
 assert.match(sql,/revoke all on function wantiss_import_private.stage_general_apify_variants/);
 assert.doesNotMatch(sql,/begin_general_checkout|general_wallet_effect|set status='published'/);
});
