const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {restoreMainAppearance,restoreProtectedSurface}=require('./restore-main-appearance.cjs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const directory = path.join(root, 'src/screens/Main/home/discovery');
const modules = new Map();
function load(name) {
  const file = path.join(directory, name + '.ts');
  if (modules.has(file)) return modules.get(file);
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(request => {
    if (/\.(jpg|png|webp)$/.test(request)) {
      const asset = path.resolve(directory, request);
      assert.ok(fs.existsSync(asset), `Bundled photo exists: ${request}`);
      return asset;
    }
    if (['../../../../shared/addresses/addressTags','../../../../shared/messaging/conversationContacts','../../../../shared/messaging/conversationSharing'].includes(request)) return load(request);
    if (request==='./generalQuantityPricing'&&name==='../../../../lib/generalPurchaseReview') return load('../../../../lib/generalQuantityPricing');
    if (request.startsWith('./')) return load(request.slice(2));
    throw Error(`Unexpected runtime dependency ${request}`);
  }, mod, mod.exports);
  modules.set(file, mod.exports);
  return mod.exports;
}
const catalog = load('previewCatalog');
const state = load('previewState');
const types = load('previewTypes');
const products = catalog.PREVIEW_PRODUCTS;

test('Wallet-only demo group offers are limited to six verified existing base products', () => {
  const policy = load('previewWalletGroupPolicy');
  const matches = products.filter(product => policy.getPreviewGroupOffer(product));
  assert.equal(matches.length, 6);
  for (const product of matches) {
    const offer = policy.getPreviewGroupOffer(product);
    assert.equal(offer.productId, product.id);
    assert.ok(offer.groupPricePhp > 0 && offer.groupPricePhp < offer.normalPricePhp);
    assert.equal(offer.savingPhp, offer.normalPricePhp - offer.groupPricePhp);
    assert.equal(policy.getPreviewGroupSessions(product.id).length, 6);
    assert.equal(new Set(policy.getPreviewGroupSessions(product.id).map(group => group.id)).size, 6);
    assert.deepEqual(policy.getPreviewGroupSessions(product.id), policy.getPreviewGroupSessions(product.id),
      'A running preview must not reset a countdown');
  }
  assert.equal(policy.getPreviewGroupOffer(catalog.getPreviewSellerOffers(matches[0].id)[1]), null,
    'Do not advertise an offer belonging to a different merchant');
  assert.equal(policy.previewGroupClock(0), '00:00:00');
  assert.equal(policy.previewGroupClock(91), '00:01:31');
  assert.equal(policy.previewGroupSecondsRemaining(900, 1000), 0);
});

test('Pinduoduo-inspired groups scroll through all six with compact Join now buttons', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(source, /const GROUP_VISIBLE_ROWS = 2/);
  assert.match(source, /const GROUP_ROW_HEIGHT = 48/);
  assert.match(source, /const GROUP_ADVANCE_MS = 3900/);
  assert.match(source, /getPreviewGroupSessions\(product\.id\)/);
  assert.match(source, /\[\.\.\.groups, \.\.\.groups\.slice\(0, GROUP_VISIBLE_ROWS\)\]/);
  assert.match(source, /snapToInterval=\{GROUP_ROW_HEIGHT\}/);
  assert.match(source, /onScrollBeginDrag=\{\(\) => \{pauseUntil\.current = Date\.now\(\) \+ GROUP_PAUSE_AFTER_TOUCH_MS;\}\}/);
  assert.match(source, /onScrollEndDrag=\{settle\} onMomentumScrollEnd=\{settle\}/);
  assert.match(source, /scroll\.current\?\.scrollTo\(\{y: next \* GROUP_ROW_HEIGHT, animated: true\}\)/);
  assert.match(source, /scroll\.current\?\.scrollTo\(\{y: 0, animated: false\}\)/);
  assert.match(source, /if \(!active \|\| !foreground \|\| reducedMotion \|\| groups\.length <= GROUP_VISIBLE_ROWS\) return/);
  assert.match(source, /AccessibilityInfo\.isReduceMotionEnabled\(\)/);
  assert.match(source, /AppState\.addEventListener\('change'/);
  assert.match(source, /clearInterval\(interval\)/);
  assert.match(source, /style=\{\(\{pressed\}\) => \[s\.joinTouch, pressed && !disabled && s\.joinPressed\]\}/);
  assert.match(source, /disabled=\{disabled\} onPress=\{\(\) => onSelect\(group\)\}/);
  assert.match(source, /joinButton: \{minHeight: 31, backgroundColor: colors\.accent/);
  assert.match(source, /Wantiss wallet funds required/);
  assert.match(source, /<Svg width=\{13\} height=\{13\}[^>]*strokeWidth=\{1\.4\}/);
  assert.doesNotMatch(source, /Wantiss Wallet only|Available Wantiss Wallet funds required/);
  assert.match(source, /walletRequirement: \{flexDirection: 'row', alignItems: 'center'/);
  assert.match(source, /section: \{marginHorizontal: 16, marginVertical: 6, paddingVertical: 4/);
  assert.match(source, /borderBottomColor: colors\.line/);
  assert.doesNotMatch(source, /<Text style=\{s\.offerLabel\}>Group price<\/Text>/);
  assert.match(source, /groupViewport: \{height: GROUP_ROW_HEIGHT \* GROUP_VISIBLE_ROWS/);
  assert.match(source, /participants\.map\(\(member,personIndex\)=><PreviewGroupAvatar key=\{member\.id\} groupIndex=\{index % groups\.length\} personIndex=\{personIndex\} photoIndex=\{member\.photoIndex\}/);
  assert.match(source, /testID=\{'preview-wallet-group-avatar-' \+ groupIndex \+ '-' \+ personIndex\}/);
  assert.match(source, /const DEMO_AVATAR_PHOTOS = \[/);
  assert.match(source, /const photo = DEMO_AVATAR_PHOTOS\[/);
  assert.match(source, /<PreviewImage source=\{photo\} contentFit="cover" style=\{s\.avatarPhoto\}\/>/);
  assert.doesNotMatch(source, /DEMO_AVATAR_COLORS|<Svg width="100%"/);
  assert.match(source, /avatar: \{width: 30, height: 30, borderRadius: 15/);
  assert.doesNotMatch(source, /<Ionicons name="person" size=\{16\}|<Ionicons name="person-outline" size=\{15\}/);
  assert.doesNotMatch(source, /Sample groups · No real buyers or Wallet charges/);
  assert.match(source, /groupTiming: \{minWidth: 65, flexShrink: 0, alignItems: 'flex-end'/);
  assert.match(source, /const participants = previewLatestGroupParticipants\(group, joined\)/);
  assert.match(source, /participants\.map\(member=><Text key=\{member\.id\}[\s\S]*?\{member\.name\}<\/Text>/);
  assert.doesNotMatch(source, /GROUP_DISPLAY_NAMES/);
  assert.match(source, /<Text maxFontSizeMultiplier=\{1\.2\} numberOfLines=\{1\} style=\{\[s\.timer, disabled && s\.timerInactive\]\}>\{previewGroupClock\(remaining\)\}<\/Text>/);
  assert.match(source, /timer: \{fontSize: 11, lineHeight: 15, fontVariant: \['tabular-nums'\], color: colors\.muted/);
  assert.match(source, /<View style=\{s\.groupTiming\}>[\s\S]*?placesLeft \+ ' needed'[\s\S]*?previewGroupClock\(remaining\)/);
  assert.match(source, /remaining \? 'Join now' : 'Ended'/);
  assert.doesNotMatch(source, /Join with Wallet|groups forming/);
  assert.match(source, /joinButtonInactive: \{backgroundColor: colors\.soft\}/);
  assert.match(source, /offerPrice: \{fontSize: 17/);
  assert.match(source, /groupPrice: \{fontSize: 17/);
  assert.match(source, /confirmText: \{fontSize: 13, color: colors\.accent/);
  assert.match(pdp, /price: \{ fontSize: 18, lineHeight: 23/);
  assert.match(pdp, /optionPrice: \{ fontSize: 19, lineHeight: 25/);
  assert.match(pdp, /price: \{ fontSize: 18, lineHeight: 23/);
});

test('group-buy list has a compact tinted price band and flat hairline-separated rows', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  assert.match(screen, /section: \{marginHorizontal: 16, marginVertical: 6, paddingVertical: 4,\s*backgroundColor: colors\.surface\}/);
  assert.match(screen, /offerLine: \{[^}]*backgroundColor: '#FFF5FA', borderRadius: 5/);
  assert.match(screen, /section: \{marginHorizontal: 16, marginVertical: 6/);
  assert.match(screen, /justifyContent: 'space-between', paddingHorizontal: 2, borderBottomWidth/);
  assert.match(screen, /const GROUP_ROW_HEIGHT = 48/);
  assert.match(screen, /groupRow: \{height: GROUP_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center',[\s\S]*?borderBottomColor: colors\.line, gap: 8\}/);
  assert.match(screen, /<View testID="preview-wallet-group-section" style=\{s\.section\} onLayout=\{onLayout\}>/);
});

test('Wallet group eligibility refuses cards, insufficient funds, missing FX and expired groups', () => {
  const p = load('previewWalletGroupPolicy');
  assert.equal(p.requiredPreviewWalletUsdCents(550, 55), 1000);
  assert.equal(p.requiredPreviewWalletUsdCents(550, 0), null);
  assert.equal(p.requiredPreviewWalletUsdCents(550, NaN), null);
  const base = {balanceUsd: 20, phpPerUsd: 55, groupPricePhp: 550,
    committedUsdCents: 0, nowMs: 10000, endsAtMs: 20000};
  assert.deepEqual(p.checkPreviewWalletGroupEligibility(base).reason, 'eligible');
  assert.deepEqual(p.checkPreviewWalletGroupEligibility({...base, balanceUsd: 9.99}).reason, 'insufficient_funds');
  assert.deepEqual(p.checkPreviewWalletGroupEligibility({...base, committedUsdCents: 1001}).reason, 'insufficient_funds');
  assert.deepEqual(p.checkPreviewWalletGroupEligibility({...base, phpPerUsd: 0}).reason, 'invalid_quote');
  assert.deepEqual(p.checkPreviewWalletGroupEligibility({...base, nowMs: 20000}).reason, 'expired');
  assert.deepEqual(p.checkPreviewWalletGroupEligibility({...base, alreadyJoined: true}).reason, 'already_joined');
  assert.equal(p.checkPreviewWalletGroupEligibility(base).requiredUsdCents, 1000);
});

test('Wallet group preview only reads signed-in Wallet funds and never sends a card or payment request', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  const product = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const model = fs.readFileSync(path.join(directory, 'useHomeDesignPreview.ts'), 'utf8');
  assert.match(screen, /supabase\.auth\.getUser\(\)/);
  assert.match(screen, /\.from\('wallets'\)/);
  assert.match(screen, /\.from\('exchange_rates'\)/);
  assert.match(screen, /getPreviewGroupSessions\(product\.id\)/);
  assert.match(screen, /setInterval\(\(\) => setNow\(Date\.now\(\)\), 1000\)/);
  assert.match(screen, /testID="preview-wallet-group-join-sheet"/);
  assert.match(screen, /testID="preview-wallet-group-confirm"/);
  assert.match(screen, /disabled=\{!eligible\?\.allowed \|\| confirming\}/);
  assert.match(screen, /const fresh = await refresh\(\)/);
  assert.match(screen, /onPreviewJoin\(\{groupId: group\.id, productId: product\.id/);
  assert.doesNotMatch(screen, /supabase\.rpc|\.insert\(|\.update\(|\.delete\(|stripe|paymentMethod.*card|charge\(/i);
  assert.match(product, /groupOffer \? <PreviewWalletGroupSection/);
  assert.match(product, /<PreviewWalletGroupJoinOverlay key=\{selectedGroup\.id\}/);
  assert.match(journey, /onPreviewJoinGroup=\{model\.previewJoinGroup\}/);
  assert.match(model, /joinedGroupRef\.current\.some\(value => value\.groupId === join\.groupId\)/);
  assert.match(model, /previewCommitmentsUsdCents: joinedGroups\.reduce/);
  assert.match(model, /setJoinedGroups\(\[\]\); joinedGroupRef\.current = \[\]/);
  assert.match(screen, /Cards, cash and split payments are not available/);
});

test('browse-channel search opens an empty draft and Home product colors alternate by row', () => {
  const createElement = (type, props, ...children) => ({type, props: {...props, children}});
  const react = {createElement, default: {createElement}, useMemo: factory => factory(), useState: value => [value, () => {}], useEffect: () => {}};
  const mod = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(path.join(directory, 'DiscoveryPreviewFeed.tsx'), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React}}).outputText;
  const dependencies = {
    '../../../../shared/appearance/commerceStyles': {useCommerceTheme:(styles,colors)=>({styles,colors,dark:false})},
    react,
    'react-native': {View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView', Animated: {View: 'AnimatedView'}, AppState: {currentState: 'active'}, StyleSheet: {create: value => value, hairlineWidth: 1}},
    '@expo/vector-icons': {MaterialCommunityIcons: 'Icon', MaterialIcons: 'Icon'},
    '../homeConstants': {BLACK87: '#222', TEASER_H: 156},
    '../homeStyles': {s: {}},
    '../HomeContentContext': {useHome: () => ({copy: {}})},
    './previewCatalog': catalog,
    './PreviewPrimitives': {PreviewEmpty: 'Empty', PreviewImage: 'Image', PreviewProductTile: 'Tile', colors: {}},
    './previewTypes': types,
  };
  new Function('require', 'module', 'exports', code)(request => {
    assert.ok(request in dependencies, `Known feed dependency ${request}`);
    return dependencies[request];
  }, mod, mod.exports);
  let query;
  const tree = mod.exports.DiscoveryPreviewFeed({channel: 'categories', favorites: [], cartCount: 0, onSearch: (value = '') => {query = value;}});
  const nodes = [];
  function visit(node) {
    if (Array.isArray(node)) {node.forEach(visit); return;}
    if (!node || typeof node !== 'object') return;
    nodes.push(node); visit(node.props.children);
  }
  visit(tree);
  const search = nodes.find(node => node.props.accessibilityLabel === 'Search products' && node.props.accessibilityRole === 'button');
  assert.ok(search);
  search.props.onPress({nativeEvent: {pageX: 30, pageY: 240}});
  assert.equal(query, '');
  // The 48 Home products are rendered column-first. Alternate colors down EACH
  // column with opposite starting colors so neither column is one solid shade.
  const start = nodes.length;
  visit(mod.exports.DiscoveryPreviewFeed({
    channel: 'forYou', favorites: [], cartCount: 0,
    onProduct: () => {}, onDiscover: () => {}, onCategory: () => {},
    onStory: () => {}, onSearch: () => {}, onCart: () => {},
  }));
  const tiles = nodes.slice(start).filter(node => node.type === 'Tile');
  const homeProducts = catalog.selectPreviewProducts({category: 'All', sort: 'recommended'});
  assert.equal(tiles.length, 48);
  assert.equal(tiles.length, homeProducts.length);
  const expectedColumns = [[], []];
  const heights = [0, 0];
  for (const product of homeProducts) {
    const column = heights[0] <= heights[1] ? 0 : 1;
    expectedColumns[column].push(product);
    heights[column] += 1 / product.imageRatio + 0.76;
  }
  let tileIndex = 0;
  for (let column = 0; column < 2; column++) {
    for (const [row, product] of expectedColumns[column].entries()) {
      const tile = tiles[tileIndex++];
      assert.equal(tile.props.product.id, product.id);
      assert.equal(tile.props.cardBackgroundColor, (row + column) % 2 === 0 ? '#FBEAF0' : '#FCEFD9');
      assert.equal(tile.props.onDiscover, undefined, 'Home product images omit the separate expand action');
      assert.equal(typeof tile.props.onPress, 'function', 'The full tile still opens seller offers');
    }
  }
});

test('Home card photo and text insets reveal original colors without affecting plain catalog tiles', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewPrimitives.tsx'), 'utf8');
  assert.match(source, /backedTileImage: \{position: 'absolute', top: 10, bottom: 10, left: 10, right: 10, borderRadius: 7\}/);
  assert.match(source, /backedTileBody: \{paddingTop: 6, paddingHorizontal: 10, paddingBottom: 8, gap: 4\}/);
  assert.match(source, /compactTitle: \{fontSize: 12, lineHeight: 16/);
  assert.match(source, /compactPromoRow: \{flexDirection: 'row'/);
  assert.match(source, /compactPromoText: \{fontSize: 9, lineHeight: 12/);
  assert.match(source, /compactPrice: \{fontSize: 13, lineHeight: 17/);
  assert.match(source, /compactSold: \{fontSize: 9, lineHeight: 12/);
  assert.doesNotMatch(source, /styles\.compactMetaRow|styles\.compactMeta\b/);
  assert.match(source, /onDiscover \? <Pressable onPress=\{onDiscover\}/);
  const feedSource = fs.readFileSync(path.join(directory, 'DiscoveryPreviewFeed.tsx'), 'utf8');
  assert.doesNotMatch(feedSource, /Take a closer look/);
  assert.match(source, /cardBackgroundColor && styles\.insetMediaBadge/);
  assert.match(source, /cardBackgroundColor && styles\.insetSavedIndicator/);
  assert.match(source, /cardBackgroundColor \? \(Platform\.OS==='web'\?styles\.backedTileImage:styles\.nativeBackedTileImage\) : \{width:'100%' as const,aspectRatio:product\.imageRatio\}/);
});

test('Home tile opens seller offers without a separate expand icon; the opt-in action remains usable', () => {
  const h = (type, props, ...children) => ({type, props: {...props, children}});
  const react = {createElement: h, default: {createElement: h}, useState: value => [value, () => {}]};
  const module = {exports: {}};
  const js = ts.transpileModule(fs.readFileSync(path.join(directory, 'PreviewPrimitives.tsx'), 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React},
  }).outputText;
  const deps = {
    '../../../../shared/appearance/commerceStyles': {useCommerceTheme:(styles,colors)=>({styles,colors,dark:false})},
    '../../../../lib/generalShoppingCopy': {generalShoppingText:(source)=>source},
    '../../../../lib/wantissLanguage': {useWantissLanguage:()=>({locale:'en'})},
    react,
    'react-native': {Platform:{OS:'web'},Image: 'Image', Pressable: 'Pressable', Text: 'Text', View: 'View', StyleSheet: {create: o => o, absoluteFill: {}}},
    'expo-image': {Image: 'CachedImage'},
    '@expo/vector-icons': {MaterialCommunityIcons: 'Icon'},
    'react-native-safe-area-context': {useSafeAreaInsets: () => ({top: 0})},
    './previewTypes': types,
    '../homeConstants': {BLACK87: '#222', GOLD: '#d6a44d', LAVENDER: '#999', MAGENTA: '#b9008c', PINK_BG: '#faeaf0'},
  };
  new Function('require', 'module', 'exports', js)(name => {
    if (name.endsWith('.png')) return 'fallback';
    assert.ok(name in deps, 'Known tile dependency: ' + name);
    return deps[name];
  }, module, module.exports);
  // Remote catalogue covers use Expo's memory cache; bundled preview assets stay native.
  const remoteImage=module.exports.PreviewImage({source:{uri:'https://example.test/cover.jpg'},priority:'high'});
  assert.equal(remoteImage.props.children[0].type,'CachedImage');
  assert.equal(remoteImage.props.children[0].props.cachePolicy,'memory');
  assert.equal(remoteImage.props.children[0].props.priority,'high');
  const bundledImage=module.exports.PreviewImage({source:1});
  assert.equal(bundledImage.props.children[0].type,'Image');
  const item = products[0];
  const events = [];
  const tree = module.exports.PreviewProductTile({
    product: item, cardBackgroundColor: '#FBEAF0',
    onPress: () => events.push('product'),
  });
  const nodes = [];
  function visit(n) {
    if (Array.isArray(n)) return n.forEach(visit);
    if (!n || typeof n !== 'object') return;
    nodes.push(n);
    visit(n.props.children);
  }
  visit(tree);
  const fullCard = nodes.find(n => n.props.testID === `preview-product-${item.id}`);
  const showcase = nodes.find(n => n.props.accessibilityLabel === `Compare sellers for ${item.title}`);
  assert.ok(fullCard);
  assert.equal(showcase, undefined);
  assert.equal(nodes.some(node=>node.props.name==='arrow-expand'),false);
  fullCard.props.onPress();
  assert.deepEqual(events, ['product']);
  const textValues = nodes.filter(n => n.type === 'Text').flatMap(n => n.props.children).filter(v => typeof v === 'string');
  assert.ok(!textValues.includes(item.sourceLabel), 'Source/category label removed from compact Home cards');
  assert.ok(!textValues.includes(item.sellerName), 'Seller stays on the product detail surface');
  assert.ok(!textValues.includes(item.tags[0]), 'Tagline stays on detail instead of consuming another Home row');
  assert.ok(textValues.includes(types.getPreviewHomeOffer(item).label), 'Home card has its own offer or voucher line');
  assert.ok(textValues.some(value => value.includes('sold')), 'Sales context remains on the price row');
});

test('all 48 Home promo labels omit fixture wording and never change the sample catalog price', () => {
  const before = products.map(product => product.price);
  const offers = products.map(product => types.getPreviewHomeOffer(product));
  assert.equal(offers.length, 48);
  assert.ok(offers.every(offer => offer.kind === 'deal' || offer.kind === 'voucher'));
  assert.ok(offers.every(offer => !/demo|design preview/i.test(offer.label)));
  assert.ok(offers.some(offer => offer.kind === 'deal'));
  assert.ok(offers.some(offer => offer.kind === 'voucher'));
  for (const [index, product] of products.entries()) {
    const offer = offers[index];
    if (product.originalPrice !== undefined && product.originalPrice > product.price) {
      assert.equal(offer.kind, 'deal');
      assert.ok(offer.label.includes(types.formatPreviewPrice(product.originalPrice - product.price)));
    } else {
      assert.equal(offer.kind, 'voucher');
    }
    assert.equal(product.price, before[index]);
  }
  const typesSource = fs.readFileSync(path.join(directory, 'previewTypes.ts'), 'utf8');
  const catalogSource = fs.readFileSync(path.join(directory, 'previewCatalog.ts'), 'utf8');
  assert.match(typesSource, /Voucher .*estimate/);
  assert.doesNotMatch(catalogSource, /getPreviewHomeOffer/);
});

test('at least 40 unique local product identities have bundled media, valid options and complete detail content', () => {
  assert.ok(products.length >= 40);
  assert.equal(new Set(products.map(item => item.id)).size, products.length);
  assert.equal(new Set(products.map(item => item.title)).size, products.length);
  assert.ok(catalog.PREVIEW_CATEGORIES.length >= 6);
  for (const product of products) {
    assert.match(product.id, /^preview-/);
    assert.ok(product.images.length >= 2);
    assert.ok(product.price > 0 && Number.isFinite(product.price));
    assert.ok(product.description.length > 30 && product.specs.length >= 3);
    assert.ok(product.options.length > 0 && product.options.every(option => option.values.length >= 1));
    assert.ok(product.sellerId && product.sellerName);
    assert.equal(catalog.getPreviewProduct(product.id), product);
  }
  assert.equal(catalog.getPreviewProduct('real-commerce-id'), undefined);
  assert.ok(products.some(product => product.options.some(option => option.values.length > 1)));
});

test('catalog filters combine category, seller, query and saved state without altering the base catalog', () => {
  const original = [...products];
  for (const category of catalog.PREVIEW_CATEGORIES) {
    const rows = catalog.selectPreviewProducts({ category });
    assert.ok(rows.length > 0);
    assert.ok(rows.every(item => item.category === category));
  }
  const item = products[0];
  assert.ok(catalog.selectPreviewProducts({ query: item.title.toUpperCase() }).some(row => row.id === item.id));
  assert.ok(catalog.selectPreviewProducts({ sellerId: item.sellerId }).every(row => row.sellerId === item.sellerId));
  assert.deepEqual(catalog.selectPreviewProducts({ favorites: [] }), []);
  assert.deepEqual(catalog.selectPreviewProducts({ favorites: [item.id] }).map(row => row.id), [item.id]);
  assert.deepEqual(catalog.selectPreviewProducts({ query: 'zzzz-no-matching-product' }), []);
  assert.deepEqual(products, original);
});

test('all 48 original products have three seller-owned offers for the same deliberate sample identity', () => {
  assert.equal(products.length, 48);
  assert.equal(catalog.PREVIEW_ALTERNATIVE_OFFERS.length, 96);
  assert.equal(catalog.selectPreviewProducts({}).length, 48, 'Public Home and searches show original sample listings only');
  const allOfferIds = new Set();
  for (const item of products) {
    const offers = catalog.getPreviewSellerOffers(item.id);
    assert.equal(offers.length, 3, item.id);
    assert.equal(offers[0], item);
    assert.equal(new Set(offers.map(offer => offer.id)).size, 3, 'Three distinct listing IDs');
    assert.equal(new Set(offers.map(offer => offer.sellerId)).size, 3, 'Three distinct seller IDs');
    assert.equal(new Set(offers.map(offer => offer.price)).size, 3, 'Seller-specific offer prices');
    for (const offer of offers) {
      assert.equal(offer.title, item.title);
      assert.equal(offer.images[0], item.images[0]);
      assert.deepEqual(offer.options, item.options);
      assert.equal(offer.currency, 'PHP');
      assert.equal(catalog.getPreviewBaseProductId(offer.id), item.id);
      assert.equal(catalog.getPreviewProduct(offer.id), offer);
      assert.equal(catalog.getPreviewSellerOffers(offer.id)[0], item);
      assert.ok(!allOfferIds.has(offer.id), 'No offer ID reused across different items');
      allOfferIds.add(offer.id);
    }
    assert.equal(catalog.selectPreviewProducts({query: item.title}).some(row => row.id.endsWith('-seller-2')), false,
      'General search does not invent duplicate seller listings');
  }
  assert.equal(allOfferIds.size, 144);
  assert.equal(catalog.getPreviewSellerOffers('unknown-item').length, 0);
  assert.equal(catalog.getPreviewProduct('unknown-item'), undefined);

  const otherSeller = catalog.getPreviewSellerOffers(products[0].id)[1];
  const sellerStore = catalog.selectPreviewProducts({sellerId: otherSeller.sellerId});
  assert.equal(sellerStore.length, 6, 'Each alternative demo merchant operates a six-item shop');
  assert.ok(sellerStore.every(row => row.sellerId === otherSeller.sellerId));
  assert.deepEqual(catalog.selectPreviewProducts({favorites: [otherSeller.id]}).map(row => row.id), [otherSeller.id],
    'An alternative merchant item can appear in Favs without appearing in the Home default feed');
});

test('Home taps open scoped seller offers while the bottom tab keeps the global Showcase', () => {
  const source = file => fs.readFileSync(path.join(root, file), 'utf8');
  const home = source('src/screens/Main/mainHomeScreen.tsx');
  const feed = source('src/screens/Main/home/discovery/DiscoveryPreviewFeed.tsx');
  const media = source('src/screens/Main/home/discovery/PreviewMediaScreens.tsx');
  const journey = source('src/screens/Main/home/discovery/HomePreviewJourney.tsx');
  const pdp = source('src/screens/Main/home/discovery/PreviewProductScreen.tsx');
  assert.match(home, /onDiscover=\{preview\.discover\}/);
  assert.doesNotMatch(home, /onDiscover=\{preview\.compareOffers\}/);
  assert.match(source('src/screens/Main/home/discovery/useHomeDesignPreview.ts'), /mode: productId \? 'offers' : 'showcase'/);
  assert.match(home, /onShowcasePress=\{preview\.enabled\?\(\)=>preview\.discover\(\)/);
  assert.match(feed, /onPress=\{\(\) => onDiscover\(product\.id\)\}/);
  assert.doesNotMatch(feed, /onDiscover=\{\(\) => onDiscover\(product\.id\)\}/);
  assert.match(journey, /mode=\{route\.mode \?\? 'showcase'\}/);
  assert.match(journey, /<PreviewStorefrontScreen[\s\S]*?onProduct=\{model\.openProduct\}/);
  assert.match(journey, /<PreviewCatalogScreen[\s\S]*?onProduct=\{model\.compareOffers\}/);
  assert.match(media, /if\(!catalogue\)return getPreviewImmersiveEntries\(initialProductId,\s*mode,\s*batches\)/);
  assert.match(media, /snapToInterval=\{panorama\.entryHeight\}/);
  assert.match(media, /onEndReached=\{extendFeed\}/);
  assert.doesNotMatch(media, /style=\{s\.offerRail\}|style=\{s\.hintRow\}/);
  assert.match(source('src/screens/Main/home/discovery/PreviewMerchantControls.tsx'), /Visit \$\{product\.sellerName\} shop/);
  assert.doesNotMatch(pdp, /testID="preview-compare-sellers"|Other sellers · compare offers|Different merchants · from/);
  assert.match(pdp, /accessibilityLabel="View delivery and shipping details"/);
  assert.doesNotMatch(media, /Similar product|Similar products/);
});

test('immersive discovery continues after seller offers with similar and broader samples', () => {
  const feed = load('previewImmersiveFeed');
  const product = products[0];
  const first = feed.getPreviewImmersiveEntries(product.id, 'offers', 1);
  assert.equal(first.length, 15, 'Three seller offers followed by the first 12 recommendations');
  const offers = catalog.getPreviewSellerOffers(product.id);
  assert.deepEqual(first.slice(0, 3).map(entry => entry.product.id), offers.map(offer => offer.id));
  assert.ok(first.slice(0, 3).every(entry => entry.kind === 'seller'));
  assert.deepEqual(first.slice(0, 3).map(entry => entry.sellerPosition), [1, 2, 3]);
  assert.ok(first.slice(3, 8).every(entry => entry.kind === 'similar'));
  assert.ok(first.slice(8).some(entry => entry.kind === 'explore'));
  assert.ok(first.slice(3).every(entry => entry.product.id !== product.id));
  const appended = feed.getPreviewImmersiveEntries(product.id, 'offers', 3);
  assert.equal(appended.length, 39, 'An additional 12 virtualized recommendations per batch');
  assert.deepEqual(first.map(entry => entry.key), appended.slice(0, 15).map(entry => entry.key),
    'Existing keys and scroll anchors remain stable as more suggestions append');
  assert.equal(new Set(appended.map(entry => entry.key)).size, appended.length);
  const fromSeller = feed.getPreviewImmersiveEntries(offers[1].id, 'offers', 1);
  assert.deepEqual(fromSeller.slice(0, 3).map(entry => entry.product.id), offers.map(offer => offer.id));
  const global = feed.getPreviewImmersiveEntries(product.id, 'showcase', 2);
  assert.equal(global.length, 72, 'Global Showcase retains the first 48 entries and extends independently');
  assert.deepEqual(global.slice(0, 48).map(entry => entry.product.id), products.map(product => product.id));
  assert.equal(global[48].kind, 'explore');
  assert.ok(!global.some(entry => entry.kind === 'seller'));
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  assert.match(media, /onEndReached=\{extendFeed\}/);
  assert.match(media, /onEndReachedThreshold=\{2\}/);
  assert.match(media, /getItemLayout=\{\(_, itemIndex\) =>/);
  assert.match(media, /keyExtractor=\{entry => entry.key\}/);
});

test('only the three dots float and the menu follows Taobao share-sheet states', () => {
  const controls = fs.readFileSync(path.join(directory, 'PreviewMerchantControls.tsx'), 'utf8');
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  const popup = fs.readFileSync(path.join(root, 'src/shared/quickMenu/FloatingQuickMenuButton.tsx'), 'utf8');
  assert.match(media, /<FloatingQuickMenuButton testID="preview-discovery-more"/);
  assert.match(media, /top=\{insets\.top \+ 6\} right=\{9\}/);
  assert.match(popup, /QUICK_MENU_DOT_SIZES=\[5,7,10\]/);
  assert.doesNotMatch(controls, /FloatingQuickMenuButton/, 'Merchant header does not float');
  assert.match(controls, /testID="preview-merchant-header"/);
  assert.match(controls, /testID="preview-merchant-follow"/);
  assert.match(controls, /testID="preview-discovery-cart"/);
  assert.match(controls, /testID=\{\`preview-share-shortcut-/);
  assert.match(controls, /Share to/);
  assert.match(controls, /testID="preview-share-back"/);
  assert.match(controls, /case 'expanded'|section === 'expanded'/);
  assert.match(controls, /Share with friends/);
  assert.match(controls, /Add friends/);
  assert.match(controls, /Share page/);
  assert.match(controls, /Copy link/);
  assert.match(controls, /Save poster/);
  assert.match(controls, /testID="preview-share-cancel"/);
  assert.match(controls, /justifyContent: 'flex-end'/);
  assert.doesNotMatch(controls, /wechat|weixin/i);
  assert.match(media, /usePreviewOverlayBack\(closeTopOverlay\)/);
  assert.match(media, /followedSellerIds\.includes\(activeProduct\.sellerId\)/);
  assert.match(media, /onToggleFollow\(activeProduct\.sellerId\)/);
});
test('panorama cards preserve next-item peek, small corner rounding, and no extra related row or seller counts', () => {
  const feed = load('previewImmersiveFeed');
  for (const viewport of [600, 760, 844, 1108]) {
    const geometry = feed.getPreviewPanoramaLayout(viewport);
    assert.ok(geometry.entryHeight < viewport, 'The following item should peek into view');
    assert.ok(geometry.peekHeight >= 30);
    assert.ok(geometry.mediaHeight > geometry.detailHeight * 2);
    assert.equal(geometry.mediaHeight + geometry.detailHeight + 8, geometry.entryHeight);
  }
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  const details = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(media, /testID="preview-immersive-card"/);
  assert.match(media, /borderRadius: 8, overflow: 'hidden'/);
  assert.match(media, /mediaWidth = Math\.max\(1, width\)/);
  assert.match(media, /return <View style=\{\{width, height, paddingBottom: 8\}\}/);
  assert.match(media, /style=\{\[s\.screen, \{backgroundColor: '#181818'\}\]\}/);
  assert.doesNotMatch(media, /paddingHorizontal: 5, paddingBottom: 8|mediaWidth = Math\.max\(1, width - 10\)/);
  assert.match(media, /style=\{\{width: mediaWidth, height: mediaHeight\}\}/);
  assert.match(media, /<PreviewImage source=\{source\} contentFit="cover" style=\{\{width: mediaWidth, height: mediaHeight\}\}/);
  assert.match(media, /snapToInterval=\{panorama\.entryHeight\}/);
  assert.match(media, /Math\.round\(event\.nativeEvent\.contentOffset\.y \/ panorama\.entryHeight\)/);
  assert.match(media, /panoramaProgressSegment/);
  assert.doesNotMatch(media, /Explore related products|relatedSearch|s\.hintRow|offerRail|preview-merchant-tab-/);
  assert.doesNotMatch(media, /Seller \$\{offerPosition\}\/\$\{offerCount\}|sellerPosition=\{item\.sellerPosition\}/);
  assert.doesNotMatch(details, /\{sellerOffers\.length\} demo sellers/);
});

test('panorama gallery auto-advances only when visible, respects accessibility, and pauses after user swipes', () => {
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  assert.match(media, /galleryRef = useRef<ScrollView>\(null\)/);
  assert.match(media, /const interval = setInterval\(\(\) =>/);
  assert.match(media, /\}, 3600\)/);
  assert.match(media, /currentMediaRef\.current \+ 1\) % photos\.length/);
  assert.match(media, /galleryRef\.current\?\.scrollTo\(\{x: next \* mediaWidth, animated: true\}\)/);
  assert.match(media, /Date\.now\(\) \+ 8000/);
  assert.match(media, /onScrollBeginDrag=/);
  assert.match(media, /if \(!active \|\| !appActive \|\| reducedMotion \|\| photos\.length < 2\) return;/);
  assert.match(media, /clearInterval\(interval\)/);
  assert.match(media, /AccessibilityInfo\.isReduceMotionEnabled/);
  assert.match(media, /AppState\.addEventListener\('change'/);
  assert.match(media, /screenActive && item\.key === active\.key && !menuSection/);
  assert.match(journey, /screenActive=\{active\}/);
});

test('immersive Message and Instagram-style bookmark save remain bound to the active listing', () => {
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  assert.match(media, /<ThinMenuIcon name="message-circle"/);
  assert.match(media, /<PreviewBookmarkIcon saved=\{saved\}/);
  const bookmark = fs.readFileSync(path.join(directory, 'PreviewBookmarkIcon.tsx'), 'utf8');
  assert.match(bookmark, /strokeWidth=\{1\.35\}/);
  assert.match(bookmark, /fill=\{saved \? color : 'none'\}/);
  assert.match(media, /onPress=\{\(\) => onMessage\(product\.id\)\}/);
  assert.match(media, /onPress=\{\(\) => onToggleFavorite\(product\.id\)\}/);
  assert.match(media, /onPress=\{\(\) => onQuickAdd\(product\.id\)\}/);
  assert.match(media, /onPress=\{\(\) => onQuickBuy\(product\.id\)\}/);
});


test('tapping the immersive image opens the selected seller product detail without changing merchant', () => {
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  assert.match(media, /testID=\{`preview-discovery-photo-\$\{product\.id\}-\$\{photoIndex\}`\}/);
  assert.match(media, /onPress=\{\(\) => onProduct\(product\.id\)\}/);
  assert.match(media, /horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled/);
  const host = controllerHarness();
  let model = host.render();
  const secondOffer = catalog.getPreviewSellerOffers(products[0].id)[1];
  model.compareOffers(products[0].id); model = host.render();
  model.openProduct(secondOffer.id); model = host.render();
  assert.equal(model.routes.at(-1).productId, secondOffer.id);
  model.pop(); model = host.render();
  assert.equal(model.routes.at(-1).type, 'discovery');
});

test('screenshot suggestions are local, opt-in to the active product and separate from the sharing menu', () => {
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewScreenshotSearchSheet.tsx'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  assert.equal(pkg.dependencies['expo-screen-capture'], '~58.0.6');
  assert.equal(lock.packages['node_modules/expo-screen-capture'].version, '58.0.6');
  assert.match(media, /ScreenCapture\.addScreenshotListener/);
  assert.match(media, /setScreenshotProduct\(activeProductRef\.current\)/);
  assert.match(media, /if \(catalogue \|\| !screenActive \|\| !appActive \|\| menuSection \|\| screenshotProduct \|\| Platform\.OS === 'web'\) return/);
  assert.match(media, /Number\(Platform\.Version\) < 34/);
  assert.match(media, /subscription\?\.remove\(\)/);
  assert.match(media, /<PreviewScreenshotSearchSheet product=\{screenshotProduct\}/);
  assert.match(sheet, /testID=\{gallery \? "preview-gallery-similar-sheet" : "preview-screenshot-search-sheet"\}/);
  assert.match(sheet, /testID=\{gallery \? "preview-gallery-similar-results" : "preview-screenshot-results"\}/);
  assert.match(sheet, /getPreviewSellerOffers\(product\.id\)/);
  assert.match(sheet, /PREVIEW_PRODUCTS\.filter/);
  assert.doesNotMatch(sheet, /not screenshot image recognition/);
  assert.doesNotMatch(sheet, /\bfetch\s*\(|supabase\.|ImagePicker|mediaLibrary/i);
});

test('Follow only changes local merchant state and resets across account/market scopes', () => {
  const host = controllerHarness();
  let model = host.render();
  const first = products[0].sellerId;
  const second = products[1].sellerId;
  model.toggleFollow(first); model = host.render();
  assert.deepEqual(model.followedSellerIds, [first]);
  model.toggleFollow(second); model = host.render();
  assert.deepEqual(model.followedSellerIds, [first, second]);
  model.compareOffers(products[0].id); model = host.render();
  model.pop(); model = host.render();
  assert.deepEqual(model.followedSellerIds, [first, second]);
  model.toggleFollow(first); model = host.render();
  assert.deepEqual(model.followedSellerIds, [second]);
  model = host.render('account-b:PH');
  assert.deepEqual(model.followedSellerIds, []);
});

test('sorts and live/new/local channels produce the correct sample subsets', () => {
  const low = catalog.selectPreviewProducts({ sort: 'priceLow' });
  const high = catalog.selectPreviewProducts({ sort: 'priceHigh' });
  assert.ok(low.every((row, index) => index === 0 || low[index - 1].price <= row.price));
  assert.ok(high.every((row, index) => index === 0 || high[index - 1].price >= row.price));
  for (const [flag, field] of [['liveOnly', 'live'], ['newOnly', 'isNew'], ['localOnly', 'isLocal']]) {
    const rows = catalog.selectPreviewProducts({ [flag]: true });
    assert.ok(rows.length > 0);
    assert.ok(rows.every(row => row[field]));
  }
});

test('cart merges identical configurations, separates variants and never mutates its input', () => {
  const product = products[0];
  const selection = types.initialPreviewSelection(product);
  const empty = [];
  const once = state.addPreviewCartLine(empty, product, selection);
  const twice = state.addPreviewCartLine(once, product, { ...selection, quantity: 2 });
  assert.equal(empty.length, 0);
  assert.equal(once[0].quantity, 1);
  assert.equal(twice.length, 1);
  assert.equal(twice[0].quantity, 3);
  const option = product.options[0];
  const other = state.addPreviewCartLine(twice, product, { ...selection, options: { ...selection.options, [option.id]: option.values[1] } });
  assert.equal(other.length, 2);
  assert.notEqual(other[0].key, other[1].key);
  assert.equal(state.previewCartKey(product.id, { a: 'one', b: 'two' }), state.previewCartKey(product.id, { b: 'two', a: 'one' }));
});

test('product section navigation stays hidden at the top and becomes an overlay only after scroll', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(source, /const \[showStickyTabs, setShowStickyTabs\] = useState\(false\)/);
  assert.match(source, /const visible = offset >= Math\.max\(180, heroHeight - 65\)/);
  assert.match(source, /if \(visible !== stickyTabsRef\.current\)/);
  assert.match(source, /setShowStickyTabs\(visible\)/);
  assert.match(source, /\{showStickyTabs \? <View testID="preview-product-sticky-tabs"/);
  assert.match(source, /scrollViewport: \{ flex: 1, position: 'relative' \}/);
  assert.match(source, /stickySectionTabs: \{ position: 'absolute', left: 0, right: 0, zIndex: 6/);
  assert.match(source, /styles\.stickySectionTabs, \{top: stickyTop\}/);
  assert.match(source, /const stickyTop = insets\.top \+ 54/);
  assert.match(source, /styles\.sectionTabs, styles\.stickySectionTabs/);
  assert.equal(source.split('accessibilityRole="tablist"').length - 1, 1,
    'No second or always-visible tab row');
  assert.ok(source.indexOf('<ScrollView ref={scrollRef}') < source.indexOf('testID="preview-product-sticky-tabs"'),
    'Navigation overlays the content rather than changing the scroll viewport');
  assert.match(source, /offset - \(id === 'product' \? 0 : stickyOcclusion\)/,
    'Jump-to-section accounts for the navigation overlay');
});

test('merchant info follows reviews, shows grounded demo data and keeps shop and follow actions', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const review = source.indexOf("recordSection('reviews'");
  const shop = source.indexOf('testID="preview-product-shop-info"');
  const details = source.indexOf("recordSection('details'");
  assert.ok(review >= 0 && shop > review && details > shop,
    'Shop profile is visible directly after the reviews and before long detail media');
  for (const id of ['preview-shop-profile', 'preview-product-follow-shop', 'preview-shop-summary',
    'preview-shop-item-quality', 'preview-shop-delivery', 'preview-shop-service', 'preview-shop-visit', 'preview-shop-all-listings']) {
    assert.ok(source.includes('testID="' + id + '"'), 'Missing shop interaction ' + id);
  }
  assert.match(source, /selectPreviewProducts\(\{sellerId: product\.sellerId\}\)/);
  assert.match(source, /shopListings\.reduce\(\(total, item\) => total \+ item\.rating, 0\) \/ shopListings\.length/);
  assert.match(source, /shopItemRating\.toFixed\(1\)/);
  assert.doesNotMatch(source, /Sample storefront|Shop information preview/);
  assert.match(source, /Avg\. item rating/);
  assert.match(source, /onPress=\{onToggleFollow\}/);
  for(const id of ['preview-shop-item-quality','preview-shop-delivery','preview-shop-service']){
    const metric=source.split('testID="'+id+'"')[1].split('</Pressable>')[0];
    assert.match(metric,/onPress=\{\(\)=>actions\.onShopImpression\?\.\(product\.sellerId\)\}/);
  }
  assert.match(journey, /following=\{model\.followedSellerIds\.includes\(product\.sellerId\)\}/);
  assert.match(journey, /onToggleFollow=\{\(\) => model\.toggleFollow\(product\.sellerId\)\}/);
  const sellers = [products[0], catalog.getPreviewSellerOffers(products[0].id)[1]];
  for (const example of sellers) {
    const ownListings = catalog.selectPreviewProducts({sellerId: example.sellerId});
    assert.equal(ownListings.length, 6, 'Each preview shop has its own six sample listings');
    assert.ok(ownListings.every(item => item.sellerId === example.sellerId));
    const rating = ownListings.reduce((sum, item) => sum + item.rating, 0) / ownListings.length;
    assert.ok(rating >= 1 && rating <= 5);
  }
});

test('Taobao-style seller recommendations render a three-column navigable grid from the current shop', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const deep = fs.readFileSync(path.join(directory, 'PreviewProductDeepSections.tsx'), 'utf8');
  assert.match(pdp, /<PreviewShopRecommendations sellerName=\{product\.sellerName\} items=\{shopListings\}/);
  assert.match(pdp, /selectPreviewProducts\(\{sellerId: product\.sellerId\}\)/);
  assert.match(pdp, /onProduct=\{actions\.onProduct\} onShop=\{visitShopProducts\} onGroupBuy=\{actions\.onGroupProduct\}/);
  assert.match(deep, /testID="preview-product-shop-recommendations"/);
  assert.match(deep, /const itemWidth = Math\.max\(76, Math\.floor\(\(width - 48\) \/ 3\)\)/);
  assert.match(deep, /flexDirection: 'row', flexWrap: 'wrap', columnGap: 8/);
  assert.match(deep, /testID=\{'preview-shop-tab-' \+ item\.id\}/);
  assert.match(deep, /onPress=\{\(\) => setTab\(item\.id\)\}/);
  assert.match(deep, /if \(tab === 'popular'\)/);
  assert.match(deep, /if \(tab === 'rated'\)/);
  assert.match(deep, /testID=\{'preview-shop-recommendation-' \+ item\.id\}/);
  assert.match(deep, /onPress=\{\(\) => tab==='group'&&onGroupBuy\?onGroupBuy\(item\.id\):onProduct\(item\.id\)\}/);
  assert.doesNotMatch(deep, /Sample listings only|>Shop recommendations<\/Text>/);
  const sellerId = products[0].sellerId;
  assert.equal(catalog.selectPreviewProducts({sellerId}).length, 6);
  assert.ok(catalog.selectPreviewProducts({sellerId}).every(product => product.sellerId === sellerId));
});

test('scrolled product tabs include size and recommendations, but only size-relevant apparel gets a size assistant', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const deep = fs.readFileSync(path.join(directory, 'PreviewProductDeepSections.tsx'), 'utf8');
  assert.match(pdp, /\{ id: 'size', label: 'Size' \}/);
  assert.match(pdp, /\{ id: 'recommended', label: 'Picks' \}/);
  assert.match(pdp, /const garmentSizeOption = catalogue\?undefined:getPreviewGarmentSizeOption\(product\)/);
  assert.match(pdp, /SECTIONS\.filter\(tab => tab\.id !== 'size'\)/);
  assert.match(pdp, /\{sectionTabs\.map\(section => <Pressable/);
  assert.match(pdp, /recordSection\('size', event\)/);
  assert.match(pdp, /recordSection\('recommended', event\)/);
  assert.match(pdp, /<PreviewSizeAssistant product=\{product\} option=\{garmentSizeOption\}/);
  assert.match(deep, /product\.category !== 'Style'/);
  assert.match(deep, /option\.label\.toLowerCase\(\) === 'size'/);
  assert.match(deep, /SIZE_ORDER\.includes\(v\.toUpperCase\(\)\)/);
  const clothing = products.filter(product => product.category === 'Style' && /shirt|tee/i.test(product.title));
  assert.ok(clothing.length >= 1, 'At least one sample garment demonstrates the section');
});

test('size assistant interactions use mock inputs, existing SKU options and no fabricated try-on', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const deep = fs.readFileSync(path.join(directory, 'PreviewProductDeepSections.tsx'), 'utf8');
  for (const id of ['preview-product-size-assistant', 'preview-size-edit', 'preview-size-edit-form',
    'preview-size-height', 'preview-size-weight', 'preview-size-apply', 'preview-size-reference-grid',
    'preview-size-chart', 'preview-size-more', 'preview-size-photo', 'preview-size-photo-example']) {
    assert.ok(deep.includes('testID="' + id + '"'), 'Missing size action: ' + id);
  }
  assert.match(deep, /testID=\{'preview-size-fit-' \+ value\.toLowerCase\(\)\}/);
  assert.match(deep, /accessibilityRole="radio" accessibilityState=\{\{checked: fit === value\}\}/);
  assert.match(deep, /onPress=\{\(\) => onChooseSize\(suggested\)\}/);
  assert.match(deep, /onPress=\{\(\) => onChooseSize\(value\)\}/);
  assert.match(pdp, /options: \{\.\.\.selectionRef\.current\.options, \[garmentSizeOption\.id\]: value\}/);
  const sizeHandler = pdp.match(/onChooseSize=\{value => \{([\s\S]*?)\}\}\/\>/);
  assert.ok(sizeHandler, 'Size helper must still update size selection');
  assert.doesNotMatch(sizeHandler[1], /setRailChoice\(/, 'Size helper must not change image-rail selection');
  assert.match(deep, /Not a seller-provided fit recommendation or verified size chart/);
  assert.match(deep, /Virtual try-on unavailable/);
  assert.doesNotMatch(deep, /\bsupabase\b|\bfetch\(|ImagePicker|MediaLibrary|expo-camera/);
});

test('product detail variants are a scrollable vertical left rail, not a horizontal bottom strip', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(pdp, /testID="preview-product-vertical-variants"/);
  assert.match(pdp, /testID="preview-variant-vertical-scroll"/);
  assert.match(pdp, /style=\{\[styles\.verticalVariantRail, \{top: insets\.top \+ 66\}\]\}/);
  assert.match(pdp, /verticalVariantRail: \{ position: 'absolute', left: 8, bottom: 39/);
  assert.match(pdp, /width: 70, paddingVertical: 5/);
  assert.match(pdp, /variantImageSelected: \{ borderWidth: 2, borderColor: colors\.accent \}/);
  assert.match(pdp, /testID="preview-variant-gallery"/);
  assert.match(pdp, /testID=\{`preview-variant-\$\{primaryVariant\.id\}-\$\{index\}`\}/);
  assert.match(pdp, /primaryVariant\.values\.map\(\(value, index\) => <Pressable/);
  assert.match(pdp, /onPress=\{\(\) => chooseRailVariant\(value, index\)\}/);
  assert.match(pdp, /testID="preview-variant-all"/);
  assert.match(pdp, /onPress=\{\(\) => openOptions\('choose'\)\}/);
  assert.doesNotMatch(pdp, /styles\.galleryDots|styles\.galleryDotSelected/);
  assert.match(pdp, /style=\{\{ width, height: heroHeight \}\}/,
    'Hero gallery continues to occupy full screen width');
});

test('vertical variation selection updates the existing SKU and photo state without mixing sellers', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(pdp, /const primaryVariant = getPreviewVisualRailOption\(product\)/);
  assert.match(pdp, /options: \{ \.\.\.selectionRef\.current\.options, \[primaryVariant\.id\]: value \}/);
  assert.match(pdp, /mediaIndex: exampleIndex/);
  assert.match(pdp, /galleryRef\.current\?\.scrollTo\(\{ x: exampleIndex \* width, animated: !reducedMotion \}\)/);
  assert.match(pdp, /if \(option\.id === primaryVariant\?\.id\) setRailChoice\(value\)/);
  assert.match(pdp, /onPress=\{\(\) => \{ setRailChoice\(null\); goToImage\(0\); \}\}/);
  for (const item of products) {
    assert.ok(item.images.length > 0, item.id + ' has album photo');
  }
  const withVisualVariants = products.filter(item => types.getPreviewVisualRailOption(item));
  assert.ok(withVisualVariants.length > 0 && withVisualVariants.length < 45,
    'Size-only products must no longer receive an image-variation rail');
  const sizeOnly = products.filter(item =>
    item.options.some(option => option.label === 'Size' && option.values.length > 1) &&
    !types.getPreviewVisualRailOption(item));
  assert.ok(sizeOnly.length > 0, 'At least one size-only product hides the rail');
  const chosen = products[0];
  const selection = types.initialPreviewSelection(chosen);
  const primary = chosen.options[0];
  const next = {...selection, options: {...selection.options, [primary.id]: primary.values[1]}};
  const inCart = state.addPreviewCartLine([], chosen, next);
  assert.equal(inCart[0].productId, chosen.id);
  assert.equal(inCart[0].options[primary.id], primary.values[1]);
});

test('quantity, media and option normalization reject invalid local selection values', () => {
  const product = products[0];
  const selection = types.initialPreviewSelection(product);
  const valid = state.normalizePreviewSelection(product, { options: { injected: 'unrelated' }, quantity: Infinity, mediaIndex: 900 });
  assert.equal(valid.quantity, 1);
  assert.equal(valid.mediaIndex, product.images.length - 1);
  assert.deepEqual(valid.options, selection.options);
  const lines = state.addPreviewCartLine([], product, { ...selection, quantity: 98 });
  assert.equal(state.addPreviewCartLine(lines, product, { ...selection, quantity: 10 })[0].quantity, 99);
  assert.equal(state.changePreviewQuantity(lines, lines[0].key, -9)[0].quantity, 1);
  assert.equal(state.changePreviewQuantity(lines, lines[0].key, 101)[0].quantity, 99);
  assert.deepEqual(state.changePreviewQuantity(lines, lines[0].key, NaN), lines);
});

test('saved items and search history are local, deduplicated and bounded', () => {
  const saved = state.togglePreviewFavorite([], products[0].id);
  assert.deepEqual(state.togglePreviewFavorite(saved, products[0].id), []);
  assert.deepEqual(saved, [products[0].id]);
  let history = [];
  for (let index = 0; index < 12; index++) history = state.rememberPreviewQuery(history, `Query ${index}`);
  assert.equal(history.length, 8);
  assert.equal(history[0], 'Query 11');
  const updated = state.rememberPreviewQuery(history, '  QUERY 10  ');
  assert.equal(updated[0], 'QUERY 10');
  assert.equal(updated.filter(value => value.toLowerCase() === 'query 10').length, 1);
  assert.deepEqual(state.rememberPreviewQuery(updated, ' '), updated);
});

test('preview implementation has no network, persistent account storage, or commerce write dependencies', () => {
  for (const file of fs.readdirSync(directory).filter(file => /\.(ts|tsx)$/.test(file))) {
    const source = fs.readFileSync(path.join(directory, file), 'utf8');
    if (file==='useAccountDelivery.ts') {
      assert.match(source,/readSavedAddresses\(ownerId\)/);
      assert.doesNotMatch(source,/\.(?:insert|update|upsert|delete|rpc)\(|\.functions\.invoke\(/);
      continue;
    }
    assert.doesNotMatch(source, /\bsupabase\s*\.|\bfetch\s*\(|\bAsyncStorage\b|from\s+['"][^'"]*(?:goodiesApi|payment|supabase)[^'"]*['"]/, file);
  }
  const home = fs.readFileSync(path.join(root, 'src/screens/Main/mainHomeScreen.tsx'), 'utf8');
  assert.match(home, /preview\.enabled\?<DiscoveryPreviewFeed/);
  assert.match(home, /onCategoryPress=\{onCategoryPress\}/);
  assert.match(home, /onMePress=\{onMePress\} onMessagesPress=\{onMessagesPress\}/);
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  assert.match(media, /item\.sellerId === origin\.sellerId/);
  assert.doesNotMatch(media, /onSelectionChange|\.buy\(|\.add\(/);
});

function controllerHarness(initialScope = 'account-a:PH', getShopMessaging=()=>undefined, getAccountDelivery=()=>({delivery:null})) {
  const slots = [];
  let cursor = 0, pending = [], changed = false, scope = initialScope;
  const react = {
    useState: initial => {
      const key = cursor++;
      if (!(key in slots)) slots[key] = typeof initial === 'function' ? initial() : initial;
      return [slots[key], value => { slots[key] = typeof value === 'function' ? value(slots[key]) : value; changed = true; }];
    },
    useRef: initial => { const key = cursor++; if (!(key in slots)) slots[key] = { current: initial }; return slots[key]; },
    useCallback: fn => fn,
    useEffect: () => {}, // Reply timers are tested deterministically in previewSellerChatModel.
    useLayoutEffect: (effect, deps) => { const key = cursor++; if (!slots[key] || deps.some((value, index) => value !== slots[key][index])) { slots[key] = deps; pending.push(effect); } },
  };
  const mod = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(path.join(directory, 'useHomeDesignPreview.ts'), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require', 'module', 'exports', '__DEV__', code)(request => request === 'react' ? react : request === './PreviewShopMessagingContext' ? {usePreviewShopMessaging:getShopMessaging} : request === './useAccountDelivery' ? {useAccountDelivery:getAccountDelivery} : load(request.slice(2)), mod, mod.exports, true);
  return {render(nextScope = scope, addressOwner) {
    scope = nextScope;
    let model;
    for (let attempt = 0; attempt < 10; attempt++) {
      cursor = 0; changed = false; pending = [];
      model = mod.exports.useHomeDesignPreview(scope, true, addressOwner);
      pending.forEach(effect => effect());
      if (!changed) return model;
    }
    throw Error('Preview controller did not settle');
  }};
}

test('separate product routes keep their own variant and quantity, including explicit cart-line reopening', () => {
  const host = controllerHarness();
  let model = host.render();
  const product = products.find(item => item.options[0].values.length > 1);
  model.openProduct(product.id); model = host.render();
  const firstKey = model.routes[0].key;
  const first = {...types.initialPreviewSelection(product),quantity:2};
  model.select(product.id, first, firstKey); model.add(product.id, first); model = host.render();
  const second = {...first,quantity:1,options:{...first.options,[product.options[0].id]:product.options[0].values[1]}};
  model.openProduct(product.id, second); model = host.render();
  assert.deepEqual(model.selectionFor(product.id, firstKey), first);
  assert.deepEqual(model.selectionFor(product.id, model.routes.at(-1).key), second);
  model.openProduct(product.id, {...first,quantity:5}); model = host.render();
  assert.equal(model.selectionFor(product.id, model.routes.at(-1).key).quantity, 5);
  model.pop(); model = host.render();
  assert.deepEqual(model.selectionFor(product.id, model.routes.at(-1).key), second);
  assert.deepEqual(model.selectionFor(product.id, firstKey), first);
});

test('seller comparison preserves the selected merchant and never silently changes the cart price', () => {
  const host = controllerHarness();
  let model = host.render();
  const original = products[0];
  const other = catalog.getPreviewSellerOffers(original.id)[1];
  const third = catalog.getPreviewSellerOffers(original.id)[2];
  const makeSelection = item => types.initialPreviewSelection(item);

  model.compareOffers(original.id); model = host.render();
  assert.equal(model.routes.length, 1);
  assert.equal(model.routes[0].mode, 'offers');
  assert.equal(model.routes[0].productId, original.id);
  model.openProduct(other.id); model = host.render();
  assert.equal(model.routes[1].type, 'product');
  assert.equal(model.routes[1].productId, other.id);
  const selected = {...makeSelection(other), quantity: 3};
  model.select(other.id, selected, model.routes[1].key);
  model.add(other.id, selected); model = host.render();
  assert.equal(model.cart.length, 1);
  assert.equal(model.cart[0].productId, other.id);
  assert.equal(catalog.getPreviewProduct(model.cart[0].productId).price, other.price);
  assert.equal(model.selectionFor(other.id, model.routes[1].key).quantity, 3);
  model.pop(); model = host.render();
  assert.equal(model.routes[0].type, 'discovery');
  assert.equal(model.routes[0].mode, 'offers');
  model.openProduct(third.id); model = host.render();
  model.add(third.id, makeSelection(third)); model = host.render();
  assert.equal(model.cart.length, 2);
  assert.notEqual(model.cart[0].key, model.cart[1].key);
  assert.equal(model.cart[1].productId, third.id);
  model.openShop(third.sellerId); model = host.render();
  assert.equal(model.routes.at(-1).type, 'catalog');
  assert.equal(model.routes.at(-1).sellerId, third.sellerId);
  model.pop(); model.pop(); model.pop(); model = host.render();
  assert.equal(model.routes.length, 0, 'Returning from seller product/shop restores Home');
  assert.equal(model.cart.length, 2);
  assert.notEqual(other.price, third.price);

  model.discover(original.id); model = host.render();
  assert.equal(model.routes[0].mode, 'showcase', 'Global Showcase stays a different navigation mode');
});

test('back gives the active inner sheet priority and scope changes clear every preview draft', () => {
  const host = controllerHarness();
  let model = host.render();
  model.openProduct(products[0].id); model = host.render();
  let sheetOpen = true;
  model.registerBack(model.routes[0].key, () => { if (!sheetOpen) return false; sheetOpen=false; return true; });
  model.back(); model = host.render();
  assert.equal(model.routes.length, 1);
  model.back(); model = host.render(); assert.equal(model.routes.length, 0);
  model.add(products[0].id, types.initialPreviewSelection(products[0]));
  model.toggleFavorite(products[0].id);
  model.setFeedFilters({forYou:{category:products[0].category,sort:'priceHigh'}});
  model.searchResults('chair'); model = host.render();
  assert.equal(model.cart.length, 1); assert.equal(model.history.length, 1);
  const next = host.render('account-a:HT');
  assert.deepEqual(next.cart, []); assert.deepEqual(next.favorites, []); assert.deepEqual(next.routes, []);
  assert.deepEqual(next.history, []); assert.deepEqual(next.feedFilters, {}); assert.deepEqual(next.selections, {});
});

test('filter state belongs above the remounted Home channel body', () => {
  const host = controllerHarness();
  let model = host.render();
  const value = {forYou:{category:'Home & Living',sort:'priceLow'},live:{category:'All',sort:'recommended'}};
  model.setFeedFilters(value); model = host.render();
  model.openProduct(products[0].id); model = host.render(); model.pop(); model = host.render();
  assert.deepEqual(model.feedFilters, value);
  const home = fs.readFileSync(path.join(root, 'src/screens/Main/mainHomeScreen.tsx'), 'utf8');
  assert.match(home, /filters=\{preview\.feedFilters\} onFiltersChange=\{preview\.setFeedFilters\}/);
});

test('visual rail never selects sizes, including generic choice IDs', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(source, /const primaryVariant = getPreviewVisualRailOption\(product\)/);
  assert.match(source, /getPreviewGarmentSizeOption\(product\)/);
  assert.match(source, /onPress=\{\(\) => openOptions\('choose'\)\}/);
  const tee = products.find(item => item.title === 'The classic cotton tee');
  assert.ok(tee, 'Cotton tee fixture exists');
  assert.equal(types.getPreviewVisualRailOption(tee)?.label, 'Color', 'Tee displays colors, not XS/S/M');
  assert.equal(types.getPreviewVisualRailOption({options: [
    {id: 'choice', label: 'Size', values: ['XS', 'S', 'M']}
  ]}), undefined, 'Size-only item has no image variation rail');
  assert.equal(types.getPreviewVisualRailOption({options: [
    {id: 'choice', label: 'Size', values: ['XS', 'S']},
    {id: 'bundle', label: 'Combo', values: ['Solo', 'Duo']}
  ]})?.label, 'Combo', 'Combo stays visible even after a Size option');
  assert.equal(types.getPreviewVisualRailOption({options: [
    {id: 'size_uk', label: 'UK Size', values: ['6', '8']},
    {id: 'tone', label: 'Finish', values: ['Light', 'Dark']}
  ]})?.label, 'Finish', 'Size synonyms must not override other visual options');
});

test('compact product intro places the preview voucher below the price', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const intro = source.split('<View style={styles.productIntro}>')[1]?.split('<View style={styles.fineDivider} />')[0];
  assert.ok(intro, 'Product intro is present');
  const price = intro.indexOf('style={styles.priceRow}');
  const voucher = intro.indexOf('testID="preview-product-shop-voucher"');
  const title = intro.indexOf('accessibilityRole="header" numberOfLines={2}');
  assert.ok(price >= 0 && voucher > price && title > voucher,
    'Voucher follows the price, aligned with the title and description rather than beside the title');
  assert.match(intro, /accessibilityLabel="View shop voucher"/);
  assert.match(intro, /onPress=\{\(\) => setSheet\('coupon'\)\}/);
  assert.match(intro, /<Ionicons name="ticket-outline" size=\{13\}/);
  assert.match(intro, /'After voucher'/);
  assert.match(intro, /formatPreviewPrice\(offerQuote\.estimate \/ 100\)/);
  assert.match(intro, /formatPreviewPrice\(offerQuote\.applied \/ 100\)/);
  assert.doesNotMatch(intro, /gift-outline|preview-product-shop-offer|inlineOffer/);
  assert.match(source, /inlineVoucher: \{ alignSelf: 'flex-start', flexDirection: 'row'/);
  assert.doesNotMatch(intro, /styles\.subtitle/);
  assert.doesNotMatch(intro, /Sample price|sample rating|Sample product highlights|styles\.metaRow|styles\.tagRail/);
  assert.match(intro, /testID="preview-product-sold"/);
  assert.match(intro, /style=\{styles\.soldLabel\}>\{soldLabel\}/);
  assert.match(source, /isDisclosure\(sheet\) \? <PreviewProductDisclosureSheet/);
  const disclosure = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  assert.match(disclosure, /kind==='coupon'/);
  assert.match(disclosure, /Estimated price after benefits/);
  assert.match(disclosure, /<VoucherChoices groups=\{\[productVoucherGroup\(product,\[selection\]\)\]\} value=\{voucherChoice\} onChange=\{onVoucherChoice\}/);
  assert.doesNotMatch(disclosure, /Sample vouchers|purchase preview/);
  assert.doesNotMatch(source, /styles\.couponRow|A little extra from the shop/);
  assert.doesNotMatch(source, /tagRail:|samplePill:|metaRow:/);
});

test('product details use full-bleed hero with fixed safe-area controls, reuse share/menu actions', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const actions = fs.readFileSync(path.join(directory, 'previewTypes.ts'), 'utf8');
  assert.doesNotMatch(screen, /<PreviewHeader title="Product"|styles\.previewStrip/,
    'No separate title or preview bar may push the product hero below the status bar');
  assert.match(journey, /presentationStyle="fullScreen" statusBarTranslucent/);
  assert.match(screen, /const heroHeight = shoppingProductHeroHeight\(window\.height,width,dockHeight\)/);
  assert.match(screen, /Math\.max\(180, Math\.min\(Math\.round\(height \* 0\.535\), Math\.round\(width \* 1\.16\), Math\.round\(height - dockHeight - 230\)\)\)/);
  const gallery = screen.indexOf('<View style={[styles.gallery, { height: heroHeight');
  const buttons = screen.indexOf('testID="preview-product-image-header"');
  assert.ok(gallery >= 0 && buttons > gallery, 'Overlay controls do not reserve space before the hero');
  assert.match(screen, /testID="preview-back"[\s\S]*?onPress=\{pageBack\}/);
  assert.match(screen, /testID="preview-product-share"[\s\S]*?onPress=\{\(\) => (?:catalogue\?shareCatalogue\(\):)?setSheet\('share'\)\}/);
  assert.match(screen, /testID="preview-product-cart"[\s\S]*?onPress=\{actions\.onCart\}/);
  assert.match(screen, /testID="preview-product-more"[\s\S]*?onPress=\{\(\) => setMenuSection\('options'\)\}/);
  assert.match(screen, /QUICK_MENU_DOT_SIZES\.map\(size =>/);
  assert.match(screen, /kind="seller" following=\{following\} saved=\{saved\}/);
  assert.match(screen, /onMessage=\{\(\) => actions\.onMessage\(product\.id\)\}/);
  assert.match(screen, /onExitHome=\{actions\.onExitHome\}/);
  assert.match(journey, /onMessage: model\.openChat, onExitHome: model\.close/);
  assert.match(actions, /onMessage: \(productId: string\) => void/);
  assert.match(screen, /overlayOpen = galleryOpen \|\| sheet !== null \|\| selectedGroup !== null \|\| menuSection !== null/);
  assert.match(screen, /if \(menuSection\) \{ setMenuSection\(null\); return true; \}/);
  assert.match(screen, /styles\.heroHeader, \{paddingTop: insets\.top\}/);
  assert.match(screen, /showStickyTabs && styles\.heroHeaderScrolled/);
  assert.match(screen, /galleryBadge, \{top: insets\.top \+ 66\}/);
});

test('product header adopts the thin Wantiss stroke and scrolled functional search', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const actionTypes = fs.readFileSync(path.join(directory, 'previewTypes.ts'), 'utf8');
  const arts = fs.readFileSync(path.join(root, 'src/screens/ArtsLits/components.tsx'), 'utf8');
  assert.match(arts, /strokeWidth=\{1\.5\}/);
  assert.match(screen, /function ProductChromeIcon\(/);
  assert.match(screen, /<Svg width=\{22\} height=\{22\} viewBox="0 0 24 24" fill="none"/);
  assert.match(screen, /strokeWidth=\{1\.5\} strokeLinecap="round"/);
  for (const name of ['back', 'search', 'share', 'cart']) {
    assert.match(screen, new RegExp('<ProductChromeIcon name="' + name + '"'));
  }
  assert.doesNotMatch(screen, /<MaterialCommunityIcons name="(?:chevron-left|share-outline|cart-outline)"/);
  assert.match(screen, /showStickyTabs \? <Pressable testID="preview-product-header-search"/);
  assert.match(screen, /onPress=\{\(\) => actions\.onSearch\(product\.title\)\}/);
  assert.match(screen, /heroHeaderButtonPlain: \{backgroundColor: 'transparent', borderRadius: 0\}/);
  assert.match(screen, /heroHeaderSearch: \{flex: 1, minWidth: 0, height: 34, borderRadius: 10/);
  assert.match(screen, /QUICK_MENU_DOT_SIZES\.map\(size =>/);
  assert.match(screen, /width: size, height: size, borderRadius: size \/ 2/);
  assert.match(actionTypes, /onSearch: \(query: string\) => void/);
  assert.match(journey, /onBack: model\.pop, onSearch: model\.search, onProduct:/);
  assert.match(screen, /styles\.heroHeader, \{paddingTop: insets\.top\}, showStickyTabs && styles\.heroHeaderScrolled/);
  assert.match(screen, /styles\.stickySectionTabs, \{top: stickyTop\}/);
});

test('scrolled header search opens the existing search while back preserves the product route', () => {
  const host = controllerHarness();
  let model = host.render();
  model.openProduct(products[0].id); model = host.render();
  assert.equal(model.routes.at(-1)?.type, 'product');
  const previousKey = model.routes.at(-1)?.key;
  model.search(products[0].title); model = host.render();
  assert.equal(model.routes.at(-1)?.type, 'search');
  assert.equal(model.routes.at(-1)?.query, products[0].title);
  model.pop(); model = host.render();
  assert.equal(model.routes.at(-1)?.key, previousKey);
});

test('product quick-menu background matches the shared Wantiss rounded pill', () => {
  const product = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const shared = fs.readFileSync(path.join(root, 'src/shared/quickMenu/FloatingQuickMenuButton.tsx'), 'utf8');
  assert.match(shared, /width:compact\?33:49,height:compact\?33:42/);
  assert.match(shared, /borderRadius:22/);
  assert.match(product, /heroHeaderDots: \{width: 49, height: 42, borderRadius: 22, flexDirection: 'row', gap: 3\}/);
  assert.match(product, /styles\.heroHeaderButton, styles\.heroHeaderDots, showStickyTabs && styles\.heroHeaderButtonPlain/);
  assert.match(product, /QUICK_MENU_DOT_SIZES\.map\(size =>/);
  assert.match(product, /heroHeaderButtonPlain: \{backgroundColor: 'transparent', borderRadius: 0\}/);
});

test('product section tabs use a compact 34dp row and keep scroll targets aligned', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(screen, /const PRODUCT_SECTION_TAB_HEIGHT = 34/);
  assert.match(screen, /sectionTab: \{ flex: 1, minHeight: PRODUCT_SECTION_TAB_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 \}/);
  assert.match(screen, /tabText: \{ fontSize: 11\.5, lineHeight: 16, color: colors\.muted \}/);
  assert.match(screen, /const stickyOcclusion = stickyTop \+ PRODUCT_SECTION_TAB_HEIGHT \+ 8/);
  assert.match(screen, /onPress=\{\(\) => jumpToSection\(section\.id\)\} hitSlop=\{\{top: 5, bottom: 5\}\}/);
  assert.match(screen, /offset - \(id === 'product' \? 0 : stickyOcclusion\)/);
  assert.match(screen, /styles\.stickySectionTabs, \{top: stickyTop\}/);
  assert.match(screen, /\{ id: 'recommended', label: 'Picks' \}/);
});


test('price disclosure is integer-cent based with mutually exclusive preview offers', () => {
  const m = load('previewProductDisclosureModel');
  for (const product of products) for (const quantity of [1, 2, 3, 99]) for (const choice of ['none', 'voucher', 'multi']) {
    const q = m.disclosureQuote(product.price, product.originalPrice, quantity, choice);
    assert.ok(Number.isSafeInteger(q.estimate));
    assert.ok(q.estimate >= 0 && q.estimate <= q.subtotal);
    assert.equal(q.before - q.saving, q.estimate);
    assert.equal(q.applied, choice === 'voucher' ? q.voucher : choice === 'multi' ? q.multi : 0);
    if (quantity === 1 && choice === 'multi') assert.equal(q.applied, 0);
  }
  assert.equal(m.disclosureQuote(10, 10, 1, 'voucher').estimate, 0);
  assert.equal(m.disclosureQuote(100, 120, 2, 'multi').estimate, 19000);
});

test('delivery disclosure drafts select, edit, add, remove and recover from empty local addresses', () => {
  const m = load('previewProductDisclosureModel');
  const initial = m.DEMO_DELIVERY;
  assert.equal(m.chosenDemoAddress(initial).id, 'home');
  assert.equal(m.demoShipping(m.chosenDemoAddress(initial)).fee, 0);
  const changed = {...initial, selectedId: 'work'};
  assert.equal(m.demoShipping(m.chosenDemoAddress(changed)).fee, 65);
  assert.equal(initial.selectedId, 'home');
  const invalid = {id: 'new', name: ' ', region: '', line: '', contact: ''};
  assert.equal(m.saveDemoAddress(changed, invalid), changed);
  const added = m.saveDemoAddress(changed, {...invalid, name: 'Example', region: 'Sample city', line: 'Demo Street'});
  assert.equal(added.selectedId, 'new');
  assert.equal(added.addresses.length, initial.addresses.length + 1);
  const edited = m.saveDemoAddress(added, {...m.chosenDemoAddress(added), line: 'Another example'});
  assert.equal(edited.addresses.length, added.addresses.length);
  assert.equal(m.chosenDemoAddress(edited).line, 'Another example');
  const empty = edited.addresses.reduce((state, row) => m.removeDemoAddress(state, row.id), edited);
  assert.equal(empty.addresses.length, 0);
  assert.equal(empty.selectedId, null);
  assert.equal(m.chosenDemoAddress(empty), null);
});

test('new local disclosure sheet keeps original product geometry and inner Back/scroll boundaries', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  for (const id of ['preview-price-expand-benefits', 'preview-delivery-confirm', 'preview-delivery-manage', 'preview-delivery-add', 'preview-review-ask-buyers', 'preview-guarantees-confirm', 'preview-review-question-banner']) assert.ok(sheet.includes(id), id);
  assert.match(sheet, /useNativeDriver: true/);
  assert.match(sheet, /nestedScrollEnabled directionalLockEnabled/);
  assert.match(sheet, /registerBack\(back\)/);
  assert.match(sheet, /scrollOffsets\.current\[page\]/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
  assert.match(pdp, /PRODUCT_SECTION_TAB_HEIGHT = 34/);
  assert.match(pdp, /heroHeaderDots: \{width: 49, height: 42, borderRadius: 22/);
  assert.doesNotMatch(sheet, /supabase|AsyncStorage|\bfetch\s*\(/i);
});


test('disclosure overlay has explicit viewport geometry on RN 0.88 (no removed absoluteFillObject API)', () => {
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.doesNotMatch(sheet, /(?:\.\.\.|=\s*)StyleSheet\.absoluteFillObject/);
  for (const key of ['layer', 'scrim', 'keyboard']) {
    assert.match(sheet, new RegExp(key + ":\\{position:'absolute',top:0,right:0,bottom:0,left:0"));
  }
  assert.match(sheet, /<View testID=\{'preview-disclosure-' \+ kind\} style=\{s\.layer\}>/);
  assert.match(sheet, /style=\{\[s\.panel, \{height: panelHeight,/);
  assert.match(sheet, /onPress=\{close\} style=\{StyleSheet\.absoluteFill\}/);
  assert.match(sheet, /onPress=\{close\} style=\{s\.close\}/);
  assert.match(pdp, /onClose=\{\(\) => setSheet\(null\)\}/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
});

test('disclosure animation interruptions cannot permanently retain the product scroll lock', () => {
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  assert.match(sheet, /if \(mounted\.current && !closing\.current\) progress\.setValue\(1\)/);
  assert.match(sheet, /closeWatchdog\.current = setTimeout\(finish, 350\)/);
  assert.match(sheet, /if \(completed \|\| !mounted\.current\) return/);
  assert.match(sheet, /closeRef\.current\(\); after\?\.\(\)/);
  assert.match(sheet, /useNativeDriver: true\}\)\.start\(finish\)/);
  assert.match(sheet, /if \(reducedMotion\) \{finish\(\); return;\}/);
});


test('compact first viewport puts delivery and guarantees above any group offer', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const intro = pdp.indexOf('<View style={styles.productIntro}>');
  const divider = pdp.indexOf('<View style={styles.fineDivider} />', intro);
  const delivery = pdp.indexOf('testID="preview-product-delivery"', divider);
  const guarantees = pdp.indexOf('testID="preview-product-guarantees"', delivery);
  const group = pdp.indexOf('{groupOffer ? <PreviewWalletGroupSection', guarantees);
  const options = pdp.indexOf('accessibilityLabel="Choose options and quantity"', group);
  assert.ok(intro >= 0 && divider > intro && delivery > divider && guarantees > delivery && group > guarantees && options > group);
  assert.match(pdp, /fineDivider: PRODUCT_SECTION_DIVIDER/);
  assert.match(pdp, /deliveryRow: \{ paddingHorizontal: 16, paddingVertical: 7, minHeight: 49/);
  assert.match(pdp, /guaranteeRow: \{ minHeight: 40/);
  const formula = pdp.match(/export const shoppingProductHeroHeight=\([^)]*\)=>\s*([^;]+);/)[1];
  const hero = new Function('height', 'width', 'dockHeight', 'return ' + formula);
  for (const [width, height, dock] of [[320,568,120],[375,667,120],[390,844,86],[430,932,86]]) {
    const size = hero(height, width, dock);
    assert.ok(size >= 180 && size <= Math.round(width * 1.16));
    assert.ok(size <= Math.round(height * 0.535));
    assert.ok(size + dock + 230 <= height, 'first viewport budget at normal text sizes');
  }
});

test('intro price uses the shared voucher estimate and carries selected offers into purchase', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const model = load('previewProductDisclosureModel');
  assert.match(pdp, /productVoucherQuote\(product,\[selection\],voucherChoice\)/);
  assert.match(pdp, /const showMultiOffer = quote\.quantitySaving>0/);
  assert.match(pdp, /const offerQuote = quote\.applied>0 \? quote : productVoucherQuote/);
  assert.match(pdp, /formatPreviewPrice\(product\.price\)/);
  assert.match(pdp, /onPress=\{\(\) => setSheet\('coupon'\)\}/);
  assert.match(pdp, /soldLabel\.replace\(\/\\s\+sample picks\?\$\/i, ' sold'\)/);
  const example = model.disclosureQuote(690, undefined, 1, 'voucher');
  assert.equal(example.estimate, 64000);
  assert.equal(example.applied, 5000);
  assert.equal(model.disclosureQuote(690, undefined, 1, 'none').estimate, 69000);
  for (const product of products) {
    const q = model.disclosureQuote(product.price, product.originalPrice, 1, 'voucher');
    assert.equal(q.estimate, Math.max(0, Math.round(product.price * 100) - 5000));
  }
});


test('compact delivery preview uses a thin truck, sample dates and shared shipping quote', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const row = pdp.split('testID="preview-product-delivery"')[1].split('testID="preview-product-guarantees"')[0];
  assert.match(row, /<Svg width=\{17\} height=\{17\}/);
  assert.match(row, /strokeWidth=\{1\.5\}/);
  assert.match(row, /<Circle cx=\{7\}/);
  assert.match(row, /<Circle cx=\{18\}/);
  assert.doesNotMatch(row, /location-outline|product\.delivery/);
  assert.match(row, /onPress=\{\(\) => setSheet\('delivery'\)\}/);
  assert.match(row, /Est\. delivery/);
  assert.match(row, /shipping\.dateRange/);
  assert.match(row, /shipping\.fee/);
  assert.match(pdp, /const shipping = demoShipping\(demoDelivery.account \? null : demoAddress\)/);
  assert.match(sheet, /const shipping = demoShipping\(address\)/);
  assert.match(sheet, /Estimated arrival: \{shipping\.dateRange\}<\/C>/);
  assert.match(pdp, /deliveryRow: \{ paddingHorizontal: 16, paddingVertical: 7, minHeight: 49/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
});

test('sample delivery date ranges agree with existing local address selections and fees', () => {
  const m = load('previewProductDisclosureModel');
  const addresses = m.DEMO_DELIVERY.addresses;
  assert.equal(m.DEMO_SHIPPING_ORIGIN, 'Metro Manila');
  assert.deepEqual(m.demoShipping(addresses[0]), {fee: 0, days: '2–5 days', dateRange: 'Jan 17 – Jan 20'});
  assert.deepEqual(m.demoShipping(addresses[1]), {fee: 65, days: '4–6 days', dateRange: 'Jan 19 – Jan 21'});
  assert.deepEqual(m.demoShipping(addresses[2]), {fee: 85, days: '5–8 days', dateRange: 'Jan 20 – Jan 23'});
  assert.deepEqual(m.demoShipping(addresses[3]), m.demoShipping(addresses[2]));
  assert.equal(m.demoShipping(null).dateRange, null);
});


test('fullscreen gallery uses a transparent image canvas, original contain mode and persistent purchase/share controls', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const gallery = pdp.split('testID="preview-product-gallery"')[1].split('kind={sheet}')[0];
  assert.match(gallery, /contentFit="contain"/);
  assert.match(gallery, /height: Math\.max\(1, fullscreenMediaHeight\), backgroundColor: 'transparent'/);
  assert.match(pdp, /fullscreen: \{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#080808'/);
  assert.match(gallery, /testID="preview-gallery-purchase-dock"/);
  assert.match(gallery, /testID="preview-gallery-add"[\s\S]*?openOptions\('add'\)/);
  assert.match(gallery, /testID="preview-gallery-buy"[\s\S]*?openOptions\('buy'\)/);
  assert.match(gallery, /testID="preview-gallery-share"[\s\S]*?setSheet\('share'\)/);
  assert.match(gallery, /offerQuote\.estimate \/ 100/);
  assert.match(pdp, /galleryOpen \? \(product\.images\[mediaIndex\] \|\| product\.images\[0\]\) : product\.images\[0\]/);
  assert.match(pdp, /actions\.onAddToCart\(product\.id, selectionRef\.current\)/);
  assert.match(pdp, /actions\.onBuy\(product\.id, selectionRef\.current\)/);
});

test('gallery scanner captures the displayed photo and returns local matches without losing the gallery or blocking back', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const search = fs.readFileSync(path.join(directory, 'PreviewScreenshotSearchSheet.tsx'), 'utf8');
  const back = pdp.split('const closeTopLayer = useCallback')[1].split('usePreviewOverlayBack(closeTopLayer)')[0];
  assert.ok(back.indexOf('if (sheet)') < back.indexOf('if (gallerySearch)'));
  assert.ok(back.indexOf('if (gallerySearch)') < back.indexOf('if (galleryOpen)'));
  assert.match(pdp, /const photo = Math\.max\(0, Math\.min\(imageCount - 1, selectionRef\.current\.mediaIndex\)\)/);
  assert.match(pdp, /stage: reducedMotion \? 'results' : 'scanning'/);
  assert.match(pdp, /duration: 550, useNativeDriver: true/);
  assert.match(pdp, /return \(\) => \{clearTimeout\(timer\); animation\.stop\(\);\}/);
  assert.match(pdp, /testID="preview-gallery-find-similar"/);
  assert.match(pdp, /origin="gallery" initialPhotoIndex=\{gallerySearch\.photo\}/);
  assert.match(pdp, /onClose=\{\(\) => setGallerySearch\(null\)\} onProduct=\{actions\.onProduct\}/);
  assert.match(pdp, /scrollEnabled=\{imageCount > 1 && !gallerySearch && !sheet\}/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
  assert.match(search, /product\.images\[selectedPhoto\]\s*\|\|\s*product\.images\[0\]/);
  assert.match(search, /item\.id !== product\.id/);
  assert.doesNotMatch(search, /no image recognition yet/);
  assert.match(search, /preview-gallery-sort-match/);
  assert.match(search, /preview-gallery-sort-popular/);
  assert.match(search, /preview-gallery-sort-price/);
  assert.match(search, /backdrop: \{position: 'absolute', top: 0, right: 0, bottom: 0, left: 0/);
  assert.doesNotMatch(search, /\bfetch\s*\(|supabase\.|ImagePicker|mediaLibrary/i);
});

test('delivery uses the existing green palette and keeps its compact geometry', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(pdp, /deliveryGreen: \{ color: colors\.green \}/);
  assert.match(pdp, /testID="preview-product-delivery-dates"[\s\S]*?styles\.rowTitle, styles\.deliveryGreen/);
  assert.match(pdp, /testID="preview-product-delivery-shipping"[\s\S]*?styles\.rowDetail, styles\.deliveryGreen/);
  assert.match(pdp, /deliveryRow: \{ paddingHorizontal: 16, paddingVertical: 7, minHeight: 49/);
});


test('gallery sorting is available from a compact regular-weight toolbar with thin vector icons', () => {
  const sheet = fs.readFileSync(path.join(directory, 'PreviewScreenshotSearchSheet.tsx'), 'utf8');
  const controls = fs.readFileSync(path.join(directory, '..', 'VisualResultControls.tsx'), 'utf8');
  assert.match(sheet, /<VisualResultControls/);
  assert.match(sheet, /testID:'preview-gallery-sort-price-low',onPress:\(\)=>setSort\('priceLow'\)/);
  assert.match(sheet, /testID:'preview-gallery-sort-price-high',onPress:\(\)=>setSort\('priceHigh'\)/);
  assert.doesNotMatch(sheet, /s\.gallerySort|s\.filters/);
  assert.match(controls, /strokeWidth=\{1\.3\}/);
  assert.match(controls, /fontWeight:'400'/);
  assert.match(controls, /useState<'filter'\|'sort'\|null>\(null\)/);
  assert.doesNotMatch(controls, /[\u2191\u2193\u2195\uFE0F]/);
});

test('product feedback starts directly with rating and count, without a standalone title', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const review = pdp.split("recordSection('reviews', event)")[1].split("recordSection('shop', event)")[0];
  assert.doesNotMatch(review, /SectionHeading|What shoppers think|title="Reviews"|Illustrative feedback|Sample review/);
  assert.match(review, /testID="preview-product-review-summary"/);
  assert.match(review, /onPress=\{\(\) => \{if\(catalogue\)\{catalogue\.onCommunity\?\.\('reviews'\);return;\}setInitialReviewPhoto\(null\);setSheet\('reviews'\);\}\}/);
  assert.match(review, /ratingSummary\.rating\.toFixed\(1\)/);
  assert.match(review, /\(\{ratingSummary\.count\}\)/);
  assert.match(pdp, /reviewScore: \{ fontSize: 15, lineHeight: 20/);
  assert.match(pdp, /\{ id: 'reviews', label: 'Reviews' \}/);
});

test('seller uses compact stars, a three-column metrics panel and one recommendation tab row', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const deep = fs.readFileSync(path.join(directory, 'PreviewProductDeepSections.tsx'), 'utf8');
  assert.match(pdp, /styles\.shopStars/);
  assert.match(pdp, /shopItemRating >= star - 0\.5 \? 'star-half'/);
  assert.match(pdp, /shopStats: \{ marginTop: 10, flexDirection: 'row', borderRadius: 7, backgroundColor: '#F5F6F7'/);
  assert.match(pdp, /<ShopLinkIcon name="shop"\/>/);
  assert.match(pdp, /<ShopLinkIcon name="bag"\/>/);
  assert.match(pdp, /strokeWidth=\{1\.4\}/);
  assert.match(deep, /styles\.shopTabRow/);
  assert.match(deep, /styles\.tabLine/);
  assert.match(deep, /testID="preview-shop-recommendations-all"/);
  assert.doesNotMatch(deep, />Shop recommendations<\/Text>|Sample listings only/);
});

test('design-only commercial safeguards survive removal of consumer-facing prototype labels', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const search = fs.readFileSync(path.join(directory, 'PreviewScreenshotSearchSheet.tsx'), 'utf8');
  const group = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  assert.doesNotMatch(pdp, /What shoppers think|sample reviews|Sample unit price|Sample shop conversation|· demo|· Demo/);
  assert.doesNotMatch(sheet, /Design preview|Sample recipient|Sample buyer|No sample addresses|· Demo|· Sample/);
  assert.doesNotMatch(search, /Sample matches by product and category|no image recognition yet|sold · demo/);
  assert.match(sheet, /Offers are estimates and are not applied at checkout/);
  assert.match(fs.readFileSync(path.join(directory, 'PreviewAddressEditor.tsx'), 'utf8'), /Nothing is saved to your account/);
  assert.match(group, /No funds will be reserved, debited or transferred/);
  assert.match(sheet, /closeWatchdog\.current = setTimeout\(finish, 350\)/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
  assert.match(search, /strokeWidth=\{1\.4\}/);
});


test('product page major sections share one visible full-width separator with hairline internal rows', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const deep = fs.readFileSync(path.join(directory, 'PreviewProductDeepSections.tsx'), 'utf8');
  assert.match(deep, /PRODUCT_SECTION_DIVIDER = \{height: 7, backgroundColor: '#F0F2F3'\}/);
  assert.match(deep, /PRODUCT_SECTION_BORDER = \{borderTopWidth: PRODUCT_SECTION_DIVIDER\.height, borderTopColor: PRODUCT_SECTION_DIVIDER\.backgroundColor\}/);
  assert.match(pdp, /fineDivider: PRODUCT_SECTION_DIVIDER/);
  assert.match(pdp, /section: \{ padding: 16, \.\.\.PRODUCT_SECTION_BORDER \}/);
  assert.match(pdp, /relatedSection: \{[^}]*\.\.\.PRODUCT_SECTION_BORDER/);
  assert.match(deep, /recommendations: \{backgroundColor: colors\.surface, \.\.\.PRODUCT_SECTION_BORDER/);
  assert.match(deep, /sizing: \{backgroundColor: colors\.surface, \.\.\.PRODUCT_SECTION_BORDER/);
  assert.match(pdp, /recordSection\('reviews', event\)\} style=\{\[styles\.section, styles\.feedbackSection\]\}/);
  assert.match(pdp, /recordSection\('shop', event\)\} style=\{\[styles\.section, styles\.shopSection\]\}/);
  assert.match(pdp, /recordSection\('details', event\)\} style=\{styles\.section\}/);
  assert.match(pdp, /recordSection\('recommended', event\)\} style=\{styles\.relatedSection\}/);
  assert.match(pdp, /groupOffer \? styles\.fineDivider : styles\.insetDivider/);
  assert.match(pdp, /\{groupOffer \? <View style=\{styles\.fineDivider\} \/> : null\}/);
  assert.match(pdp, /feedbackDivider: \{ height: StyleSheet\.hairlineWidth/);
  assert.match(pdp, /insetDivider: \{ marginHorizontal: 16, height: StyleSheet\.hairlineWidth/);
});

test('shop feedback and buyer questions have compact direct entry points before seller identity', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const feedback = pdp.split("recordSection('reviews', event)")[1].split("recordSection('shop', event)")[0];
  assert.doesNotMatch(feedback, /SectionHeading|What shoppers think|title="Reviews"/);
  assert.ok(feedback.indexOf('preview-product-review-summary') < feedback.indexOf('preview-product-shop-feedback'));
  assert.ok(feedback.indexOf('preview-product-shop-feedback') < feedback.indexOf('preview-product-questions'));
  assert.match(feedback, /onPress=\{\(\) => openShopFeedback\(tag\)\}/);
  assert.match(feedback, /onPress=\{\(\) => openQuestion\(\)\}/);
  assert.match(feedback, /testID="preview-product-ask-buyers"/);
  assert.match(pdp, /const questionCount = 2 \+ reviewState\.questions\.length/);
  assert.match(pdp, /initialShopFeedbackTag=\{shopFeedbackTag\} onContactShop=\{\(\) => actions\.onMessage\(product\.id\)\}/);
  assert.match(sheet, /value === 'shopFeedback' \|\| value === 'questions'/);
  assert.match(sheet, /const questionPage = page === 'questions' \|\| \(kind === 'questions' && page === 'main'\)/);
  assert.match(sheet, /useState<ShopFeedbackTag \| null>\(initialShopFeedbackTag\)/);
  assert.match(sheet, /shopFeedbackForTag\(shopTag\)\.map/);
  assert.match(sheet, /testID="preview-questions-contact-shop"[^>]*onPress=\{onContactShop\}/);
  assert.match(sheet, /communityOpen\?<PreviewBuyerCommunity[^\n]*onContactShop=\{onContactShop\}/);
  assert.doesNotMatch(sheet, /dismiss\(onContactShop\)/);
  assert.match(sheet, /No messages are sent/);
  assert.match(sheet, /closeWatchdog\.current = setTimeout\(finish, 350\)/);
});

test('shop feedback fixture counts are derived from distinct records and filters', () => {
  const model = load('previewProductDisclosureModel');
  const all = model.shopFeedbackForTag(null);
  assert.equal(all.length, 4);
  assert.equal(new Set(all.map(row => row.id)).size, all.length);
  for (const tag of model.SHOP_FEEDBACK_TAGS) {
    const filtered = model.shopFeedbackForTag(tag);
    assert.equal(filtered.length, 2);
    assert.ok(filtered.every(row => row.tags.includes(tag)));
  }
  assert.equal(model.shopFeedbackForTag(null).length, 4);
  assert.ok(model.INITIAL_BUYER_QUESTION.question.length > 0);
  assert.ok(model.INITIAL_BUYER_QUESTION.answer.length > 0);
});

test('buyer question composer appends local questions, rejects blank posts and keeps review comments separate', () => {
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const code = sheet.slice(sheet.indexOf('  const submit ='), sheet.indexOf('  const title ='));
  const submit = new Function('message', 'questionPage', 'reviewId', 'onReviewState', 'setMessage', 'Keyboard', code + '; submit();');
  let state = {votes: {r1:'up'}, comments: {r1:['Existing comment']}, questions: []};
  let resets = 0, dismissals = 0;
  const run = (message, questionPage) => submit(message, questionPage, 'r1',
    update => {state = update(state);}, value => {assert.equal(value, ''); resets++;}, {dismiss: () => dismissals++});
  run('  ', true);
  assert.equal(resets, 0);
  assert.equal(state.questions.length, 0);
  run('  Is it waterproof?  ', true);
  run('How long is it?', true);
  assert.deepEqual(state.questions, ['Is it waterproof?', 'How long is it?']);
  assert.deepEqual(state.comments.r1, ['Existing comment']);
  run('Useful feedback', false);
  assert.deepEqual(state.comments.r1, ['Existing comment', 'Useful feedback']);
  assert.equal(state.questions.length, 2);
  assert.equal(state.votes.r1, 'up');
  assert.equal(resets, 3);
  assert.equal(dismissals, 3);
});


test('group list preserves six dp of outside spacing and existing section dividers', () => {
  const group = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  assert.match(group, /section: \{marginHorizontal: 16, marginVertical: 6, paddingVertical: 4/);
  assert.match(group, /offerLine: \{[^}]*backgroundColor: '#FFF5FA'/);
  assert.match(group, /const GROUP_ROW_HEIGHT = 48/);
  assert.match(pdp, /groupOffer \? styles\.fineDivider : styles\.insetDivider/);
  assert.match(pdp, /\{groupOffer \? <View style=\{styles\.fineDivider\} \/> : null\}/);
});

test('buyer questions remain accessible from the product body and both detailed review controls with shared state', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  const body = pdp.split("recordSection('reviews', event)")[1].split("recordSection('shop', event)")[0];
  assert.match(body, /testID="preview-product-questions"[\s\S]*?onPress=\{\(\) => openQuestion\(\)\}/);
  assert.match(body, /testID="preview-product-ask-buyers"[\s\S]*?onPress=\{\(\) => openQuestion\(\)\}/);
  assert.match(sheet, /testID="preview-review-ask-buyers"[\s\S]*?onPress=\{openCommunity\}/);
  assert.match(sheet, /bannerVisible\?<View testID="preview-review-question-banner"[\s\S]*?onPress=\{openCommunity\}/);
  assert.doesNotMatch(sheet, /preview-review-floating-questions|s\.askFloat/);
  assert.match(sheet, /communityOpen\?<PreviewBuyerCommunity/);
  assert.match(sheet, /testID="preview-review-dismiss-questions"[\s\S]*?setQuestionDismissed\(true\)/);
  assert.match(pdp, /const \[reviewState, setReviewState\] = useState\(EMPTY_REVIEWS\)/);
  assert.match(pdp, /reviewState=\{reviewState\} onReviewState=\{setReviewState\}/);
  assert.match(pdp, /const questionCount = 2 \+ reviewState\.questions\.length/);
  assert.match(sheet, /const questionPage = page === 'questions' \|\| \(kind === 'questions' && page === 'main'\)/);
  assert.match(sheet, /onReviewState\(current => questionPage \? \{\.\.\.current, questions: \[\.\.\.current\.questions, value\]\}/);
  assert.match(sheet, /else if \(page !== 'main'\) \{setPage\('main'\); setMessage\(''\);\}/);
  assert.match(sheet, /else dismiss\(\)/);
});


test('group card puts Wallet requirement in the price row and removes the forming heading', () => {
  const source = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  const header = source.split('testID="preview-wallet-group-section"')[1].split('testID="preview-wallet-group-viewport"')[0];
  assert.doesNotMatch(source, /groups forming|const forming =|groupHeading:/);
  assert.match(header, /<View style=\{s\.offerLine\}>\s*<View style=\{s\.offerAmounts\}>[\s\S]*?s\.offerPrice[\s\S]*?s\.strike[\s\S]*?s\.savings[\s\S]*?<\/View>\s*<View style=\{s\.walletRequirement\}>[\s\S]*?Wantiss wallet funds required[\s\S]*?<\/View>\s*<\/View>/);
  assert.match(source, /offerLine: \{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'/);
  assert.match(source, /offerAmounts: \{[^}]*flexWrap: 'wrap', flex: 1, minWidth: 0/);
  assert.match(source, /walletRequirement: \{[^}]*maxWidth: '48%'/);
  assert.match(source, /walletOnly: \{[^}]*flexShrink: 1/);
});


test('address selection excludes unmarked cross-feature destinations and all travel history', () => {
  const m = load('previewProductDisclosureModel');
  const initial = m.DEMO_DELIVERY;
  assert.deepEqual(m.visibleDemoAddresses(initial).map(row=>row.id), ['home','work','family','other']);
  assert.equal(m.ADDRESS_FEATURE_TAGS.goodies.background, '#FD802E');
  assert.equal(m.ADDRESS_FEATURE_TAGS.woulib.background, '#FEC509');
  for (const id of ['ride-history','food-history','unmarked-cross-feature','missing']) {
    assert.equal(m.selectDemoAddress(initial,id),initial);
    assert.equal(m.setDemoDefault(initial,id),initial);
    assert.equal(m.chosenDemoAddress({...initial, selectedId:id}),null);
  }
  for (const feature of ['goodies','woulib']) for (const purpose of ['home','work','other',undefined]) {
    const row={...initial.addresses[0],features:[feature],purpose,source:'saved'};
    assert.equal(m.isDeliveryAddress(row),purpose==='home'||purpose==='work');
    assert.equal(m.isDeliveryAddress({...row,source:'history'}),false);
  }
  const selected=m.selectDemoAddress(initial,'work');
  assert.equal(m.chosenDemoAddress(selected).id,'work');
  const edited=m.saveDemoAddress(selected,{...m.chosenDemoAddress(selected),purpose:'other'});
  assert.equal(m.visibleDemoAddresses(edited).some(row=>row.id==='work'),false);
  assert.equal(edited.selectedId,'home');
  const defaulted=m.setDemoDefault(initial,'work');
  assert.equal(m.visibleDemoAddresses(defaulted)[0].id,'work');
  const removed=m.removeDemoAddress(defaulted,'work');
  assert.equal(removed.defaultId,'home');
  assert.equal(initial.defaultId,'home');
});

test('pickup preview is restricted to the enabled listing and its seller, never authorizes a real order', () => {
  const m = load('previewProductDisclosureModel');
  const product=products.find(item=>m.demoPickupPoints(item).length>0);
  const points=m.demoPickupPoints(product);
  assert.equal(points.length,2);
  const state=m.selectDemoPickup(m.DEMO_DELIVERY,product,points[0].id);
  assert.equal(m.chosenDemoPickup(state,product).id,points[0].id);
  assert.equal(m.canConfirmDemoDelivery(state,product),true);
  assert.equal(m.canConfirmDemoDelivery({...state,pickupPointId:'invalid'},product),false);
  assert.equal(m.selectDemoPickup(m.DEMO_DELIVERY,product,'invalid'),m.DEMO_DELIVERY);
  for(const item of products.filter(item=>item.id!==product.id)) {
    assert.equal(m.chosenDemoPickup(state,item),null);
    assert.equal(m.canConfirmDemoDelivery(state,item),false);
    assert.equal(m.deliveryForDemoProduct(m.DEMO_DELIVERY,item,points[0].id).method,'delivery');
  }
  assert.equal(m.demoPickupPoints({...product,sellerId:'another-seller'}).length,0);
  assert.equal(m.demoPickupPoints(catalog.getPreviewSellerOffers(product.id)[1]).length,0);
  assert.equal(m.selectDemoAddress(state,'work').method,'delivery');
  assert.equal(m.chooseDemoDelivery(state).pickupPointId,null);
});

test('saved address book is shared across products while collection choices are per listing and account scoped', () => {
  const host=controllerHarness();
  let model=host.render();
  const m=load('previewProductDisclosureModel');
  const a=products.find(item=>m.demoPickupPoints(item).length>0);
  const b=products.find(item=>item.id!==a.id);
  const point=m.demoPickupPoints(a)[0];
  const book=m.setDemoDefault(m.selectDemoAddress(model.deliveryFor(a.id),'work'),'work');
  model.confirmDelivery(a.id,book);model=host.render();
  assert.equal(model.deliveryFor(b.id).selectedId,'work');
  assert.equal(model.deliveryFor(b.id).defaultId,'work');
  model.confirmDelivery(a.id,m.selectDemoPickup(book,a,point.id));model=host.render();
  assert.equal(model.deliveryFor(a.id).pickupPointId,point.id);
  assert.equal(model.deliveryFor(b.id).method,'delivery');
  model.confirmDelivery(b.id,{...book,method:'pickup',pickupPointId:point.id});model=host.render();
  assert.equal(model.deliveryFor(b.id).method,'delivery');
  model=host.render('account-b:PH');
  assert.equal(model.deliveryFor(a.id).method,'delivery');
  assert.equal(model.deliveryFor(a.id).selectedId,'home');
  assert.equal(model.deliveryConfirmed,false);
});

test('address disclosure keeps fixed logistics and confirmation, inline edit/manage and isolated map editor', () => {
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  const editor=fs.readFileSync(path.join(directory,'PreviewAddressEditor.tsx'),'utf8');
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  assert.match(sheet,/const savedAddresses = visibleDemoAddresses\(draft\)/);
  assert.match(sheet,/savedAddresses\.map\(row=>/);
  assert.match(sheet,/<SavedAddressRow address=\{row\}/);
  assert.match(sheet,/editTestID=\{'preview-address-edit-'\+row\.id\}/);
  assert.match(sheet,/label=\{managing\?'Done':'Manage'\}/);
  assert.match(sheet,/setDemoDefault\(current,row\.id\)/);
  assert.match(sheet,/setDraft\(current=>removeDemoAddress\(current,row\.id\)\)/);
  assert.match(sheet,/kind === 'delivery' && addressList/);
  assert.match(sheet,/preview-self-collection-entry/);
  assert.match(sheet,/disabled=\{!pickupPoints\.length\}/);
  assert.match(sheet,/canConfirmDemoDelivery\(draft,product\)/);
  assert.match(sheet,/<PreviewAddressEditor address=\{edit\}/);
  assert.match(editor,/PanResponder\.create/);
  assert.match(editor,/changeZoom\(0\.2\)/);
  assert.match(editor,/Address label/);
  assert.match(editor,/Nothing is saved to your account/);
  assert.doesNotMatch(editor,/\bfetch\s*\(|supabase\.|requestForegroundPermissionsAsync/);
  assert.match(pdp,/const pickupPoint = chosenDemoPickup\(demoDelivery, product\)/);
  assert.match(journey,/delivery=\{model\.deliveryFor\(product\.id\)\}/);
});

test('storefront preview is merchant-scoped, preserves original fixtures and supports stable sorting and local release dates', () => {
  const store = load('previewStorefrontModel');
  const date = new Date(2026, 11, 7);
  const seller = products[0].sellerId;
  const rows = store.buildStoreItems(products, seller, date);
  assert.equal(rows.length, 6);
  assert.ok(rows.every(row => row.product.sellerId === seller && catalog.getPreviewProduct(row.product.id) === row.product));
  assert.equal(store.buildStoreItems(products, '', date).length, 0);
  assert.equal(store.buildStoreItems(products, 'missing', date).length, 0);
  assert.equal(store.storeDay(new Date(2027, 0, 1), 1), '2026-12-31');
  assert.equal(store.storeDays(date).length, 7);
  assert.equal(store.arrivalsOn(rows, '2026-12-07').length, 4);
  assert.equal(store.arrivalsOn(rows, '2026-12-05').length, 0);
  assert.deepEqual(store.selectStoreItems(rows, '', 'priceLow', 'all').map(x => x.product.price), rows.map(x => x.product.price).sort((a,b) => a-b));
  assert.deepEqual(store.selectStoreItems(rows, '', 'priceHigh', 'all').map(x => x.product.price), rows.map(x => x.product.price).sort((a,b) => b-a));
  assert.deepEqual(store.selectStoreItems(rows, '', 'sales', 'all').map(x => x.sold), rows.map(x => x.sold).sort((a,b) => b-a));
  assert.equal(store.selectStoreItems(rows, 'impossible match zzz', 'recommended', 'all').length, 0);
  assert.deepEqual(store.selectStoreItems(rows, '', 'recommended', 'saved', [rows[0].product.id]).map(x => x.product.id), [rows[0].product.id]);
  assert.equal(store.selectStoreItems(rows, '', 'recommended', 'recent', [], []).length, 0);
  const groups = store.groupStoreItems(rows);
  assert.equal(groups.flatMap(group => group.items).length, rows.length);
  const names = groups.map(group => group.title);
  assert.equal(store.categoryAtOffset(names, Object.fromEntries(names.map((name, i) => [name, i*100])), 100), names[1]);
  const alt = catalog.getPreviewSellerOffers(products[0].id)[1];
  const altRows = store.buildStoreItems(catalog.selectPreviewProducts({sellerId: alt.sellerId}), alt.sellerId, date);
  assert.equal(altRows.length, 6);
  assert.ok(altRows.every(row => row.product.sellerId === alt.sellerId));
  assert.equal(catalog.PREVIEW_PRODUCTS.length, 48);
});
test('storefront route only replaces seller catalogue and has no backend dependency', () => {
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const store = fs.readFileSync(path.join(directory, 'PreviewStorefrontScreen.tsx'), 'utf8');
  assert.match(journey, /case 'catalog': content = route\.sellerId \? <PreviewStorefrontScreen/);
  assert.match(journey, /: <PreviewCatalogScreen title=\{route\.title\}/);
  assert.match(store, /usePreviewOverlayBack\(back\)/);
  assert.match(store, /preview-store-categories/);
  assert.match(store, /preview-store-dock-group/);
  assert.match(store, /preview-store-dock-home/);
  assert.match(store, /key: 'message', label: 'Message'/);
  assert.match(store, /tab\.key === 'message' \? openMessage\(\) : choosePane\(tab\.key\)/);
  assert.match(store, /onMessage\(sellerId\)/);
  assert.match(store, /label: 'Messages', action: openMessage/);
  assert.match(journey, /onCart=\{model\.openCart\} onMessage=\{model\.openShopChat\}/);
  assert.match(store, /strokeWidth=\{1\.4\}/);
  assert.match(store, /backgroundColor: bottomNavBackground\(\)/);
  assert.match(store, /contentContainerStyle=\{\{paddingHorizontal: 6, paddingBottom: dockClearance\}\}/);
  assert.doesNotMatch(store, /StoreGuide|setGuide|openGuide|preview-store-guide/);
  assert.match(store, /preview-store-arrivals/);
  assert.doesNotMatch(store, /supabase|fetch\(|AsyncStorage|https?:\/\//i);
});


test('immersive product preview removes prototype labels and uses a thin listing-specific group icon', () => {
  const media = fs.readFileSync(path.join(directory, 'PreviewMediaScreens.tsx'), 'utf8');
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const group = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  assert.doesNotMatch(media, /Same demo item|Sample showcase/);
  assert.match(media, /const groupOffer = (?:catalogue\?null:)?getPreviewGroupOffer\(product\)/);
  const icon = media.slice(media.indexOf('{groupOffer ? <Pressable testID="preview-discovery-group-buy"'), media.indexOf('{context && !groupOffer'));
  assert.match(icon, /onPress=\{\(\) => onGroupBuy\(product\.id\)\}/);
  assert.equal((icon.match(/<Circle /g) || []).length, 3);
  assert.match(icon, /strokeWidth=\{1\.35\}/);
  assert.match(journey, /onGroupBuy=\{model\.openGroupProduct\}/);
  assert.match(journey, /initialFocus=\{route\.initialFocus\}/);
  assert.match(pdp, /initialFocus !== 'group' \|\| !hasGroupOffer \|\| !active \|\| groupOffset === null \|\| groupFocused\.current/);
  assert.match(pdp, /scrollRef\.current\.scrollTo\(\{y: Math\.max\(0, groupOffset - stickyOcclusion\)/);
  assert.match(group, /onLayout=\{onLayout\}/);
  assert.match(pdp, /onSelect=\{setSelectedGroup\}/);
  assert.match(pdp, /scrollEnabled=\{!overlayOpen\}/);
});

test('group shortcut opens only eligible exact listings and Back preserves the discovery route', () => {
  const policy = load('previewWalletGroupPolicy');
  const host = controllerHarness();
  let model = host.render();
  const eligible = products.filter(product => policy.getPreviewGroupOffer(product));
  assert.equal(eligible.length, 6);
  for (const product of eligible) {
    model.discover(product.id); model = host.render();
    const original = model.routes.at(-1).key;
    const other = catalog.getPreviewSellerOffers(product.id)[1];
    model.openGroupProduct(other.id); model = host.render();
    assert.equal(model.routes.at(-1).key, original);
    model.openGroupProduct(product.id); model = host.render();
    assert.equal(model.routes.at(-1).productId, product.id);
    assert.equal(model.routes.at(-1).initialFocus, 'group');
    assert.equal(model.cart.length, 0);
    assert.equal(model.joinedGroups.length, 0);
    model.pop(); model = host.render();
    assert.equal(model.routes.at(-1).key, original);
    model.pop(); model = host.render();
  }
  const blocked = products.filter(product => !policy.getPreviewGroupOffer(product));
  for (const product of blocked) {
    model.openGroupProduct(product.id); model = host.render();
    assert.equal(model.routes.length, 0);
  }
  model.openGroupProduct('invalid'); model = host.render();
  assert.equal(model.routes.length, 0);
});

test('address map expands within viewport limits and preserves enough room for the form', () => {
  const m = load('previewAddressMapModel');
  for (const width of [292,320,347,362,402,650]) {
    for (const available of [180,260,400,500,650,800]) {
      const limits = m.mapHeightLimits(available,width);
      assert.ok(limits.min <= limits.max);
      assert.ok(limits.max <= 420);
      assert.ok(limits.max <= available-116);
      assert.equal(m.mapHeightForProgress(-1,available,width),limits.min);
      assert.equal(m.mapHeightForProgress(2,available,width),limits.max);
      for (let i=0;i<=10;i++) {
        const p=i/10;
        const height=m.mapHeightForProgress(p,available,width);
        if(limits.max>limits.min) assert.ok(Math.abs(m.mapProgressForHeight(height,available,width)-p)<1e-9);
      }
    }
  }
});

test('address map supports reversible coordinate transforms, focal pinch zoom and bounded panning', () => {
  const m = load('previewAddressMapModel');
  const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
  for (const viewport of [{width:292,height:178},{width:362,height:340},{width:402,height:420}]) {
    for (const zoom of [1,1.5,2,3,5]) {
      const camera=m.constrainMapCamera({center:{x:160,y:235},zoom},viewport);
      for(const point of [{x:viewport.width/2,y:viewport.height/2},{x:viewport.width*0.4,y:viewport.height*0.4}]) {
        const world=m.mapPointAtScreen(camera,viewport,point);
        const screen=m.mapScreenForPoint(camera,viewport,world);
        approx(screen.x,point.x);approx(screen.y,point.y);
      }
      const moved=m.panMapCamera(camera,viewport,10000,-10000);
      assert.ok(m.isPreviewMapPoint(moved.center));
      assert.equal(moved.zoom,zoom);
      assert.ok(moved.center.x>=0&&moved.center.y<=m.MAP_HEIGHT);
    }
    const camera={center:{x:160,y:235},zoom:2};
    const focal={x:viewport.width*0.45,y:viewport.height*0.45};
    const next={x:focal.x+4,y:focal.y+5};
    const world=m.mapPointAtScreen(camera,viewport,focal);
    const zoomed=m.zoomMapAt(camera,viewport,3,focal,next);
    const anchored=m.mapScreenForPoint(zoomed,viewport,world);
    approx(anchored.x,next.x);approx(anchored.y,next.y);
    assert.equal(m.zoomMapAt(camera,viewport,99,focal).zoom,m.MAX_ZOOM);
    assert.equal(m.zoomMapAt(camera,viewport,0.01,focal).zoom,m.MIN_ZOOM);
  }
});

test('manual map pins survive saving and reopening but invalid canvas coordinates never persist', () => {
  const m=load('previewProductDisclosureModel');
  const base=m.DEMO_DELIVERY.addresses[0];
  const point={x:113,y:279};
  const next=m.saveDemoAddress(m.DEMO_DELIVERY,{...base,mapPin:point});
  assert.deepEqual(next.addresses.find(row=>row.id===base.id).mapPin,point);
  assert.notEqual(next.addresses.find(row=>row.id===base.id).mapPin,point);
  assert.equal(base.mapPin,undefined);
  for(const mapPin of [{x:NaN,y:10},{x:10,y:Infinity},{x:-1,y:20},{x:321,y:20},{x:20,y:481}]) {
    const invalid=m.saveDemoAddress(next,{...base,mapPin});
    assert.equal(invalid.addresses.find(row=>row.id===base.id).mapPin,undefined);
  }
});

test('address map gestures and form have separate surfaces with fixed save and no location permissions', () => {
  const editor=fs.readFileSync(path.join(directory,'PreviewAddressEditor.tsx'),'utf8');
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  assert.match(editor,/touches\.length>=2/);
  assert.match(editor,/base\.camera\.zoom\*span\/base\.distance/);
  assert.match(editor,/panMapCamera\(current\.camera,current\.viewport/);
  assert.match(editor,/state\.mode=current\.progress<0\.98&&dy>7/);
  assert.match(editor,/resize\(state\.startHeight\+dy\)/);
  assert.match(editor,/resize\(handleStart\.current\+g\.dy\)/);
  assert.match(editor,/testID="preview-address-map-resize"/);
  assert.match(editor,/testID="preview-address-map-gesture"/);
  assert.match(editor,/commitPin\(point\);applyCamera/);
  assert.match(editor,/testID="preview-address-pin-center"/);
  assert.match(editor,/testID="preview-address-form-scroll"/);
  assert.match(sheet,/\{page==='address'&&edit\?<PreviewAddressEditor[\s\S]*?:<View style=\{s\.scroll\}><ScrollView key=\{page\}/);
  assert.ok(sheet.indexOf('testID="preview-delivery-save-address"')>sheet.indexOf('</ScrollView>'));
  assert.doesNotMatch(editor, /\bfetch\s*\(|supabase\.|requestForegroundPermissionsAsync|expo-location/);
});

test('category pane renders one fixed compact header and never resizes it on scroll', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewStorefrontScreen.tsx'), 'utf8');
  assert.match(screen, /const categoryPane = pane === 'categories';/);
  assert.match(screen, /const showCompact = categoryPane \|\| compact;/);
  assert.match(screen, /\{!categoryPane \? <Animated.View testID="preview-store-expanded-identity"/);
  assert.match(screen, /\{showCompact \? <ShopMark compact/);
  assert.match(screen, /\{showCompact \? follow : null\}/);
  const categoryBranch = screen.slice(screen.indexOf("if (activePane.current !== key) return;"),screen.indexOf('const beginCategoryDrag'));
  assert.match(categoryBranch, /categoryAtScrollPosition/);
  assert.doesNotMatch(categoryBranch, /updateChrome|collapse\.setValue/);
  assert.doesNotMatch(screen, /categoryViewport|lastSectionHeight|categoryMotion|categoryScrollStep|absoluteFillObject/);
  assert.match(screen, /contentContainerStyle=\{\{paddingHorizontal: 6, paddingBottom: dockClearance\}\}/);
  assert.match(screen, /categoryNames\.every\(name => Number\.isFinite\(offsets\.current\[name\]\)\)/);
  assert.match(screen, /onScrollBeginDrag=\{e=>\{delete pendingScroll\.current\.categories;beginCategoryDrag\(e\);\}\}/);
  assert.match(screen, /releaseCategoryTarget\(positions\.current\.categories, true\)/);
});

test('category rail clamps to real content end; full selection persists without artificial whitespace', () => {
  const {categoryTapDestination, categoryAtScrollPosition, createCategoryRailController} = load('previewStorefrontModel');
  const names = ['Audio','Cameras','Wearables','Desk accessories'];
  const offsets = {Audio:0,Cameras:300,Wearables:450,'Desk accessories':600};
  for(const viewport of [260,340,500,700,880]) {
    const content = 930;
    const end = Math.max(0,content-viewport);
    assert.equal(categoryTapDestination(undefined,viewport,content),null);
    assert.equal(categoryTapDestination(600,0,content),null);
    assert.equal(categoryTapDestination(600,viewport,0),null);
    assert.equal(categoryTapDestination(600,viewport,content),Math.min(600,end));
    assert.equal(categoryTapDestination(1000,viewport,content),null);
    assert.equal(categoryAtScrollPosition(names,offsets,end,viewport,content),'Desk accessories');
    assert.equal(categoryAtScrollPosition(names,offsets,0,viewport,content),'Audio');
    const calls = [];
    const rail = createCategoryRailController((y, animated) => calls.push({y,animated}));
    for(const title of [...names,...names.slice().reverse()]) {
      rail.select(title);
      assert.equal(rail.flush({},viewport,content),false);
      assert.equal(rail.flush(offsets,viewport,content),true);
      const target = Math.min(offsets[title],end);
      assert.equal(calls.at(-1).y,target);
      const count=calls.length;
      for(const y of [0,target/2,target,target]) {
        assert.equal(rail.observe(y),true);
        assert.equal(rail.flush(offsets,viewport,content),false);
      }
      assert.equal(calls.length,count);
    }
    rail.interrupt(end);
    assert.equal(rail.hasTarget(),false);
    assert.equal(rail.observe(0),false);
  }
  assert.equal(categoryAtScrollPosition(names,offsets,0,1000,930),'Audio');
  assert.equal(categoryTapDestination(600,1000,930),0);
  const calls = [];
  const rail = createCategoryRailController((y,animated)=>calls.push({y,animated}));
  rail.select('Desk accessories');
  rail.flush(offsets,500,930,false,true);
  assert.deepEqual(calls,[{y:430,animated:true}]);
  assert.equal(rail.observe(430,true),true);
  assert.equal(rail.observe(430,true),true);
  assert.equal(rail.observe(400,true),false);
  rail.select('Audio');
  rail.flush(offsets,500,930);
  rail.observe(120);
  rail.interrupt(120,true);
  assert.deepEqual(calls.at(-1),{y:120,animated:false});
  assert.equal(rail.hasTarget(),false);
});

test('new arrivals dates remain merchant-scoped across month/year boundaries and rapid date changes', () => {
  const {buildStoreItems, storeDays, arrivalsOn, selectArrivalDay} = load('previewStorefrontModel');
  const sellers = new Set(products.map(product => product.sellerId));
  const anchors = [new Date(2026, 11, 7), new Date(2027, 0, 1), new Date(2028, 2, 1)];
  for (const anchor of anchors) for (const seller of sellers) {
    const owned = catalog.selectPreviewProducts({sellerId: seller});
    const items = buildStoreItems(owned, seller, anchor);
    const days = storeDays(anchor);
    assert.equal(days.length, 7);
    assert.equal(new Set(days).size, 7);
    assert.deepEqual(days.map(day => arrivalsOn(items, day).length), [4, 1, 0, 1, 0, 0, 0]);
    let selected = days[0];
    for (const day of [days[1], days[2], days[0], days[6], days[3], days[0], days[0]]) {
      selected = selectArrivalDay(selected, day, days);
      assert.equal(selected, day);
      assert.ok(arrivalsOn(items, selected).every(item => item.product.sellerId === seller && item.day === selected));
    }
    assert.equal(selectArrivalDay(selected, 'not-a-date', days), selected);
    assert.equal(new Set(days.flatMap(day => arrivalsOn(items, day).map(item => item.product.id))).size, owned.length);
  }
});

test('New calendar and grid have bounded independent layouts and no header scroll feedback', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewStorefrontScreen.tsx'), 'utf8');
  const start = screen.indexOf("{renderPane('arrivals',");
  const end = screen.indexOf("{renderPane('home',", start);
  assert.ok(start >= 0 && end > start);
  const arrivals = screen.slice(start, end);
  assert.match(arrivals, /preview-store-arrivals-pane[\s\S]*preview-store-arrival-calendar[\s\S]*preview-store-arrivals/);
  assert.match(arrivals, /style=\{\[s\.calendarStrip, \{height: calendarStripHeight\}\]\}/);
  assert.match(screen, /calendarStrip: \{flexGrow: 0, flexShrink: 0\}/);
  assert.match(screen, /activePane\.current = value/);
  assert.match(screen, /if \(activePane\.current === key\) \{[\s\S]*?updateChrome\(y\)/);
  assert.match(screen, /else if \(value === 'arrivals'\) \{[\s\S]*?updateChrome\(0\)/);
  assert.match(screen, /setSelectedDay\(previous => selectArrivalDay\(previous, day, days\)\)/);
  assert.match(arrivals, /key=\{'store-arrivals-' \+ selectedDay\}/);
  assert.match(arrivals, /alwaysBounceVertical=\{false\}/);
  assert.match(arrivals, /removeClippedSubviews=\{false\}/);
  assert.match(arrivals, /paddingBottom: dockClearance/);
  assert.match(arrivals, /<PreviewEmpty title="No new finds on this date"/);
  assert.match(screen, /arrivals && s\.arrivalProductCopy/);
  assert.match(screen, /arrivalProductCopy: \{flexGrow: 0, flexShrink: 0, flexBasis: 'auto'\}/);
  assert.doesNotMatch(arrivals, /scrollTo\(|updateChrome\(/);
assert.match(arrivals, /onScroll=\{catalogue\?event=>\{if\(active&&pane==='arrivals'&&nearShoppingEnd\(event.nativeEvent\)\)live.next\(\);\}:undefined\}/);
  assert.doesNotMatch(screen, /arrivalRef|positions\.current\.arrivals|move\('arrivals'/);
});


test('product and disclosure docks have only Shop Save Message with lightweight outline icons', () => {
  const pdp = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  for (const id of ['preview-product-dock', 'preview-disclosure-purchase-dock']) {
    const dock = pdp.split('testID="'+id+'"')[1].split('<View style={[styles.dockButtons')[0];
    const actions = [...dock.matchAll(/<SmallAction icon="([^"]+)"/g)].map(row=>row[1]);
    assert.deepEqual(actions, ['shop','save','support']);
    assert.match(dock, /label="Message" onPress=\{(?:catalogue\?undefined:)?\(\) => actions\.onMessage\(product\.id\)\}/);
    assert.doesNotMatch(dock, /label="Support"/);
    assert.doesNotMatch(dock, /label="Cart"|badge=\{cartCount\}/);
    assert.match(dock, /label=\{saved \? 'Saved' : 'Save'\} selected=\{saved\} onPress=\{catalogue&&!catalogue\.preferencesReady\?undefined:\(\) => actions\.onToggleFavorite\(product\.id\)\}/);
  }
  const icons = pdp.slice(pdp.indexOf('function ProductDockIcon'), pdp.indexOf('function SmallAction'));
  assert.match(icons, /width=\{21\} height=\{21\}/);
  assert.match(icons, /strokeWidth=\{1\.25\}/);
  assert.match(icons, /strokeLinecap="round" strokeLinejoin="round"/);
  assert.match(icons, /const color = selected \? colors\.accent : colors\.ink/);
  assert.match(icons, /fill=\{selected \? colors\.blush : 'none'\}/);
  assert.doesNotMatch(icons, /Ionicons/);
  assert.match(pdp, /<ProductDockIcon name=\{icon\} selected=\{selected\}\/>/);
  assert.match(pdp, /smallAction: \{ minWidth: 44, minHeight: 44/);
  assert.match(pdp, /testID="preview-product-cart"[\s\S]*?onPress=\{actions\.onCart\}/);
  assert.match(pdp, /cartCount > 0 \? <View style=\{styles\.headerCount\}/);
  for(const prefix of ['preview-product','preview-disclosure']) {
    assert.match(pdp, new RegExp('testID="'+prefix+'-add"[\\s\\S]*?Add to cart'));
    assert.match(pdp, new RegExp('testID="'+prefix+'-buy"[\\s\\S]*?Buy now'));
  }
});

test('storefront product save uses a solid accent heart when saved and the same outline when unsaved', () => {
  const screen = fs.readFileSync(path.join(directory, 'PreviewStorefrontScreen.tsx'), 'utf8');
  const product = screen.slice(screen.indexOf('function ShopProduct('), screen.indexOf('function ProductGrid('));
  assert.match(product, /fill=\{saved \? colors\.accent : 'none'\}/);
  assert.match(product, /stroke=\{saved \? colors\.accent : colors\.muted\}/);
  assert.match(product, /<Svg width=\{16\} height=\{16\}/);
  assert.match(product, /accessibilityState=\{arrivals \? undefined : \{selected: saved\}\}/);
  assert.match(product, /onPress=\{arrivals \? \(onQuick \?\? onOpen\) : onSave\}/);
  assert.match(product, /arrivals \? <Feather name="shopping-cart" size=\{16\} color=\{colors\.accent\}/);
  assert.doesNotMatch(product, /name=\{arrivals \? 'shopping-cart' : 'heart'\}/);
});


test('product purchase docks match homepage corners and share the tab surface, with distinct purchase buttons', () => {
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const home=fs.readFileSync(path.join(directory,'..','homeStyles.ts'),'utf8');
  assert.match(home,/nav:\{\.\.\.bottomNavFrame,backgroundColor:bottomNavBackground\(\)/);
  const navigation=load('../../../../shared/ui/bottomNavigation');
  assert.equal(navigation.bottomNavFrame.borderRadius,18);
  assert.match(pdp,/const PRODUCT_CHROME_SURFACE = 'rgba\(255,255,255,0\.97\)'/);
  for (const key of ['heroHeaderScrolled','sectionTabs','dockPill']) {
    const start=pdp.indexOf('  '+key+': {');
    assert.ok(start>=0);
    // dockPill is multiline, so inspect to the next style key instead of a newline.
    const full=pdp.slice(start).split(/\n  \w+: \{/)[0];
    assert.match(full,/backgroundColor: PRODUCT_CHROME_SURFACE/);
    if (key==='dockPill') assert.match(full,new RegExp('borderRadius: '+navigation.bottomNavFrame.borderRadius+', borderWidth: 0\\.5'));
  }
  for (const id of ['preview-product-dock','preview-disclosure-purchase-dock']) {
    const dock=pdp.split('testID="'+id+'"')[1].split('\n        </View>')[0];
    assert.match(dock,/paddingBottom: Math\.max\(insets\.bottom, 8\)/);
    assert.match(dock,/pointerEvents="box-none"/);
    assert.equal((dock.match(/styles\.dockPill/g)||[]).length,1);
    assert.deepEqual([...dock.matchAll(/<SmallAction icon="([^"]+)"/g)].map(x=>x[1]),['shop','save','support']);
    assert.match(dock,/\[styles\.addButton, pressed && styles\.pressed\]/);
    assert.match(dock,/\[styles\.buyButton, pressed && styles\.pressed\]/);
    assert.match(dock,/Add to cart/);
    assert.match(dock,/Buy now/);
    assert.doesNotMatch(dock,/label="Cart"|styles\.dockSegment|styles\.dockPurchaseButton/);
  }
  assert.match(pdp,/dock: \{ paddingHorizontal: 14, paddingTop: 5, backgroundColor: 'transparent' \}/);
  assert.match(pdp,/dockButtons: \{ flex: 1, flexDirection: 'row', minWidth: 0, gap: 6, minHeight: 44 \}/);
  assert.match(pdp,/addButton: \{ flex: 1, minHeight: 44, borderRadius: 23/);
  assert.match(pdp,/buyButton: \{ flex: 1, minHeight: 44, borderRadius: 23/);
  assert.match(pdp,/const stackPurchaseDock = width < 320 \|\| window\.fontScale > 1\.3/);
  assert.doesNotMatch(pdp,/dockSegment:|dockPurchaseButton:/);
  const gallery=pdp.split('testID="preview-gallery-purchase-dock"')[1].split('\n        </View>')[0];
  assert.doesNotMatch(gallery,/styles\.dockPill|styles\.floatingDock/);
});

test('floating product and disclosure docks leave transparent surroundings and measured scroll clearance', () => {
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  assert.match(pdp,/floatingDock: \{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 7 \}/);
  assert.match(pdp,/<View pointerEvents="box-none" style=\{styles\.floatingDock\}>/);
  assert.match(pdp,/paddingBottom: 24 \+ dockHeight \+ \(notice \? noticeHeight : 0\)/);
  assert.match(pdp,/testID="preview-product-dock" onLayout=\{event => setDockHeight\(event\.nativeEvent\.layout\.height\)\}/);
  assert.match(pdp,/onLayout=\{event => setNoticeHeight\(event\.nativeEvent\.layout\.height\)\}/);
  assert.match(pdp,/bottom: dockHeight \+ \(notice \? noticeHeight : 0\) \+ 18/);
  assert.match(sheet,/floatingPurchaseDock:\{position:'absolute',left:0,right:0,bottom:0,zIndex:7,backgroundColor:'transparent'\}/);
  assert.match(sheet,/\{dock\?<View pointerEvents="box-none" onLayout=\{event=>setPurchaseDockHeight\(event\.nativeEvent\.layout\.height\)\}/);
  assert.match(sheet,/dock&&\{paddingBottom:purchaseDockHeight\+\(kind==='reviews'\?60:14\)\}/);
  assert.match(sheet,/style=\{\[s\.questionBanner,\{bottom:purchaseDockHeight\+12\}\]\}/);
  assert.match(sheet,/const dock = page === 'main' && \(kind === 'coupon' \|\| kind === 'reviews'\)/);
  assert.match(sheet,/renderDock\(action=>dismiss\(action\)\)/);
  assert.match(pdp,/scrollEnabled=\{!overlayOpen\}/);
});


test('catalogue attributes remain available in product details; Highlights opens information sheet', () => {
  const model=load('previewProductEnrichment');
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const sections=fs.readFileSync(path.join(directory,'PreviewProductEnrichedSections.tsx'),'utf8');
  for (const product of products) {
    const attrs=model.compactPreviewAttributes(product);
    assert.ok(attrs.length<=3);
    assert.ok(attrs.every(item=>product.specs.includes(item)&&!['Collection','Seller'].includes(item.label)));
    assert.equal(model.previewHighlights(product),product.description.trim());
    assert.equal(model.previewSuggestedQuestions(product).length,3);
  }
  assert.doesNotMatch(pdp, /<PreviewProductAttributes/);
  assert.match(pdp, /<PreviewProductHighlights product=\{product\} onOpen=\{\(\)=>setSheet\('attributes'\)\}/);
  assert.match(sections, /testID="preview-product-attribute-summary"/);
  assert.match(sections, /testID="preview-product-highlights-more"/);
  assert.match(pdp, /sheet === 'attributes' \? 'Product information'/);
});

test('local review rows reconcile catalogue counts and rounded ratings with exact filter totals', () => {
  const model=load('previewProductEnrichment');
  for (const product of products.concat(products.flatMap(item=>catalog.getPreviewSellerOffers(item.id).slice(1)))) {
    const reviews=model.getPreviewReviews(product);
    const summary=model.reviewSummary(reviews);
    assert.equal(summary.count,product.reviewCount);
    assert.equal(summary.rating.toFixed(1),product.rating.toFixed(1));
    assert.equal(new Set(reviews.map(row=>row.id)).size,reviews.length);
    assert.ok(reviews.every(row=>row.stars>=1&&row.stars<=5&&row.photos.every(index=>index>=0&&index<product.images.length)));
    const counts=model.REVIEW_FILTERS.map(filter=>model.filterPreviewReviews(reviews,filter).length);
    assert.equal(counts[0],reviews.length);
    assert.equal(counts[2]+counts[3],reviews.length);
    assert.equal(counts.slice(4).reduce((sum,n)=>sum+n,0),reviews.length);
    assert.ok(model.filterPreviewReviews(reviews,'With photos').every(row=>row.photos.length));
    assert.equal(model.filterPreviewReviews(reviews,'All','not-a-review-query-123').length,0);
    const helpful=model.filterPreviewReviews(reviews,'All','','helpful');
    assert.ok(helpful.every((row,index)=>index===0||helpful[index-1].helpful>=row.helpful));
  }
  assert.deepEqual(model.reviewSummary(model.getPreviewReviews({...products[0],reviewCount:0})),{count:0,rating:0});
});

test('review photos and suggested buyer questions use the existing sheet rather than stacked modals', () => {
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  const sections=fs.readFileSync(path.join(directory,'PreviewProductEnrichedSections.tsx'),'utf8');
  assert.match(sections,/reviews\.slice\(0,2\)\.map/);
  assert.match(sections,/onPhoto\(row\.id,photo\)/);
  assert.match(pdp,/initialReviewPhoto=\{sheet==='reviews'\?initialReviewPhoto:null\}/);
  assert.match(sheet,/startPhoto\?'photo':'main'/);
  assert.match(sheet,/row\.photos\.includes\(initialReviewPhoto\.photo\)/);
  assert.match(sheet,/reviewPhotos\.map/);
  assert.match(sheet,/QUICK_REVIEW_FILTERS\.map/);
  assert.doesNotMatch(sheet,/preview-review-search|reviewQuery|reviewSearchInput/);
  assert.match(sheet,/ordered\.slice\(0,limit\)/);
  assert.match(sheet,/testID="preview-review-more"/);
  assert.match(sheet,/resetReviewResults/);
  assert.match(pdp,/<PreviewSuggestedQuestions questions=\{suggestedQuestions\} onAsk=\{openQuestion\}/);
  assert.match(sheet,/useState\(kind==='questions'\?initialQuestion:''\)/);
  assert.match(sheet,/<PreviewSuggestedQuestions questions=\{suggestedQuestions\} onAsk=\{setMessage\}/);
  assert.match(sheet,/testID="preview-review-dismiss-questions"/);
  assert.doesNotMatch(sections,/<Modal|supabase|fetch\(/);
});

test('seller recommendations have local group eligibility, new arrivals and separate entry destinations', () => {
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const deep=fs.readFileSync(path.join(directory,'PreviewProductDeepSections.tsx'),'utf8');
  const controller=fs.readFileSync(path.join(directory,'useHomeDesignPreview.ts'),'utf8');
  const store=fs.readFileSync(path.join(directory,'PreviewStorefrontScreen.tsx'),'utf8');
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  const model=load('previewProductEnrichment');
  const policy=load('previewWalletGroupPolicy');
  for(const product of products){
    const own=catalog.selectPreviewProducts({sellerId:product.sellerId});
    const before=model.previewShopCredibility(product.sellerId,own,false);
    const followed=model.previewShopCredibility(product.sellerId,own,true);
    assert.equal(followed.followers,before.followers+1);
    assert.deepEqual(followed.badges,before.badges);
    assert.ok(own.filter(policy.getPreviewGroupOffer).every(item=>item.sellerId===product.sellerId));
  }
  assert.match(pdp,/testID="preview-shop-visit"[\s\S]*?onPress=\{visitShop\}/);
  assert.match(pdp,/testID="preview-shop-all-listings"[\s\S]*?onPress=\{visitShopProducts\}/);
  assert.match(controller,/shopPane: 'home'/);
  assert.match(controller,/shopPane:'catalog'/);
  assert.match(store,/useState<Pane>\(initialPane\)/);
  assert.match(journey,/initialPane=\{route\.shopPane\}/);
  assert.match(deep,/items\.filter\(item=>getPreviewGroupOffer\(item\)\)/);
  assert.match(deep,/items\.filter\(item=>item\.isNew\)/);
  assert.match(deep,/getPreviewGroupOffer\(item\)\?\.groupPricePhp/);
  assert.match(pdp,/credibility\.followers\.toLocaleString/);
});

test('full-width details, return top and loading surfaces preserve layout without price explanation', () => {
  const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  const sections=fs.readFileSync(path.join(directory,'PreviewProductEnrichedSections.tsx'),'utf8');
  const primitives=fs.readFileSync(path.join(directory,'PreviewPrimitives.tsx'),'utf8');
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  assert.match(sections,/product\.detailImages\?\.length\?product\.detailImages:product\.images/);
  assert.match(sections,/AssetRegistry\.getAssetByID\(source\)/);
  assert.match(sections,/width>0&&height>0\?width\/height:product\.imageRatio>0\?product\.imageRatio:1/);
  assert.match(sections,/width:'100%',aspectRatio:ratio/);
  assert.match(sections,/detailImages:\{marginHorizontal:-16/);
  assert.doesNotMatch(pdp, /<PreviewPriceExplanation|preview-product-price-explanation/);
  assert.match(pdp,/showReturnTop && !overlayOpen && active/);
  assert.match(pdp,/onPress=\{\(\)=>jumpToSection\('product'\)\}/);
  assert.match(pdp,/offset>heroHeight\+240/);
  assert.match(primitives,/const pending = showSkeleton && !useFallback && loaded !== key/);
  assert.match(primitives,/onLoadEnd=\{\(\) => setLoaded\(key\)\}/);
  assert.match(primitives,/testID="preview-image-skeleton" pointerEvents="none"/);
  assert.match(sheet,/testID="preview-price-applied"/);
  assert.match(sheet,/testID="preview-price-available"/);
  assert.match(sheet,/<VoucherChoices groups=/);
  assert.doesNotMatch(sheet,/Sample vouchers/);
  assert.match(pdp,/quote\.applied>0\?'applied':'available'/);
});

test('group preview shows at most the latest three participant names and matching portraits', () => {
  const policy=load('previewWalletGroupPolicy');
  for(const product of products.filter(policy.getPreviewGroupOffer)){
    const groups=policy.getPreviewGroupSessions(product.id);
    assert.equal(groups.length,6);
    for(const group of groups){
      assert.equal(group.participants.length,group.currentMembers);
      for(const joined of [false,true]){
        const preview=policy.previewLatestGroupParticipants(group,joined);
        assert.equal(preview.length,Math.min(3,group.currentMembers+(joined?1:0)));
        assert.ok(preview.every((member,index)=>index===0||preview[index-1].joinedAtMs>=member.joinedAtMs));
        if(joined) assert.equal(preview[0].name,'You');
        else assert.deepEqual(preview.map(member=>member.id),[...group.participants].sort((a,b)=>b.joinedAtMs-a.joinedAtMs).slice(0,3).map(member=>member.id));
        assert.ok(preview.every(member=>member.name));
      }
      const unsorted={...group,participants:[...group.participants].reverse()};
      assert.deepEqual(policy.previewLatestGroupParticipants(unsorted),policy.previewLatestGroupParticipants(group));
    }
  }
});

test('founder product cleanup retains selection, highlights, offers and group behavior', () => {
  const group = fs.readFileSync(path.join(directory, 'PreviewWalletGroupBuy.tsx'), 'utf8');
  const product = fs.readFileSync(path.join(directory, 'PreviewProductScreen.tsx'), 'utf8');
  const names = group.slice(group.indexOf('function GroupParticipantNames'),group.indexOf('const GROUP_ROW_HEIGHT'));
  assert.match(names, /const label = names\.join\(', '\)/);
  assert.match(names, /numberOfLines=\{1\}/);
  assert.match(names, /horizontal scrollEnabled=\{false\}/);
  assert.match(names, /natural > available \+ 1/);
  assert.match(names, /<LinearGradient/);
  assert.match(names, /accessibilityLabel=\{label\}/);
  assert.match(group, /<GroupParticipantNames names=\{participants\.map\(member=>member\.name\)\}/);
  assert.doesNotMatch(group, /participants\.map\(member=><Text/);
  assert.match(product, /Your selection[\s\S]*?<\/Pressable>\s*<PreviewProductHighlights/);
  assert.doesNotMatch(product, /<PreviewProductAttributes|<PreviewPriceExplanation/);
  assert.match(product, /<PreviewProductDetailImages product=\{product\}/);
  assert.match(product, /preview-product-shop-voucher/);
  assert.match(group, /checkPreviewWalletGroupEligibility/);
});

test('expanded shop-only fixtures preserve Home and seller comparisons while enabling historic releases',()=>{
 const model=load('previewStorefrontModel');
 assert.equal(catalog.PREVIEW_PRODUCTS.length,48);
 assert.equal(catalog.PREVIEW_ALTERNATIVE_OFFERS.length,96);
 assert.equal(catalog.PREVIEW_STOREFRONT_EDITIONS.length,144);
 const all=[...catalog.PREVIEW_PRODUCTS,...catalog.PREVIEW_ALTERNATIVE_OFFERS,...catalog.PREVIEW_STOREFRONT_EDITIONS];
 assert.equal(new Set(all.map(p=>p.id)).size,288);
 for(const seller of new Set(all.map(p=>p.sellerId))){
  const own=catalog.selectPreviewStoreProducts(seller);
  assert.equal(own.length,12);
  assert.equal(catalog.selectPreviewProducts({sellerId:seller}).length,6);
  const anchor=new Date(2026,11,7),rows=model.buildStoreItems(own,seller,anchor),days=model.storeDays(anchor);
  assert.deepEqual(days.map(day=>model.arrivalsOn(rows,day).length),[4,2,2,2,1,1,0]);
  for(const product of own){
   assert.equal(product.sellerId,seller);
   assert.equal(catalog.getPreviewProduct(product.id),product);
   assert.ok(catalog.selectPreviewProducts({favorites:[product.id]}).includes(product));
   assert.equal(state.addPreviewCartLine([],product,types.initialPreviewSelection(product))[0].productId,product.id);
  }
  assert.equal(model.selectStoreItems(rows,'','recommended','edition').length,6);
  assert.equal(model.selectStoreItems(rows,'','recommended','voucher').length,12);
  assert.ok(model.storeSearchHints(rows,own[0].sellerName).length>=1);
 }
 assert.deepEqual(catalog.selectPreviewStoreProducts(''),[]);
 assert.deepEqual(catalog.selectPreviewStoreProducts('unknown'),[]);
});
test('storefront position uses measured rows and merchant utilities and quick options are connected',()=>{
 const model=load('previewStorefrontModel'),ids=['a','b','c','d'],offsets={a:0,b:0,c:100,d:100};
 assert.equal(model.storeCataloguePosition(ids,offsets,0,100,250),1);
 assert.equal(model.storeCataloguePosition(ids,offsets,100,100,250),3);
 assert.equal(model.storeCataloguePosition(ids,offsets,150,100,250),4);
 assert.equal(model.storeCataloguePosition([],{},0,100,250),0);
 assert.equal(model.storeCampaignSeconds(3000,1001),2);
 assert.equal(model.storeCampaignLabel(3661),'01:01:01');
 const screen=fs.readFileSync(path.join(directory,'PreviewStorefrontScreen.tsx'),'utf8');
 const overlay=fs.readFileSync(path.join(directory,'PreviewStorefrontOverlays.tsx'),'utf8');
 const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
 assert.match(screen,/onMessage\(sellerId\)/);
 assert.match(journey,/onMessage=\{model\.openShopChat\}/);
 assert.match(journey,/onAddToCart=\{model\.add\}/);
 assert.match(screen,/preview-store-return-top/);
 assert.doesNotMatch(screen,/preview-store-position|positionText|positionLine/);
 assert.match(screen,/credibility\.followers/);
 assert.match(screen,/storeSearchHints\(items,seller\)/);
 assert.match(screen,/onQuick=\{setQuickId\}/);
 assert.match(screen,/openCollection\(section\.title\)/);
 assert.match(screen,/showSkeleton/);
 assert.match(overlay,/preview-store-quick-add/);
 assert.match(overlay,/normalizePreviewSelection\(product,selection\)/);
 assert.match(overlay,/Clipboard\.setStringAsync/);
 assert.match(overlay,/preview-store-loading/);
 assert.doesNotMatch(overlay,/supabase|fetch\(|AsyncStorage/);
});

test('Taobao-inspired design retains separated saved collections and shop chat context', () => {
  const model = fs.readFileSync(path.join(directory, 'useHomeDesignPreview.ts'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const chat = fs.readFileSync(path.join(directory, 'PreviewSellerChatScreen.tsx'), 'utf8');
  assert.match(model, /const alreadySaved = favorites\.includes\(id\)/);
  assert.match(model, /assignFavoriteCollection/);
  assert.match(journey, /testID="preview-favorite-collection-chooser"/);
  assert.match(chat, /useState\(context === 'product'\)/);
  assert.match(chat, /pending&&regular&&viewState==='ready'/);
  assert.match(journey, /onShop=\{model\.openShopProducts\} onProduct=\{model\.openProduct\}/);
  assert.match(chat, /context === 'shop' \? 'SHOP SUPPORT'/);
  assert.match(journey, /onMessage=\{model\.openShopChat\}/);
});
test('Buy Now opens a preview-only contextual purchase sheet and shares sample addresses', () => {
  const model = fs.readFileSync(path.join(directory, 'useHomeDesignPreview.ts'), 'utf8');
  const journey = fs.readFileSync(path.join(directory, 'HomePreviewJourney.tsx'), 'utf8');
  const routes = fs.readFileSync(path.join(directory, 'previewTypes.ts'), 'utf8');
  const sheet = fs.readFileSync(path.join(directory, 'PreviewPurchasePreparation.tsx'), 'utf8');
  const checkout = fs.readFileSync(path.join(directory, 'PreviewCommerceScreens.tsx'), 'utf8');
  assert.match(routes, /type: 'purchase'; productId: string; selection: PreviewSelection/);
  assert.match(model, /type: 'purchase', productId: id/);
  assert.match(model, /const confirmPurchase = useCallback/);
  assert.match(journey, /case 'purchase':/);
  assert.match(journey, /<PreviewPurchasePreparation product=\{product\} selection=\{route\.selection\}/);
  assert.match(sheet, /testID="preview-purchase-address-open"/);
  assert.match(sheet, /testID="preview-purchase-accessory"/);
  assert.match(sheet, /testID=\{'preview-purchase-payment-'/);
  assert.match(sheet, /Ordering and payment are unavailable/);
  assert.match(checkout, /delivery: DemoDelivery/);
  assert.match(checkout, /visibleDemoAddresses\(delivery\)/);
  assert.match(journey, /delivery=\{model\.deliveryFor\(route\.lines\[0\]/);
});
test('review-content survey is separate from product stars and is not submitted', () => {
  const review = fs.readFileSync(path.join(directory, 'PreviewProductDisclosureSheet.tsx'), 'utf8');
  assert.match(review, /testID="preview-review-content-survey"/);
  assert.match(review, /Rate the information, not the product/);
  assert.match(review, /Feedback selected/);
  assert.match(review, /reviewSurveyDismissed/);
});
test('one featured home tile advances images with foreground and reduced-motion guards', () => {
  const feed = fs.readFileSync(path.join(directory, 'DiscoveryPreviewFeed.tsx'), 'utf8');
  const tile = fs.readFileSync(path.join(directory, 'PreviewPrimitives.tsx'), 'utf8');
  assert.match(feed, /reducedMotion \|\| !foreground/);
  assert.match(feed, /setInterval\(\(\)=>setSpotlightMedia/);
  assert.match(feed, /sampleMediaIndex=\{spotlight\?\.id===product\.id \? spotlightMedia : 0\}/);
  assert.match(tile, /sampleMediaIndex = 0/);
});
test('Smart Paste is opt-in sample address assistance, not automatic geocoding', () => {
  const editor = fs.readFileSync(path.join(directory, 'PreviewAddressEditor.tsx'), 'utf8');
  assert.match(editor, /Clipboard\.getStringAsync\(\)/);
  assert.match(editor, /testID="preview-address-smart-paste"/);
  assert.match(editor, /Please verify the address and select a map pin/);
});

test('D8 media and sample campaign preserve pricing and existing product design',()=>{
 const model=load('previewStorefrontModel');
 for(const product of products){
  const end=model.previewCampaignEnd(product,1000);
  if((product.originalPrice??0)>product.price){
   assert.equal(end,7201000);
   assert.equal(model.previewCampaignEnd(product,2000),end);
   assert.equal(model.storeCampaignSeconds(end,end),0);
   assert.equal(model.storeCampaignSeconds(end,end+1000),0);
  }else assert.equal(end,null);
  assert.equal(model.previewRepeatPicks(product),Math.floor(Number(product.soldLabel.match(/^\d+/)[0])/8));
 }
 const pdp=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
 const media=fs.readFileSync(path.join(directory,'PreviewProductMediaExtras.tsx'),'utf8');
 assert.match(pdp,/preview-product-motion/);
 assert.match(pdp,/preview-product-try-on-entry/);
 assert.match(pdp,/<PreviewProductCampaign product=\{product\}/);
 assert.match(pdp,/<PreviewPopularity product=\{product\}/);
 assert.match(pdp,/goToImage\(index,false\)/);
 assert.match(media,/clearInterval\(timer\)/);
 assert.match(media,/MOTION PHOTOS/);
 assert.match(media,/No audio available/);
 assert.doesNotMatch(media,/Design preview|sample photos/);
 assert.doesNotMatch(pdp,/<PreviewPriceExplanation|<PreviewProductAttributes/);
 assert.doesNotMatch(media,/supabase|fetch\(|AsyncStorage/);
});

test('category rail exposes button-appropriate pressed state for native and browser acceptance',()=>{
 const screen=fs.readFileSync(path.join(directory,'PreviewStorefrontScreen.tsx'),'utf8');
 assert.match(screen,/testID=\{'preview-store-category-' \+ section\.title\} accessibilityRole="button" aria-pressed=\{selected\} accessibilityState=\{\{selected\}\}/);
 const browser=fs.readFileSync(path.join(root,'scripts/check-storefront-categories-browser.cjs'),'utf8');
 assert.match(browser,/getAttribute\('aria-pressed'\)/);
 assert.match(browser,/arrival-options-/);
 assert.match(browser,/message:preview-seller-/);
 assert.match(browser,/preview-store-state-offline/);
});

test('group-buy wallet requirement uses red only for the icon and retains muted text',()=>{
 const source=fs.readFileSync(path.join(directory,'PreviewWalletGroupBuy.tsx'),'utf8');
 const row=source.slice(source.indexOf('<View style={s.walletRequirement}>'),source.indexOf('</View>',source.indexOf('<View style={s.walletRequirement}>')));
 assert.match(row,/stroke=\{colors\.danger\}/);
 assert.match(row,/Wantiss wallet funds required/);
 assert.match(source,/walletOnly: \{[^}]*color: colors\.muted/);
 assert.match(row,/width=\{13\} height=\{13\}[^>]*strokeWidth=\{1\.4\}/);
});

test('seller chat preview requires explicit context submission and keeps replies deterministic', () => {
  const m = load('previewSellerChatModel');
  let session = m.createPreviewChatSession();
  const item = products[0], id = item.sellerId;
  assert.equal(m.getPreviewChatThread(session,id).messages.length,0);
  assert.equal(m.nextPreviewChatReply(session),null);
  session = m.updatePreviewChatSession(session,id,{type:'sendProduct',productId:item.id,now:1000});
  assert.equal(m.getPreviewChatThread(session,id).messages.length,1);
  assert.equal(m.nextPreviewChatReply(session),1700);
  assert.equal(m.advancePreviewChatReplies(session,1699),session);
  session = m.advancePreviewChatReplies(session,1700);
  assert.equal(m.getPreviewChatThread(session,id).unread,1);
  session = m.advancePreviewChatReplies(session,3100);
  assert.equal(m.getPreviewChatThread(session,id).unread,2);
  session = m.advancePreviewChatReplies(session,11600);
  assert.equal(m.getPreviewChatThread(session,id).unread,3);
  assert.equal(m.getPreviewChatThread(session,id).messages.length,4);
  assert.equal(m.nextPreviewChatReply(session),null);
  session = m.updatePreviewChatSession(session,id,{type:'read'});
  assert.equal(m.getPreviewChatThread(session,id).unread,0);
  assert.deepEqual(m.getPreviewChatThread(session,id).messages.map(message=>message.id),[1,2,3,4]);
});

test('seller chat draft, preferences, blocking, clearing and category settings are isolated', () => {
  const m=load('previewSellerChatModel');
  let session=m.createPreviewChatSession();
  const id='sample-seller-a', other='sample-seller-b';
  const act=(sellerId,action)=>{session=m.updatePreviewChatSession(session,sellerId,action);};
  act(id,{type:'draft',value:'Hello'});
  assert.equal(m.getPreviewChatThread(session,other).draft,'');
  act(id,{type:'sendText',value:'Hello',now:1000});
  act(id,{type:'sendText',value:'Hello',now:1000});
  assert.equal(m.getPreviewChatThread(session,id).messages.length,1);
  assert.equal(m.getPreviewChatThread(session,id).draft,'');
  act(id,{type:'toggle',key:'pinned'});
  act(id,{type:'toggle',key:'muted'});
  act(id,{type:'toggle',key:'marketing'});
  assert.equal(m.previewCategoryEnabled(session,id,'marketing'),false);
  assert.equal(m.previewCategoryEnabled(session,other,'marketing'),true);
  session=m.updatePreviewChatGlobal(session,{type:'toggle',key:'orders'});
  assert.equal(m.previewCategoryEnabled(session,other,'orders'),false);
  assert.equal(m.getPreviewChatThread(session,id).orders,true);
  session=m.updatePreviewChatGlobal(session,{type:'toggle',key:'orders'});
  assert.equal(m.previewCategoryEnabled(session,other,'orders'),true);
  act(id,{type:'toggle',key:'blocked'});
  assert.deepEqual(m.previewBlockedSellers(session),[id]);
  assert.equal(m.nextPreviewChatReply(session),null);
  act(id,{type:'sendSample',value:'Blocked example',now:2000});
  assert.equal(m.getPreviewChatThread(session,id).messages.length,1);
  act(id,{type:'toggle',key:'blocked'});
  assert.deepEqual(m.previewBlockedSellers(session),[]);
  act(id,{type:'clear'});
  assert.deepEqual(m.getPreviewChatThread(session,id).messages,[]);
  assert.equal(m.getPreviewChatThread(session,id).pinned,true);
  assert.equal(m.getPreviewChatThread(session,id).muted,true);
  assert.equal(m.getPreviewChatThread(session,id).sequence,1);
  session=m.updatePreviewChatGlobal(session,{type:'acknowledge'});
  assert.equal(session.announcementSeen,true);
  assert.equal(m.createPreviewChatSession().announcementSeen,false);
});

test('existing preview route stack retains seller chat across catalogue and purchase and resets it on scope change', () => {
  const m=load('previewSellerChatModel');
  const host=controllerHarness();
  let model=host.render();
  const item=products[0], id=item.sellerId;
  model.openProduct(item.id); model=host.render();
  const productKey=model.routes.at(-1).key;
  model.openChat(item.id); model=host.render();
  const chatKey=model.routes.at(-1).key;
  model.updateChat(id,{type:'draft',value:'Keep this draft'}); model=host.render();
  model.openShopProducts(id); model=host.render();
  assert.equal(model.routes.at(-1).shopPane,'catalog');
  model.pop(); model=host.render();
  assert.equal(model.routes.at(-1).key,chatKey);
  assert.equal(m.getPreviewChatThread(model.chatSession,id).draft,'Keep this draft');
  model.buy(item.id,model.selectionFor(item.id)); model=host.render();
  assert.equal(model.routes.at(-1).type,'purchase');
  model.pop(); model=host.render();
  assert.equal(model.routes.at(-1).key,chatKey);
  model.pop(); model=host.render();
  assert.equal(model.routes.at(-1).key,productKey);
  model.openShopChat(id); model=host.render();
  assert.equal(model.routes.at(-1).context,'shop');
  assert.equal(m.getPreviewChatThread(model.chatSession,id).draft,'Keep this draft');
  model=host.render('account-b:HT');
  assert.equal(model.routes.length,0);
  assert.equal(m.getPreviewChatThread(model.chatSession,id).draft,'');
});

test('recording-specific chat destinations and actions stay local', () => {
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  for(const action of ['camera','album','orders','products','priceProtection','ticket','payment','files','location','contact']){
    assert.ok(chat.includes("page:'"+action+"'"),action);
  }
  for(const screen of ['impression','card','media','sharedProducts','search']){
    assert.ok(settings.includes("case '"+screen+"'"),screen);
  }
  assert.match(chat,/pagingEnabled/);
  assert.match(chat,/usePreviewOverlayBack\(handleBack\)/);
  assert.match(chat,/onShop\(product\.sellerId\)/);
  assert.match(chat,/preview-chat-option-sheet/);
  assert.match(settings,/wantiss-preview:shop:/);
  assert.doesNotMatch(chat+settings,/\bsupabase\s*\.|\bfetch\s*\(|\bAsyncStorage\b/);
});

test('wishlists remain private by default and only intentional publication enables granting',()=>{
 const w=load('previewWishlistModel'),p=products[0],ctx={favorites:[p.id],names:['Birthday'],memberships:{[p.id]:['Birthday']}};
 let session=w.createWishSession(),own=w.wishLists(session,ctx)[0];
 assert.equal(own.settings.visibility,'private');
 assert.equal(w.canViewWishList(session,own,w.WISH_PEER),false);
 assert.ok(w.wishAvailability(session,own,p.id,w.WISH_PEER,100));
 session=w.updateWishSession(session,ctx,{type:'settings',listId:own.id,patch:{visibility:'public',gifting:true}});
 own=w.wishLists(session,ctx)[0];
 assert.equal(w.canViewWishList(session,own,w.WISH_PEER),true);
 assert.ok(w.wishAvailability(session,own,p.id,w.WISH_PEER,100),'recipient has not opted in');
 session=w.updateWishSession(session,ctx,{type:'privacy',patch:{acceptGifts:true,market:'PH'}});
 assert.equal(w.wishAvailability(session,own,p.id,w.WISH_PEER,100),null);
 assert.ok(w.wishAvailability(session,own,p.id,w.WISH_ME,100),'self gifting prohibited');
 session=w.updateWishSession(session,ctx,{type:'settings',listId:own.id,patch:{visibility:'unlisted'}});
 own=w.wishLists(session,ctx)[0];
 assert.equal(w.canViewWishList(session,own,w.WISH_PEER),false);
 assert.equal(w.canViewWishList(session,own,w.WISH_PEER,w.wishCode(own.id)),true);
 session=w.updateWishSession(session,ctx,{type:'privacy',patch:{blockPeer:true}});
 assert.equal(w.canViewWishList(session,own,w.WISH_PEER,w.wishCode(own.id)),false);
});
test('gift reservations, delivery counts, rejection and refund are local and idempotent',()=>{
 const w=load('previewWishlistModel'),p=products[0],ctx={favorites:[p.id],names:['Birthday','Home'],memberships:{[p.id]:['Birthday','Home']}};
 let session=w.createWishSession();
 const act=action=>session=w.updateWishSession(session,ctx,action);
 for(const name of ctx.names)act({type:'settings',listId:w.ownWishListId(name),patch:{visibility:'public',gifting:true}});
 act({type:'privacy',patch:{acceptGifts:true,market:'PH',allowMessages:false}});
 const listId=w.ownWishListId('Birthday'),begin={type:'begin',listId,productId:p.id,actor:w.WISH_PEER,now:100};
 act(begin);act({...begin,listId:w.ownWishListId('Home')});
 assert.equal(session.gifts.length,1);
 const giftId=session.gifts[0].id;
 assert.deepEqual(w.wishRecognition(session,w.WISH_ME),{received:0,granted:0});
 act({type:'pay',giftId,actor:w.WISH_ME,anonymous:false,message:'bad',now:101});
 assert.equal(session.gifts[0].status,'reserved');
 act({type:'pay',giftId,actor:w.WISH_PEER,anonymous:true,message:'hidden',now:102});
 assert.equal(session.gifts[0].status,'granted');assert.equal(session.gifts[0].message,'');assert.equal(session.gifts[0].anonymous,true);
 act({type:'pay',giftId,actor:w.WISH_PEER,anonymous:false,message:'again',now:103});assert.equal(session.gifts.length,1);
 act({type:'simulate',giftId,actor:w.WISH_PEER});assert.equal(session.gifts[0].status,'shipping');
 assert.equal(w.wishRecognition(session,w.WISH_ME).received,0);
 act({type:'simulate',giftId,actor:w.WISH_PEER});act({type:'simulate',giftId,actor:w.WISH_PEER});
 assert.equal(w.wishRecognition(session,w.WISH_ME).received,1);
 assert.equal(w.wishRecognition(session,w.WISH_PEER).granted,1);
 act({type:'refund',giftId,actor:w.WISH_PEER});
 assert.equal(w.wishRecognition(session,w.WISH_ME).received,0);
 act({...begin,now:200});const next=session.gifts.at(-1);
 act({type:'pay',giftId:next.id,actor:w.WISH_PEER,anonymous:false,message:'',now:next.expiresAt});
 assert.equal(session.gifts.at(-1).status,'cancelled');
 act({...begin,now:next.expiresAt+1});const last=session.gifts.at(-1);
 act({type:'privacy',patch:{market:'HT'}});
 act({type:'pay',giftId:last.id,actor:w.WISH_PEER,anonymous:false,message:'',now:next.expiresAt+2});
 assert.equal(session.gifts.at(-1).status,'cancelled','changed destination must revalidate before payment');
});
test('preview wishlist integrates the existing collection save state and resets on account/market change',()=>{
 const host=controllerHarness(),w=load('previewWishlistModel');let model=host.render(),p=products[0];
 model.toggleFavorite(p.id);model=host.render();model.assignFavoriteCollection('Gift ideas');model=host.render();
 assert.ok(model.favorites.includes(p.id));assert.deepEqual(model.favoriteCollections[p.id],['Gift ideas']);
 model.createWishCollection('Birthday',{description:'A party',visibility:'public',gifting:true});model=host.render();
 assert.equal(model.wishSession.settings[w.ownWishListId('Birthday')].visibility,'public');
 model.addWishMember(p.id,'Birthday');model=host.render();
 assert.ok(w.wishLists(model.wishSession,model.wishContext).find(list=>list.name==='Birthday').productIds.includes(p.id));
 model.openWishlists();model=host.render();assert.equal(model.routes.at(-1).type,'wishlists');
 model=host.render('account-b:HT');assert.equal(model.wishSession.gifts.length,0);assert.deepEqual(model.wishSession.settings,{});assert.equal(model.favorites.length,0);
 const ui=fs.readFileSync(path.join(directory,'PreviewWishlistScreen.tsx'),'utf8');
 assert.match(ui,/export function WishRecognitionIcons/);assert.match(ui,/accessibilityLabel=\{bubble\?item\.label:item\.label\+': '\+item\.value\}/);
 assert.match(ui,/direction==='Wanted'\?[\s\S]*?viewLists\(WISH_ME,WISH_ME\)\.map/);
 assert.doesNotMatch(ui,/Design preview|No real publishing/);
 assert.match(ui,/Simulate verified delivery/);
 assert.doesNotMatch(ui,/supabase|fetch\(|AsyncStorage/);
});


test('founder-approved review and Q&A visual lock: no search or side prompt, compact filter and consistent page headers', () => {
  const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
  const community=fs.readFileSync(path.join(directory,'PreviewReviewCommunity.tsx'),'utf8');
  const saved=fs.readFileSync(path.join(root,'src/screens/Main/mainSavedScreen.tsx'),'utf8');
  const notifications=fs.readFileSync(path.join(root,'src/screens/Main/mainNotificationsScreen.tsx'),'utf8');
  assert.doesNotMatch(sheet,/preview-review-search|preview-review-floating-questions|askFloat/);
  assert.match(sheet,/filterTrigger:\{width:32,height:32,/);
  assert.match(sheet,/testID="preview-review-open-all-filters"[^\n]*?<Svg width=\{17\} height=\{17\}[^\n]*?strokeWidth=\{1\.4\}/);
  assert.match(sheet,/testID="preview-review-question-banner"/);
  assert.match(sheet,/testID="preview-review-ask-buyers"[^>]*onPress=\{openCommunity\}/);
  for(const source of [saved,notifications,community]) assert.match(source,/header:\{height:100,paddingHorizontal:18/);
  assert.match(community,/headerTitle:\{fontSize:17,lineHeight:23,fontWeight:'600'/);
  assert.match(community,/headerInactive:\{fontSize:11,lineHeight:16,fontWeight:'400'/);
  assert.match(community,/testID=\{'preview-community-tab-'\+value\}[^\n]*?<Text numberOfLines=\{1\}/);
  assert.match(community,/tab:\{flexGrow:1,flexShrink:0,/);
  assert.match(community,/testID="preview-questions-contact-shop"[^>]*onPress=\{onContactShop\}/);
  assert.match(community,/header:\{height:100,paddingHorizontal:18,paddingBottom:12/);
  assert.match(community,/headerBack:\{width:38,height:38,marginRight:8/);
  assert.doesNotMatch(community,/paddingTop:insets\.top|top:insets\.top/);
  assert.match(community,/strokeWidth=\{1\.4\}/);
  assert.match(community,/QUICK_MENU_DOT_SIZES\.map/);
  assert.match(community,/customQuestionRow:\{flexDirection:'row'/);
  assert.match(community,/customQuestion:\{[^}]*minHeight:32/);
  assert.match(community,/contactShop:\{minHeight:32/);
  assert.match(community,/onPress=\{onAdd\}[^>]*><Text style=\{s\.white\}>Add to cart/);
  assert.match(community,/white:\{color:'#fff'/);
});


test('seller chat header separates shop name, thin three sliders and non-floating black Wantiss Quick Menu', () => {
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  const menu=fs.readFileSync(path.join(directory,'PreviewChatQuickMenu.tsx'),'utf8');
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  assert.match(chat,/onTitlePress=\{\(\)=>\{closeInputs\(\);onShop\(product\.sellerId\);\}\}/);
  assert.match(settings,/testID="preview-chat-open-shop"[\s\S]*?onPress=\{onTitlePress\}/);
  const sliders=chat.split('testID="preview-chat-info"')[1].split('</Pressable>')[0];
  assert.match(sliders,/onPress=\{\(\)=>\{hideKeyboard\(\);setSettingsMenu\(true\);\}\} onLongPress=\{\(\)=>openPage\('states'\)\}/);
  assert.match(sliders,/<Svg width=\{22\} height=\{22\} viewBox="0 0 24 24" fill="none"/);
  assert.match(sliders,/strokeWidth=\{1\.25\} strokeLinecap="round" strokeLinejoin="round"/);
  assert.match(sliders,/<Path d="M3 5h10m4 0h4M3 12h3m4 0h11M3 19h7m4 0h7"/);
  assert.match(sliders,/<Rect x=\{13\} y=\{2\.5\} width=\{4\} height=\{5\} rx=\{1\.2\}/);
  assert.match(sliders,/<Rect x=\{6\} y=\{9\.5\}/);
  assert.match(sliders,/<Rect x=\{10\} y=\{16\.5\}/);
  assert.match(settings,/testID="preview-chat-quick-menu"[\s\S]*?onPress=\{onQuickMenu\}/);
  assert.match(settings,/QUICK_MENU_DOT_SIZES\.map\(size =>/);
  assert.match(settings,/width:size,height:size,borderRadius:size\/2/);
  assert.match(settings,/headerDots:\{width:49,height:42,borderRadius:22,backgroundColor:'transparent',flexDirection:'row'/);
  assert.match(settings,/width:size,height:size,borderRadius:size\/2,backgroundColor:'#000'/);
  assert.match(chat,/onQuickMenu=\{openQuickMenu\}/);
  assert.match(chat,/const openQuickMenu=\(\)=>\{closeInputs\(\);setSettingsMenu\(false\);setQuickMenu\('menu'\);\}/);
  assert.match(chat,/<PreviewChatQuickMenu page=\{quickMenu\}/);
  assert.doesNotMatch(chat+settings,/<FloatingQuickMenuButton|name="more-horizontal"|name="storefront-outline"|<ChatOverflowButton/);
  assert.match(menu,/primaryQuickActions\.map/);
  assert.match(menu,/secondaryQuickActions\.map/);
  assert.match(menu,/<ThinMenuIcon/);
  assert.match(menu,/accessibilityLabel="Cancel"/);
  assert.match(journey,/onShop=\{model\.openShopProducts\} onProduct=\{model\.openProduct\}/);
  assert.match(journey,/onExitHome=\{model\.close\} onOpenSaved=\{model\.openWishlists\} onOpenSellerChat=\{model\.openShopChat\}/);
});


test('WT-TAOBAO-002 question search and refresh use deterministic local data',()=>{
 const m=load('previewReviewCommunityModel'), enrichment=load('previewProductEnrichment');
 for(const product of products){
   const groups=m.communitySuggestionGroups(product.category,enrichment.previewSuggestedQuestions(product));
   assert.ok(groups.length>=3);
   assert.ok(groups.every(group=>group.length===3));
   assert.equal(new Set(groups.flat()).size,groups.flat().length);
 }
 const rows=[{question:'How is the quality?',answer:'Sample reply'},{question:'Does it fit?',answer:'True to size'}];
 assert.deepEqual(m.searchCommunityQuestions(rows,' '),[]);
 assert.deepEqual(m.searchCommunityQuestions(rows,' QUALITY '),[rows[0]]);
 assert.deepEqual(m.searchCommunityQuestions(rows,'true to size'),[rows[1]]);
 assert.deepEqual(m.searchCommunityQuestions(rows,'unknown'),[]);
 assert.deepEqual(m.PERSONAL_REVIEW_TABS,['To review','Follow-up','Reviewed']);
 assert.equal(new Set(Object.values(m.PERSONAL_REVIEW_EMPTY)).size,3);
 assert.notDeepEqual(m.COMMUNITY_POLICY_SECTIONS,m.REVIEW_POLICY_SECTIONS);
});

test('WT-TAOBAO-002 preserves the product route when opening the associated product or saved products',()=>{
 const host=controllerHarness();let model=host.render(),product=products[0];
 model.openProduct(product.id);model=host.render();
 const parent=model.routes.at(-1);
 model.openProduct(product.id);model=host.render();
 assert.equal(model.routes.length,2);
 assert.notEqual(model.routes.at(-1).key,parent.key);
 model.pop();model=host.render();assert.equal(model.routes.at(-1).key,parent.key);
 model.openSavedProducts();model=host.render();
 assert.equal(model.routes.at(-1).type,'wishlists');
 assert.equal(model.routes.at(-1).initialPane,'saved');
 model.pop();model=host.render();assert.equal(model.routes.at(-1).key,parent.key);
});

test('WT-TAOBAO-002 reference routes are distinct and retain approved presentation locks',()=>{
 const ui=fs.readFileSync(path.join(directory,'PreviewReviewCommunity.tsx'),'utf8');
 const product=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
 const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
 const sheet=fs.readFileSync(path.join(directory,'PreviewProductDisclosureSheet.tsx'),'utf8');
 const wishlist=fs.readFileSync(path.join(directory,'PreviewWishlistScreen.tsx'),'utf8');
 assert.match(ui,/preview-community-inline-search/);
 assert.match(ui,/autoFocus=\{route==='questions'\}/);
 assert.match(ui,/\(submittedQuery\?searchResults:rows\)\.map\(questionRow\)/);
 assert.match(ui,/if\(searchOpen\)\{setSearchOpen\(false\);setQuery\(''\);setSubmittedQuery\(''\);return true;\}/);
 assert.doesNotMatch(ui,/preview-community-search-screen|setRoute\('search'\)/);
 assert.match(ui,/onSubmitEditing=\{submitSearch\}/);
 assert.match(ui,/setSubmittedQuery\(query\.trim\(\)\)/);
 assert.match(ui,/preview-personal-review-stats/);
 assert.match(ui,/PERSONAL_REVIEW_TABS\.map/);
 assert.match(ui,/PERSONAL_REVIEW_EMPTY\[reviewTab\]/);
 assert.match(ui,/openRules\('personal',accountMode==='reviews'\?'review':'community'\)/);
 assert.match(ui,/testID="preview-community-direct-rules" accessibilityRole="button" onPress=\{\(\)=>openRules\('questions'\)\}/);
 assert.match(ui,/accessibilityLabel="About buyer questions" onPress=\{\(\)=>openRules\('questions'\)\}/);
 assert.doesNotMatch(ui,/preview-community-trust|setTrust\(/);
 assert.match(ui,/preview-review-rules-screen/);
 assert.match(ui,/preview-community-expand-/);
 assert.match(ui,/author:'merchant'/);
 assert.match(ui,/MENU\.slice\(0,5\),MENU\.slice\(5,10\)/);
 assert.match(ui,/\['Saved','heart'\]/);
 assert.match(ui,/onNavigate\('Product'\)/);
 assert.match(product,/if\(action==='Product'\)\{actions\.onProduct\(product\.id\);return true;\}/);
 assert.match(product,/if\(action==='Saved'&&actions\.onSaved\)\{actions\.onSaved\(\);return true;\}/);
 assert.match(journey,/onSaved: model\.openSavedProducts/);
 assert.match(wishlist,/useState<Pane\[\]>\(\[initialPane\]\)/);
 assert.match(sheet,/onContactShop=\{onContactShop\}/);
 assert.doesNotMatch(sheet,/preview-review-search|preview-review-floating-questions/);
 assert.doesNotMatch(ui,/supabase|AsyncStorage|\bfetch\s*\(/i);
});


test('shop rating requires one sent message from each side and remains a single anchored inline card',()=>{
  const m=load('previewSellerChatModel');
  let session=m.createPreviewChatSession();
  const id=products[0].sellerId, other='unrelated-sample-seller';
  const thread=()=>m.getPreviewChatThread(session,id);
  const act=action=>{session=m.updatePreviewChatSession(session,id,action);};
  assert.equal(m.canRatePreviewShop(thread()),false);
  act({type:'requestShopRating',now:0});
  assert.equal(thread().shopRating,null);
  act({type:'draft',value:'Hello'});
  assert.equal(m.canRatePreviewShop(thread()),false);
  act({type:'sendText',value:'Hello',now:1000});
  assert.equal(m.canRatePreviewShop(thread()),false);
  act({type:'requestShopRating',now:1100});
  assert.equal(thread().shopRating,null);
  session=m.advancePreviewChatReplies(session,1700);
  assert.equal(m.canRatePreviewShop(thread()),true);
  assert.equal(m.canRatePreviewShop({...thread(),messages:thread().messages.filter(message=>message.from==='seller')}),false);
  act({type:'rateShop',value:5});
  assert.equal(thread().shopRating,null);
  act({type:'requestShopRating',now:1800});
  assert.deepEqual(thread().shopRating,{afterMessageId:2,requestedAt:1800,value:null});
  act({type:'requestShopRating',now:1900});
  assert.equal(thread().shopRating.requestedAt,1800);
  session=m.advancePreviewChatReplies(session,3100);
  assert.equal(thread().messages.length,3);
  assert.equal(thread().shopRating.afterMessageId,2);
  act({type:'rateShop',value:6});
  assert.equal(thread().shopRating.value,null);
  act({type:'toggle',key:'blocked'});
  assert.equal(m.canRatePreviewShop(thread()),false);
  act({type:'rateShop',value:5});
  assert.equal(thread().shopRating.value,null);
  act({type:'toggle',key:'blocked'});
  act({type:'rateShop',value:4});
  act({type:'rateShop',value:5});
  assert.equal(thread().shopRating.value,4);
  assert.equal(thread().messages.length,3);
  assert.equal(m.getPreviewChatThread(session,other).shopRating,null);
  act({type:'clear'});
  assert.equal(thread().shopRating,null);
  assert.equal(m.canRatePreviewShop(thread()),false);
});

test('sent product context qualifies for shop rating only after the merchant replies',()=>{
  const m=load('previewSellerChatModel'),item=products[0],id=item.sellerId;
  let session=m.createPreviewChatSession();
  session=m.updatePreviewChatSession(session,id,{type:'sendProduct',productId:item.id,now:1000});
  assert.equal(m.canRatePreviewShop(m.getPreviewChatThread(session,id)),false);
  session=m.advancePreviewChatReplies(session,1700);
  assert.equal(m.canRatePreviewShop(m.getPreviewChatThread(session,id)),true);
});

test('Rate shop stays within the scrollable timeline and has five thin expressive faces, without Self-service',()=>{
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  assert.match(chat,/const rateShopAvailable=canRatePreviewShop\(thread\)/);
  assert.match(chat,/regular&&rateShopAvailable&&canCompose/);
  assert.match(chat,/accessibilityLabel="Rate shop" onPress=\{requestShopRating\}/);
  assert.match(chat,/thread\.shopRating\?\.afterMessageId===message\.id/);
  assert.match(chat,/<InlineShopRating rating=\{thread\.shopRating\}/);
  assert.match(chat,/type:'rateShop',value/);
  assert.match(chat,/shopRatingChoices\.map/);
  assert.match(chat,/ratingChoices:\{flexDirection:'row'/);
  assert.match(chat,/strokeWidth=\{1\.25\}/);
  for(const label of ['Very unhappy','Unhappy','Neutral','Happy','Very happy'])assert.ok(chat.includes("label:'"+label+"'"));
  assert.doesNotMatch(chat+settings,/selfService|Self-service|openPage\('rate'\)|case 'rate':|Submit sample rating/);
});


test('chat composer keeps voice and emoji panels inline, with thin icons and separate attachment destinations',()=>{
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  const extras=fs.readFileSync(path.join(directory,'PreviewChatComposerExtras.tsx'),'utf8');
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  assert.match(chat,/toggleSurface\('voice'\)/);
  assert.match(chat,/toggleSurface\('emoji'\)/);
  assert.match(chat,/surface==='voice'\?[\s\S]*?<VoiceComposer/);
  assert.match(chat,/surface==='emoji'\?[\s\S]*?<EmojiComposer/);
  assert.match(chat,/hideKeyboard\(\);setPanel\(false\);setSurface\(next\)/);
  assert.match(chat,/if\(surface\)\{setSurface\(null\);return true;\}/);
  assert.match(chat,/if\(attachments.length\)\{closeAttachment\(\);return true;\}/);
  assert.match(chat,/onOpen=\{openAttachment\} page=\{panelPage\}/);
  assert.match(chat,/onPress=\{\(\)=>\{if\(canCompose\)openAttachment\('products'\);\}\}/);
  assert.match(extras,/strokeWidth=\{1\.25\}/);
  assert.match(extras,/PRODUCT_SHARE_TABS=\['Browse','Cart','Saved','Purchased'\]/);
  assert.match(extras,/tab==='Cart'\?ids\(cart.map\(line=>line.productId\)\)/);
  assert.match(extras,/tab==='Saved'\?ids\(savedIds\)/);
  assert.match(extras,/sheetPages:readonly ChatAttachmentPage\[\]=\['products','orders','payment','contact','camera','album','emojiAdd'\]/);
  assert.match(extras,/onPressIn=/);
  assert.match(extras,/onPressOut=\{finish\}/);
  assert.match(extras,/preview-chat-location-map/);
  assert.match(extras,/PanResponder.create/);
  assert.match(extras,/friends=\{SAMPLE_WANTISS_FRIENDS\}/);
  assert.doesNotMatch(extras,/PROFILE_TYPES=/);
  assert.match(extras,/No orders eligible for payment/);
  assert.match(journey,/recentProductIds=\{model.recentProductIds\} cart=\{model.cart\} savedIds=\{model.favorites\}/);
  assert.doesNotMatch(settings,/case 'emoji':|case 'voice':|case 'products':/);
  assert.doesNotMatch(chat+extras,/\bfetch\s*\(|\bsupabase\s*\.|\bAsyncStorage\b/);
});

test('shared product selection is snapshotted and recall preserves chronological rating anchor',()=>{
  const m=load('previewSellerChatModel'),item=products[0],sellerId=item.sellerId;
  let session=m.createPreviewChatSession();
  const selection=types.initialPreviewSelection(item);
  const expected=JSON.parse(JSON.stringify(selection));
  session=m.updatePreviewChatSession(session,sellerId,{type:'sendProduct',productId:item.id,selection,now:1000});
  selection.quantity=9;
  selection.options.sample='changed';
  const thread=()=>m.getPreviewChatThread(session,sellerId);
  assert.deepEqual(thread().messages[0].selection,expected);
  session=m.advancePreviewChatReplies(session,1700);
  session=m.updatePreviewChatSession(session,sellerId,{type:'requestShopRating',now:1800});
  const anchor=thread().shopRating.afterMessageId;
  session=m.updatePreviewChatSession(session,sellerId,{type:'recall',id:1});
  assert.equal(thread().messages[0].kind,'recalled');
  assert.equal(thread().messages[0].id,1);
  assert.equal(thread().shopRating.afterMessageId,anchor);
  const before=session;
  session=m.updatePreviewChatSession(session,sellerId,{type:'recall',id:2});
  assert.equal(session,before);
});

test('chat Browse uses scoped recent product history rather than search-query history',()=>{
  const host=controllerHarness();let model=host.render();
  const first=products[0],second=products[1];
  model.openProduct(first.id);model=host.render();
  model.openProduct(second.id);model=host.render();
  model.openProduct(first.id);model=host.render();
  assert.deepEqual(model.recentProductIds,[first.id,second.id]);
  assert.deepEqual(model.history,[]);
  model=host.render('account-other:PH');
  assert.deepEqual(model.recentProductIds,[]);
});


test('conversation sharing permits known Wantiss routes and rejects external or forged content',()=>{
  const policy=load('../../../../shared/messaging/conversationSharing');
  const internal=['wantiss://goodies/product/abc-1','wantiss://goodies/store/store_2','wantiss://goodies/group?code=ABC12345','wantiss://help-pay/00000000-0000-0000-0000-000000000001'];
  for(const link of internal){
    assert.equal(policy.isWantissLink(link),true,link);
    assert.equal(policy.canShareConversationText('Take a look '+link),true,link);
  }
  for(const link of ['https://example.com/a','http://example.com','www.example.com','example.com','127.0.0.1:8080','ftp://example.com','other://goodies/product/abc','wantiss://example.com','wantiss://goodies/product/abc?redirect=https://example.com','[wantiss-attachment-v1]{}']){
    assert.equal(policy.canShareConversationText(link),false,link);
  }
  assert.equal(policy.canShareConversationText('Hello, how much is this?'),true);
  assert.deepEqual(policy.conversationLinks(internal[0]+' https://example.com '+internal[0]),[internal[0]]);
  const messages=[
    {id:'old',conversation_id:'a',created_at:'2026-12-07T01:00:00Z'},
    {id:'new',conversation_id:'a',created_at:'2026-12-08T01:00:00Z'},
    {id:'other',conversation_id:'b',created_at:'2026-12-08T01:00:00Z'}
  ];
  assert.deepEqual(policy.scopedConversationMessages(messages,'a','2026-12-07T01:00:00Z').map(m=>m.id),['new']);
});

test('preview conversations preserve rejected drafts and scope sent media and friend cards',()=>{
  const m=load('previewSellerChatModel');
  const friends=load('../../../../shared/messaging/conversationContacts');
  let session=m.createPreviewChatSession();
  const send=(action)=>{session=m.updatePreviewChatSession(session,'seller-a',action);};
  send({type:'draft',value:'https://example.com'});
  send({type:'sendText',value:'https://example.com',now:10});
  assert.equal(m.getPreviewChatThread(session,'seller-a').messages.length,0);
  assert.equal(m.getPreviewChatThread(session,'seller-a').draft,'https://example.com');
  send({type:'draft',value:'wantiss://goodies/product/example'});
  send({type:'sendText',value:'wantiss://goodies/product/example',now:11});
  send({type:'sendSample',value:'Sample photo',media:{kind:'photo',title:'Sample photo',source:1},now:12});
  send({type:'sendSample',value:'Sample file',media:{kind:'file',title:'Sample file'},now:13});
  send({type:'sendContact',contactId:'not-a-friend',now:14});
  send({type:'sendContact',contactId:friends.SAMPLE_WANTISS_FRIENDS[0].id,now:15});
  const thread=m.getPreviewChatThread(session,'seller-a');
  assert.equal(thread.messages.length,4);
  assert.equal(thread.messages[1].media.kind,'photo');
  assert.equal(thread.messages[2].media.kind,'file');
  assert.equal(thread.messages[3].kind,'contact');
  assert.equal(m.getPreviewChatThread(session,'seller-b').messages.length,0);
  send({type:'clear'});
  assert.equal(m.getPreviewChatThread(session,'seller-a').messages.length,0);
  assert.deepEqual(friends.acceptedFriendIds([
    {requester_id:'me',recipient_id:'accepted',status:'accepted'},
    {requester_id:'pending',recipient_id:'me',status:'pending'},
    {requester_id:'other',recipient_id:'stranger',status:'accepted'},
    {requester_id:'accepted',recipient_id:'me',status:'accepted'}
  ],'me'),['accepted']);
});

test('both conversations use the black settings dropdown, gallery and independent quick menu',()=>{
  const main=fs.readFileSync(path.join(root,'src/screens/Main/mainMessagesScreen.tsx'),'utf8');
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  const gallery=fs.readFileSync(path.join(root,'src/shared/messaging/ConversationSettingsContent.tsx'),'utf8');
  const dropdown=fs.readFileSync(path.join(root,'src/shared/messaging/ConversationSettingsDropdown.tsx'),'utf8');
  for(const screen of [main,chat])assert.match(screen,/<ConversationSettingsDropdown/);
  for(const screen of [main,settings])assert.match(screen,/<ConversationGallery/);
  assert.doesNotMatch(main+settings,/<ConversationActionRow|conversation-bottom-settings/);
  assert.doesNotMatch(settings,/case 'info':|case 'rating':|case 'global':|Choose which types of messages to receive/);
  for(const label of ['Shared products','Shared media','Pin conversation','Mute conversation','Clear chat history','Block contact','Add to blacklist'])assert.ok(dropdown.includes(label),label);
  assert.ok(dropdown.indexOf("key:'clear'")<dropdown.indexOf("key:'block'"));
  assert.match(dropdown,/strokeWidth=\{1\.25\}/);
  assert.match(dropdown,/fontWeight:'400'/);
  assert.match(main,/scopedConversationMessages/);
  assert.match(main,/main-conversation-quick-menu/);
  assert.match(main,/canShareConversationText/);
  for(const label of ['Photos','Videos','Files','Links'])assert.ok(gallery.includes(label),label);
});

test('seller rating and online status share one row without a performance shortcut',()=>{
  const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
  const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
  assert.match(settings,/shopSubtitle:\{flexDirection:'row',alignItems:'center',flexWrap:'nowrap'/);
  assert.match(settings,/<ChatStars rating=\{rating\} compact=\{compact\}/);
  assert.match(settings,/<ConversationPresence online=\{online\} label=\{label\} preview showPreviewLabel=\{false\}/);
  assert.match(chat,/subtitle=\{<ShopConversationSubtitle rating=\{rating\}/);
  assert.doesNotMatch(chat+settings,/preview-chat-impression|onImpression/);
});

test('shop performance is reached only through product-page shop metrics and retains the source route',()=>{
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  const storefront=fs.readFileSync(path.join(directory,'PreviewStorefrontScreen.tsx'),'utf8');
  const product=fs.readFileSync(path.join(directory,'PreviewProductScreen.tsx'),'utf8');
  assert.equal((product.match(/actions\.onShopImpression\?\.\(product\.sellerId\)/g)||[]).length,3);
  assert.match(journey,/case 'shopImpression':/);
  assert.match(journey,/actions=\{\{\.\.\.actions,onShopImpression:model\.openShopImpression\}\}/);
  assert.doesNotMatch(storefront,/onImpression|onShopImpression|preview-store-impression/);
  const host=controllerHarness();let model=host.render();
  const item=products[0];
  model.openProduct(item.id);model=host.render();
  const source=model.routes.at(-1);
  model.openShopImpression(item.sellerId);model=host.render();
  assert.equal(model.routes.at(-1).type,'shopImpression');
  assert.equal(model.routes.at(-1).sellerId,item.sellerId);
  assert.equal(model.routes.at(-2).key,source.key);
  model.pop();model=host.render();
  assert.equal(model.routes.at(-1).key,source.key);
  model.openShopImpression('unknown-seller');model=host.render();
  assert.equal(model.routes.at(-1).key,source.key);
});


test('centralized shop message settings share preview state across Home remounts, preserve category overrides and isolate account/market scope',()=>{
 const m=load('previewSellerChatModel'),prefs=load('previewShopNotificationPreferences');
 const scope='account-a:PH',id=products[0].sellerId,other=products.find(item=>item.sellerId!==id).sellerId;
 let shared=prefs.createScopedPreviewShopMessaging(scope);
 const dispatch=action=>{shared=prefs.reduceScopedPreviewShopMessaging(shared,scope,action);};
 const bridge=()=>({session:shared.session,dispatch});
 let host=controllerHarness(scope,bridge),model=host.render();
 model.updateChat(id,{type:'draft',value:'Hello shop'});model=host.render();
 model.updateChat(id,{type:'sendText',value:'Hello shop',now:1000});model=host.render();
 // The Me screen uses the exact same dispatcher, independently of Home mounting.
 dispatch({type:'global',action:{type:'toggle',key:'receiveInApp'}});
 dispatch({type:'global',action:{type:'toggle',key:'orders'}});
 dispatch({type:'seller',sellerId:id,action:{type:'toggle',key:'marketing'}});
 dispatch({type:'seller',sellerId:id,action:{type:'toggle',key:'blocked'}});
 assert.deepEqual(m.previewBlockedSellers(shared.session),[id]);
 assert.equal(m.previewCategoryEnabled(shared.session,other,'orders'),false);
 assert.equal(m.getPreviewChatThread(shared.session,id).marketing,false);
 host=controllerHarness(scope,bridge);model=host.render();
 assert.equal(model.chatSession.receiveInApp,false);
 assert.equal(model.chatSession.orders,false);
 assert.equal(m.getPreviewChatThread(model.chatSession,id).blocked,true);
 assert.equal(m.getPreviewChatThread(model.chatSession,id).messages.length,1);
 dispatch({type:'seller',sellerId:id,action:{type:'toggle',key:'blocked'}});
 dispatch({type:'global',action:{type:'toggle',key:'receiveInApp'}});
 dispatch({type:'global',action:{type:'toggle',key:'orders'}});
 assert.equal(m.previewCategoryEnabled(shared.session,id,'marketing'),false);
 assert.equal(m.previewCategoryEnabled(shared.session,other,'marketing'),true);
 model=host.render();model.toggleEnabled();model=host.render();
 assert.equal(m.getPreviewChatThread(model.chatSession,id).messages.length,0);
 assert.equal(m.getPreviewChatThread(model.chatSession,id).marketing,false);
 const fresh=prefs.effectivePreviewShopMessaging(shared,'account-b:HT');
 assert.equal(m.getPreviewChatThread(fresh,id).marketing,true);
 assert.deepEqual(fresh.threads,{});
 const next=prefs.createScopedPreviewShopMessaging('account-b:HT');
 assert.equal(prefs.reduceScopedPreviewShopMessaging(next,scope,{type:'global',action:{type:'toggle',key:'orders'}}),next);
});

test('shop message management is accessible in Me Notifications only and stays design-only',()=>{
 const detail=fs.readFileSync(path.join(root,'src/screens/Main/mainSettingsDetailScreen.tsx'),'utf8');
 const screen=fs.readFileSync(path.join(directory,'PreviewShopMessageSettings.tsx'),'utf8');
 const app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');
 const chat=fs.readFileSync(path.join(directory,'PreviewSellerChatScreen.tsx'),'utf8');
 const settings=fs.readFileSync(path.join(directory,'PreviewSellerChatSettings.tsx'),'utf8');
 assert.match(detail,/testID="settings-shop-messages"/);
 assert.match(detail,/screen==='notifications'&&shopMessagesOpen/);
 assert.match(detail,/<PreviewShopMessageSettings bridge=\{shopMessaging\}/);
 for(const id of ['shop-messages-receive','shop-messages-orders','shop-messages-marketing','shop-messages-manage-orders','shop-messages-manage-marketing','shop-messages-blacklist'])assert.ok(screen.includes(id),id);
 assert.match(screen,/previewCategoryEnabled/);
 assert.match(screen,/previewBlockedSellers/);
 assert.doesNotMatch(screen,/Design preview|Local preferences only/);
 assert.doesNotMatch(screen,/\bsupabase\s*\.|\bAsyncStorage\b|\bfetch\s*\(/);
 assert.doesNotMatch(chat+settings,/shop-messages-manage|preview-chat-global-orders|preview-chat-global-marketing|Manage all shop customer-service messages/);
 assert.match(app,/<PreviewShopMessagingContext.Provider value=\{shopMessagingScope\?shopMessaging:undefined\}><HomeScreen/);
 assert.match(app,/<SettingsDetailScreen shopMessaging=\{shopMessagingScope\?shopMessaging:undefined\}/);
});


// WTX-TB-001 — purchase recording acceptance and founder-approved design guard.
test('WTX-TB-001 cart draft survives dismissal, direct buy starts at one, and commit returns to the original product', () => {
  const host=controllerHarness();
  let model=host.render();
  const product=products.find(row=>row.options.some(option=>option.values.length>1));
  const original=types.initialPreviewSelection(product);
  model.openProduct(product.id); model=host.render();
  const productKey=model.routes.at(-1).key;
  model.configureCart(product.id,original); model=host.render();
  const cartDraft=model.routes.at(-1);
  assert.equal(cartDraft.intent,'cart');
  const three={...original,quantity:3};
  model.rememberCartDraft(cartDraft.draftKey,three);
  model.pop(); model=host.render();
  assert.equal(model.routes.at(-1).key,productKey);
  assert.equal(model.cart.length,0);
  model.buy(product.id,three); model=host.render();
  assert.equal(model.routes.at(-1).intent,'buy');
  assert.equal(model.routes.at(-1).selection.quantity,1);
  model.pop(); model=host.render();
  model.configureCart(product.id,original); model=host.render();
  assert.deepEqual(model.routes.at(-1).selection,three);
  model.commitConfiguredCart(product.id,three); model=host.render();
  assert.equal(model.routes.at(-1).key,productKey);
  assert.equal(model.cart.length,1);
  assert.equal(model.cart[0].quantity,3);
  assert.equal(model.cart[0].pricing,'recording');
  assert.equal(state.previewCartLineCents(product,model.cart[0]),state.previewPurchaseLineCents(product,three.options,3));
  assert.equal(model.selectionFor(product.id,productKey).quantity,1);
  model=host.render('another-account:HT');
  assert.equal(model.cart.length,0);
  model.configureCart(product.id,original); model=host.render();
  assert.equal(model.routes.at(-1).selection.quantity,1);
});
test('WTX-TB-001 illustrative quote is deterministic and old preview lines retain existing pricing',()=>{
  const product=products.find(row=>row.options.some(option=>/size/i.test(option.label)&&option.values.length>1));
  assert.ok(product);
  const base=types.initialPreviewSelection(product);
  const option=product.options.find(row=>/size/i.test(row.label)&&row.values.length>1);
  const next={...base.options,[option.id]:option.values[1]};
  const unit=state.previewPurchaseUnitCents(product,base.options);
  assert.equal(state.previewPurchaseLineCents(product,base.options,1),unit);
  assert.equal(state.previewPurchaseLineCents(product,base.options,3),unit*3-Math.round(unit*3*.05));
  assert.ok(state.previewPurchaseUnitCents(product,next)>unit);
  const old=state.addPreviewCartLine([],product,{...base,quantity:3})[0];
  assert.equal(state.previewCartLineCents(product,old),Math.round(product.price*100)*3);
});
test('WTX-TB-001 purchase sheet uses nested local overlays, draft add-ons, thin icons and safe sample payment',()=>{
  const sheet=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
  const journey=fs.readFileSync(path.join(directory,'HomePreviewJourney.tsx'),'utf8');
  for(const id of ['preview-purchase-grid-toggle','preview-purchase-address-open','preview-purchase-note','preview-purchase-remark-draft','preview-purchase-addons-open','preview-purchase-addons-confirm','preview-purchase-friend','preview-purchase-quick-menu']) assert.ok(sheet.includes(id),id);
  assert.match(sheet,/strokeWidth=\{1\.25\}/);
  assert.match(sheet,/const hair=0\.5/);
  assert.match(sheet,/setAddonDraft\(\[\.\.\.addonIds\]\)/);
  assert.match(sheet,/setAddonIds\(\[\.\.\.addonDraft\]\)/);
  assert.match(sheet,/maxLength=\{200\}/);
  assert.match(sheet,/quantity:id===visual\?\.id\?1:previous\.quantity/);
  assert.match(sheet,/productVoucherQuote\(product,allSelections,voucherChoice\)/);
  assert.match(sheet,/PreviewChatQuickMenu/);
  assert.match(sheet,/canConfirmDemoDelivery/);
  assert.match(journey,/model\.commitConfiguredCart/);
  assert.doesNotMatch(sheet,/\bsupabase\b|\bfetch\s*\(|\bLinking\.openURL\b|\.rpc\(|\.insert\(|\.update\(/i);
});
test('WTX-TB-001 previously approved General surfaces remain locked at the pre-purchase baseline',()=>{
  const {createHash}=require('node:crypto');
  // Git blob hashes, not commit hashes. A deliberate founder-approved change
  // must explicitly update its corresponding baseline and decision record.
  const baseline={
    'src/screens/Main/mainHomeScreen.tsx':'186a2af181fc61dad2e026542553d05ae09789a4',
    'src/screens/Main/home/discovery/PreviewProductDisclosureSheet.tsx':'0ec21bf5e6bb5a294e8f60540416537fb4ce35b6',
    'src/screens/Main/home/discovery/PreviewWalletGroupBuy.tsx':'38f8fc179c9f381f9adcd84ca2260923dfab7a84',
    'src/screens/Main/home/discovery/PreviewWishlistScreen.tsx':'0793ec86f431171b1cde3a596ebecfbe347ec9f0',
    'src/screens/Main/home/discovery/PreviewStorefrontScreen.tsx':'11719d359e0bd1d56fb5f9c38e90c5afcb703bcf',
    'src/screens/Main/home/discovery/PreviewSellerChatScreen.tsx':'5782d1e1c124b30af46b69a9c49af31c001f3143',
    'src/screens/Main/home/discovery/PreviewMediaScreens.tsx':'bfd91bc7bcd95e80dd4447152320c10b2614e65f',
    'src/screens/Main/home/discovery/PreviewChatQuickMenu.tsx':'33155a3a2471863227767d6f347955daa8cc34c2', // Addendum 01, WTX-DEC-0006.
  };
  for(const [file,expected] of Object.entries(baseline)){
    let bytes=fs.readFileSync(path.join(root,file));
    if(file==='src/screens/Main/mainHomeScreen.tsx'){
      const approved=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8')).authorizedIntegration.find(entry=>entry.path===file);
      bytes=Buffer.from(restoreProtectedSurface(file,bytes.toString('utf8')));
      assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),approved.after,'Exact founder-authorized WTX-TB-003 host integration');
      continue;
    }
    // WTX-TB-002 authorizes only a host navigation prop on Home. Strip exactly
    // that wiring before comparing the protected visual source to its old blob.
    if(file==='src/screens/Main/mainHomeScreen.tsx'){
      const original='<HomePreviewJourney model={preview}/>';
      const wired='<HomePreviewJourney model={preview} cartHost={{onMessages:onMessagesPress,onMe:onMePress}}/>';
      const source=bytes.toString('utf8');
      assert.ok(source.includes(wired),'Cart host must use the existing navigation callbacks');
      assert.equal(source.split(wired).length,2);
      bytes=Buffer.from(source.replace(wired,original),'utf8');
    }
    bytes=Buffer.from(restoreMainAppearance(file,bytes.toString('utf8')),'utf8');
    const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    assert.equal(actual,expected,'Protected design changed without explicit baseline review: '+file);
  }
});


test('WTX-TB-001 founder correction: Pay for Me follows approved Wantiss full-page header and light styling',()=>{
  const sheet=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
  const community=fs.readFileSync(path.join(directory,'PreviewReviewCommunity.tsx'),'utf8');
  assert.doesNotMatch(sheet,/Buyer protection|Secure checkout/);
  assert.match(sheet,/topLine:\{height:36,flexDirection:'row',alignItems:'center',justifyContent:'flex-end'/);
  const topLine=sheet.match(/<View style=\{s\.topLine\}>(.*?)<\/View>/s)?.[1];
  assert.ok(topLine);
  assert.doesNotMatch(topLine,/<Copy|<Text/);
  const friend=sheet.slice(sheet.indexOf('const friendView='),sheet.indexOf('<View style={s.friendAmount}>'));
  assert.doesNotMatch(friend,/paddingTop:insets\.top/);
  assert.match(friend,/testID="preview-purchase-friend-header" style=\{s\.friendHeader\}/);
  assert.match(friend,/strokeWidth=\{1\.4\}[^>]*><Path d="m15 5-7 7 7 7"/);
  assert.match(friend,/style=\{\[s\.friendHeaderTitle,s\.grow\]\}/);
  assert.match(friend,/QUICK_MENU_DOT_SIZES\.map/);
  for(const [newName,oldName] of [['friendHeader','header'],['friendBack','headerBack'],['friendHeaderTitle','headerTitle']]){
    const style=(source,name)=>source.match(new RegExp('\\b'+name+':\\{([^}]*)\\}'))?.[1];
    assert.ok(style(community,oldName),oldName);
    assert.equal(style(sheet,newName),style(community,oldName),newName);
  }
  assert.match(sheet,/name=\{value==='friend'\?'hug':'wallet'\}/);
  assert.match(sheet,/hug:'M7\.6 8\.8[\s\S]*?M16\.4 8\.8/);
  assert.doesNotMatch(sheet.match(/request:\{[^}]*\}/)?.[0]??'',/borderWidth|borderColor/);
  assert.match(sheet,/requestPrepared:\{backgroundColor:'#F8F5F7'\}/);
  assert.match(sheet,/recipient:\{[^}]*borderBottomWidth:0\.5,borderBottomColor:'#F6F0F3'/);
  assert.match(sheet,/shareRow:\{[^}]*borderTopWidth:0\.5,borderTopColor:'#F6F0F3'/);
});


test('WTX-TB-001 founder correction: other payment methods is a chevron-only route and commits only a chosen method',()=>{
  const sheet=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
  const row=sheet.match(/<Pressable key=\{value\} testID="preview-purchase-payment-other"[\s\S]*?<\/Pressable>/)?.[0];
  assert.ok(row);
  assert.match(row,/accessibilityRole="button"/);
  assert.match(row,/onPress=\{\(\)=>setPage\('methods'\)\}/);
  assert.match(row,/<Icon name="next" size=\{15\}/);
  assert.match(row,/<Icon name="paymentCard" size=\{19\} color=\{colors\.accent\}/);
  assert.doesNotMatch(row,/<Icon name="wallet"/);
  assert.match(sheet,/paymentCard:'M4\.5 5/);
  assert.doesNotMatch(row,/<Check|accessibilityRole="radio"|checked:|setPayment\(/);
  assert.match(row,/disabled=\{!!catalogue\} accessibilityState=\{\{disabled:!!catalogue\}\}/);
  assert.equal((row.match(/<Pressable/g)||[]).length,1);
  assert.match(sheet,/onPress=\{\(\)=>\{setOtherMethod\(label\);setPayment\('other'\);setPage\('main'\);\}\}/);
  assert.match(row,/payment==='other'&&otherMethod\?<Copy style=\{s\.tiny\}>\{otherMethod\}/);
  const close=sheet.slice(sheet.indexOf('const close=()=>'),sheet.indexOf('usePreviewOverlayBack(()=>'));
  assert.match(close,/setPage\('main'\)/);
  assert.doesNotMatch(close,/setPayment|setOtherMethod/);
  assert.match(sheet,/accessibilityRole="radio" accessibilityState=\{\{checked:!catalogue&&payment===value,disabled:!!catalogue\}\} disabled=\{!!catalogue\}/);
});


test('WTX-TB-001 multi-variant purchase groups exact option combinations and sums explicit quantities without double counting',()=>{
  const product=products.find(row=>row.options.filter(option=>option.values.length>1).length>=2);
  assert.ok(product);
  const one=types.initialPreviewSelection(product);
  const [first,second]=product.options.filter(option=>option.values.length>1);
  const a={...one,quantity:1};
  const b={...one,options:{...one.options,[first.id]:first.values[1]},quantity:2};
  const c={...one,options:{...one.options,[second.id]:second.values[1]},quantity:1};
  const add=(rows,input)=>state.addPreviewPurchaseSelection(rows,product,input);
  let rows=[];
  for(let i=0;i<3;i++)rows=add(rows,a);
  assert.equal(rows.length,1);
  assert.equal(rows[0].quantity,3);
  rows=add(rows,b);
  rows=add(rows,{...b,quantity:3,mediaIndex:1,options:Object.fromEntries(Object.entries(b.options).reverse())});
  rows=add(rows,c);
  assert.deepEqual(rows.map(row=>row.quantity),[3,5,1]);
  const active=state.activePreviewPurchaseSelections({...a,quantity:7},rows,true);
  assert.equal(active.reduce((sum,row)=>sum+row.quantity,0),9);
  const subtotal=active.reduce((sum,row)=>sum+state.previewPurchaseUnitCents(product,row.options)*row.quantity,0);
  assert.equal(subtotal,state.previewPurchaseUnitCents(product,a.options)*3+state.previewPurchaseUnitCents(product,b.options)*5+state.previewPurchaseUnitCents(product,c.options));
  assert.deepEqual(state.activePreviewPurchaseSelections(a,rows,false),rows);
  assert.deepEqual(state.activePreviewPurchaseSelections(a,[],true),[]);
  assert.deepEqual(state.activePreviewPurchaseSelections(a,[],false),[a]);
  const removed=rows.filter(row=>state.previewCartKey(product.id,row.options)!==state.previewCartKey(product.id,b.options));
  assert.deepEqual(removed.map(row=>row.quantity),[3,1]);
});
test('WTX-TB-001 multi-variant quantity limit does not create duplicate rows or silently truncate additions',()=>{
  const product=products.find(row=>row.options.some(option=>option.values.length>1));
  const selection=types.initialPreviewSelection(product);
  const rows=state.addPreviewPurchaseSelection([],product,{...selection,quantity:98});
  assert.equal(state.canAddPreviewPurchaseSelection(rows,product,{...selection,quantity:2}),false);
  assert.deepEqual(state.addPreviewPurchaseSelection(rows,product,{...selection,quantity:2}),rows);
  assert.equal(state.canAddPreviewPurchaseSelection(rows,product,selection),true);
  const full=state.addPreviewPurchaseSelection(rows,product,selection);
  assert.equal(full[0].quantity,99);
  assert.equal(state.canAddPreviewPurchaseSelection(full,product,selection),false);
  assert.deepEqual(state.addPreviewPurchaseSelection(full,product,selection),full);
  const option={id:'fixture',label:'Color',values:Array.from({length:11},(_,index)=>'Color '+index)};
  const fixture={...product,options:[option]};
  const variants=option.values.map(value=>({options:{fixture:value},quantity:1,mediaIndex:0}));
  const ten=variants.slice(0,10).reduce((result,item)=>state.addPreviewPurchaseSelection(result,fixture,item),[]);
  assert.equal(ten.length,10);
  assert.equal(state.canAddPreviewPurchaseSelection(ten,fixture,variants[10]),false);
  assert.equal(state.canAddPreviewPurchaseSelection(ten,fixture,variants[0]),true);
  assert.equal(state.addPreviewPurchaseSelection(ten,fixture,variants[0])[0].quantity,2);
});
test('WTX-TB-001 multi-variant purchase renders stable grouped rows and uses those quantities for checkout',()=>{
  const sheet=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
  assert.match(sheet,/activePreviewPurchaseSelections\(selected,extraSelections,multi\)/);
  assert.match(sheet,/quantity=allSelections\.reduce\(\(sum,row\)=>sum\+row\.quantity,0\)/);
  assert.match(sheet,/before=catalogue\?generalReviewSubtotal\(allSelections,catalogue\.variants,'regularMinor'\):voucherQuote\.before/);
  assert.match(sheet,/itemsCents=catalogue\?generalReviewSubtotal\(allSelections,catalogue\.variants,'priceMinor',tiers,scope\):voucherQuote\.estimate/);
  assert.match(sheet,/setExtraSelections\(previous=>catalogue\?addGeneralSelection\(previous,selectedRef\.current,catalogue\.variants\):addPreviewPurchaseSelection\(previous,product,selectedRef\.current\)\)/);
  assert.match(sheet,/key=\{key\} testID="preview-purchase-selected-variant"/);
  assert.match(sheet,/testID="preview-purchase-variant-quantity"[^>]*>× \{row\.quantity\}/);
  assert.match(sheet,/previous\.filter\(line=>previewCartKey\(product\.id,line\.options\)!==key\)/);
  assert.match(sheet,/disabled=\{checkoutUnavailable\|\|quoting\|\|quantity===0\|\|/);
  assert.doesNotMatch(sheet,/const allSelections=\[selected,\.\.\.extraSelections\]/);
});

test('WTX-TB-001 live grouped selection applies the price and quantity of each SKU exactly once',()=>{
  const {generalReviewSubtotal}=load('../../../../lib/generalPurchaseReview');
  const selections=[{options:{sku:'small'},quantity:2},{options:{sku:'large'},quantity:3}];
  const variants=[{id:'small',regularMinor:340,priceMinor:275},{id:'large',regularMinor:810,priceMinor:800}];
  assert.equal(generalReviewSubtotal(selections,variants,'regularMinor'),3110);
  assert.equal(generalReviewSubtotal(selections,variants,'priceMinor'),2950);
});


test('WTX-TB-001 founder correction: right-aligned Note to merchant, italic note, keyboard-safe confirm and standalone shuffle',()=>{
  const sheet=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
  const entry=sheet.match(/<Pressable[^>]*testID="preview-purchase-note"[\s\S]*?<\/Pressable>/)?.[0];
  assert.ok(entry);
  assert.match(entry,/onPress=\{openRemarks\}/);
  assert.match(entry,/<Icon name="edit" size=\{14\} color=\{colors\.accent\}/);
  assert.match(entry,/>Note to merchant<\/Copy>/);
  assert.match(sheet,/page==='remarks'\?'Note to merchant'/);
  assert.match(sheet,/accessibilityLabel="Note to merchant" placeholder="Add a note for the merchant"/);
  assert.doesNotMatch(sheet,/Note to sellers|note to sellers|note for the seller/);
  assert.match(entry,/\{note\?<View testID="preview-purchase-saved-note" style=\{s\.savedNoteBackground\}><Copy style=\{\[s\.accent,s\.savedNote,noteFontLoaded&&s\.savedNoteItalic\]\}>\{note\}<\/Copy><\/View>:null\}/);
  assert.match(sheet,/useFonts\(\{Inter_400Regular_Italic:require\('@expo-google-fonts\/inter\/400Regular_Italic\/Inter_400Regular_Italic\.ttf'\)\}\)/);
  assert.match(sheet,/savedNoteItalic:\{fontFamily:'Inter_400Regular_Italic',fontStyle:'normal'\}/);
  const noteBackground=sheet.match(/savedNoteBackground:\{[^}]*\}/)?.[0];
  assert.ok(noteBackground);
  assert.match(noteBackground,/backgroundColor:colors\.blush/);
  assert.doesNotMatch(noteBackground,/borderWidth|borderColor|shadow|elevation/);
  assert.doesNotMatch(entry,/No remarks|Order remarks|Add notes|s\.row/);
  assert.match(sheet,/notesLink:\{[^}]*alignItems:'flex-end'/);
  assert.match(sheet,/notesAction:\{[^}]*justifyContent:'flex-end'/);
  assert.match(sheet,/savedNote:\{fontStyle:'italic',textAlign:'right'/);
  assert.match(sheet,/const openRemarks=\(\)=>\{setNoteDraft\(note\);setPage\('remarks'\);\}/);
  assert.match(sheet,/preview-purchase-notes-warning/);
  assert.match(sheet,/Requests outside your order aren’t guaranteed, but the merchant will do their best to accommodate them\./);
  assert.match(sheet,/setNote\(noteDraft\.trim\(\)\);setPage\('main'\)/);
  const close=sheet.slice(sheet.indexOf('const close=()=>'),sheet.indexOf('usePreviewOverlayBack(()=>'));
  assert.match(close,/if\(page==='remarks'\)\{Keyboard\.dismiss\(\);setPage\('main'\);return;\}/);
  assert.doesNotMatch(close,/setNote\(/);
  assert.match(sheet,/maxLength=\{200\}/);
  assert.match(sheet,/enabled=\{page!=='remarks'\}/);
  assert.match(sheet,/behavior=\{page==='remarks'\?\(Platform\.OS==='web'\?undefined:'height'\)/);
  assert.match(sheet,/remarksSheet:\{height:'auto',maxHeight:'100%',flexShrink:1\}/);
  assert.match(sheet,/notesBody:\{flexGrow:0,flexShrink:1,minHeight:0\}/);
  assert.match(sheet,/notesFooter:\{flexShrink:0,/);
  const noteScroll=sheet.match(/<ScrollView testID="preview-purchase-notes-scroll"[\s\S]*?<\/ScrollView>/)?.[0];
  assert.ok(noteScroll);
  assert.match(noteScroll,/keyboardShouldPersistTaps="handled"/);
  assert.match(noteScroll,/preview-purchase-remark-draft/);
  assert.doesNotMatch(noteScroll,/preview-purchase-notes-confirm/);
  assert.match(sheet,/<\/ScrollView>\s*<View style=\{s\.notesFooter\}><Button testID="preview-purchase-notes-confirm" label="Confirm"/);
  assert.doesNotMatch(sheet,/Add something extra|>Change<\/Copy>/);
  const shuffle=sheet.match(/<Pressable testID="preview-purchase-shuffle"[\s\S]*?<\/Pressable>/)?.[0];
  assert.ok(shuffle);
  assert.match(shuffle,/onPress=\{\(\)=>setCandidate\(value=>value\+1\)\}/);
  assert.match(shuffle,/name="shuffle" size=\{14\}/);
  assert.match(shuffle,/>Shuffle<\/Copy>/);
  assert.ok(sheet.indexOf(entry)<sheet.indexOf(shuffle),'Note to merchant precedes Shuffle');
  assert.match(sheet,/shuffleRow:\{[^}]*justifyContent:'flex-end'/);
});


// WTX-TB-002: selected-cart, quote, fixture, navigation and protected surface contracts.
test('WTX-TB-001/WTX-TB-002 sample load is idempotent; purchase and management selection are independent',()=>{
 const cart=load('previewCartModel');
 const lines=cart.cartExampleLines([]);
 assert.equal(lines.length,16);
 assert.equal(new Set(lines.map(line=>line.key)).size,16);
 assert.deepEqual(cart.cartExampleLines(lines),lines);
 assert.ok(lines.some(line=>line.availability==='delisted'));
 assert.ok(lines.some(line=>line.availability==='merchantClosed'));
 assert.ok(lines.some(line=>line.availability==='variantUnavailable'));
 assert.ok(lines.some(line=>line.availability==='lowStock'));
 const eligible=lines.filter(cart.cartAvailable);
 let workspace=cart.emptyCartWorkspace();
 assert.equal(cart.selectedCartLines(lines,workspace.excluded).length,eligible.length);
 workspace=cart.setCartPurchaseKeys(workspace,lines,[eligible[0].key]);
 assert.equal(cart.selectedCartLines(lines,workspace.excluded).length,eligible.length-1);
 const before=workspace.excluded.slice();
 const managed=cart.toggleCartKeys([],lines.map(line=>line.key));
 assert.equal(managed.length,lines.length);
 assert.deepEqual(workspace.excluded,before);
 const invalid=lines.filter(line=>!cart.cartAvailable(line));
 assert.deepEqual(cart.setCartPurchaseKeys(workspace,lines,invalid.map(line=>line.key)).excluded,before);
 workspace=cart.setCartPurchaseKeys(workspace,lines,eligible.map(line=>line.key));
 assert.equal(cart.selectedCartLines(lines,workspace.excluded).length,eligible.length);
 workspace=cart.setCartPurchaseKeys(workspace,lines,eligible.map(line=>line.key));
 assert.equal(cart.selectedCartLines(lines,workspace.excluded).length,0);
});
test('WTX-TB-001/WTX-TB-002 filters never erase selection and unavailable lines are rejected by checkout',()=>{
 const cart=load('previewCartModel');
 const lines=cart.cartExampleLines([]),rows=cart.resolveCartRows(lines);
 const workspace=cart.emptyCartWorkspace();
 const category=rows[0].product.category;
 const filtered=cart.filterCartRows(rows,{categories:[category],statuses:[]});
 assert.ok(filtered.length>0&&filtered.length<rows.length);
 assert.ok(filtered.every(row=>row.product.category===category));
 assert.equal(cart.selectedCartLines(lines,workspace.excluded).length,lines.filter(cart.cartAvailable).length);
 const invalid=cart.filterCartRows(rows,{categories:[],statuses:['unavailable']});
 assert.equal(invalid.length,lines.filter(line=>!cart.cartAvailable(line)).length);
 assert.deepEqual(cart.checkoutCartLines(lines,invalid.map(row=>row.line.key)),[]);
 const first=lines.find(cart.cartAvailable);
 const snapshot=cart.checkoutCartLines(lines,[first.key]);
 assert.equal(snapshot.length,1);
 assert.notEqual(snapshot[0],first);
 assert.notEqual(snapshot[0].options,first.options);
 assert.equal(cart.cartCategoryCounts(rows).reduce((n,pair)=>n+pair[1],0),rows.length);
});
test('WTX-TB-001/WTX-TB-002 exact SKU edit merges quantities without truncation, preserves selection and cart group membership',()=>{
 const cart=load('previewCartModel');
 const product=products.find(row=>row.options.some(option=>option.values.length>1));
 const first=types.initialPreviewSelection(product),option=product.options.find(row=>row.values.length>1);
 const second={...first,options:{...first.options,[option.id]:option.values[1]}};
 let lines=state.addPreviewCartLine([],product,{...first,quantity:2},'recording');
 lines=state.addPreviewCartLine(lines,product,{...second,quantity:3},'recording');
 let workspace=cart.setCartGroup(cart.emptyCartWorkspace(),'Gifts',[lines[0].key]);
 workspace=cart.setCartPurchaseKeys(workspace,lines,[lines[1].key]);
 const merged=cart.replaceCartLineAndWorkspace(lines,workspace,lines[0].key,{...second,quantity:2});
 assert.equal(merged.accepted,true);
 assert.equal(merged.lines.length,1);
 assert.equal(merged.lines[0].quantity,5);
 assert.deepEqual(merged.workspace.groups.Gifts,[merged.lines[0].key]);
 assert.equal(cart.selectedCartLines(merged.lines,merged.workspace.excluded).length,1);
 const rejected=cart.replaceCartLineAndWorkspace(lines,workspace,lines[0].key,{...second,quantity:99});
 assert.equal(rejected.accepted,false);
 assert.deepEqual(rejected.lines,lines);
});
test('WTX-TB-001/WTX-TB-002 merchant quotes reconcile exactly and only the correct merchant can collect',()=>{
 const cart=load('previewCartModel'),quote=load('previewCheckoutQuote'),delivery=load('previewProductDisclosureModel');
 const lines=cart.selectedCartLines(cart.cartExampleLines([]),[]);
 const coupons=quote.eligibleCartCoupons(lines);
 const before=quote.cartQuote(lines,coupons);
 assert.equal(before.gross-before.merchantSaving-before.platformSaving-before.coupon,before.net);
 assert.equal(before.groups.reduce((sum,g)=>sum+g.net,0),before.net);
 const address=delivery.selectDemoAddress(delivery.DEMO_DELIVERY,'family');
 const paid=quote.cartQuote(lines,coupons,address);
 assert.equal(paid.net,before.net);
 assert.equal(paid.payable,paid.net+paid.shipping);
 assert.equal(paid.groups.reduce((sum,g)=>sum+g.payable,0),paid.payable);
 assert.ok(paid.shipping>0);
 assert.equal(quote.cartQuote(lines,coupons,{...address,selectedId:null}).validDelivery,false);
 const one=lines.find(line=>line.productId==='preview-001');
 assert.ok(one);
 const group=cart.groupCartRows(cart.resolveCartRows([one]))[0];
 const options=quote.merchantDeliveryOptions(group,address);
 const pickup=options.find(row=>row.pickup);
 assert.ok(pickup);
 const collected=quote.cartQuote([one],[],{...address,selectedId:null},{[group.id]:pickup.id});
 assert.equal(collected.validDelivery,true);
 assert.equal(collected.shipping,pickup.cents);
 const other=lines.find(line=>line.productId!=='preview-001'&&cart.resolveCartRows([line])[0].product.sellerId!==group.id);
 const otherGroup=cart.groupCartRows(cart.resolveCartRows([other]))[0];
 const wrong=quote.cartQuote([other],[],{...address,selectedId:null},{[otherGroup.id]:pickup.id});
 assert.equal(wrong.validDelivery,false);
});
test('WTX-TB-001/WTX-TB-002 comparison max four, unique offer and exact options; merchant pin and grouping stay scoped',()=>{
 const cart=load('previewCartModel');
 const lines=cart.cartExampleLines([]),rows=cart.resolveCartRows(lines),eligible=lines.filter(cart.cartAvailable);
 let compared=[];
 for(const line of eligible.slice(0,5))compared=cart.toggleCartComparison(compared,cart.compareFromLine(line));
 assert.equal(compared.length,4);
 assert.equal(new Set(compared.map(row=>row.key)).size,4);
 compared=cart.toggleCartComparison(compared,cart.compareFromLine(eligible[0]));
 assert.equal(compared.length,3);
 const groups=cart.groupCartRows(rows);
 const pin=cart.toggleCartPin(cart.emptyCartWorkspace(),groups.at(-1).id);
 assert.equal(cart.groupCartRows(rows,pin)[0].id,groups.at(-1).id);
 const grouped=cart.setCartGroup(pin,'Gifts',[eligible[0].key,eligible[1].key]);
 assert.equal(cart.filterCartRows(rows,cart.emptyCartFilter(),'groups',grouped.groups.Gifts).length,2);
 const removed=cart.removeCartKeys(lines,grouped,[eligible[0].key]);
 assert.equal(removed.lines.length,lines.length-1);
 assert.deepEqual(removed.workspace.groups.Gifts,[eligible[1].key]);
});
test('WTX-TB-001/WTX-TB-002 controller uses a selected-line snapshot, restores route state and resets local cart on scope change',()=>{
 const cart=load('previewCartModel'),quote=load('previewCheckoutQuote');
 const host=controllerHarness();
 let model=host.render();
 model.loadCartExamples();model=host.render();
 model.openCart();model=host.render();
 const cartRoute=model.routes.at(-1).key;
 const first=model.cart.find(cart.cartAvailable);
 model.updateCartWorkspace(previous=>cart.setCartPurchaseKeys(previous,model.cart,[first.key]));model=host.render();
 model.openCartSearch();model=host.render();
 assert.equal(model.routes.at(-1).fromCart,true);
 const searchRoute=model.routes.at(-1).key;
 model.searchResults('Style');model=host.render();
 assert.equal(model.routes.at(-1).type,'catalog');
 assert.equal(model.routes.at(-1).fromCart,true);
 assert.equal(model.routes.at(-1).query,'Style');
 assert.ok(model.history.includes('Style'));
 model.pop();model=host.render();
 assert.equal(model.routes.at(-1).key,searchRoute);
 model.pop();model=host.render();
 assert.equal(model.routes.at(-1).key,cartRoute);
 assert.ok(model.cartWorkspace.excluded.includes(first.key));
 const selected=cart.selectedCartLines(model.cart,model.cartWorkspace.excluded);
 model.checkout([...selected.map(line=>line.key),...model.cart.filter(line=>!cart.cartAvailable(line)).map(line=>line.key)],quote.eligibleCartCoupons(selected));model=host.render();
 const checkout=model.routes.at(-1);
 assert.equal(checkout.type,'checkout');
 assert.deepEqual(checkout.lines.map(line=>line.key),selected.map(line=>line.key));
 assert.ok(Array.isArray(checkout.couponIds));
 model.quantity(selected[0].key,4);model=host.render();
 assert.notEqual(model.cart.find(line=>line.key===selected[0].key).quantity,checkout.lines[0].quantity);
 model.finishCartCheckout();model=host.render();
 assert.equal(model.routes.at(-1).key,cartRoute);
 model.moveCartToSaved([first.key]);model=host.render();
 assert.ok(model.favorites.includes(first.productId));
 assert.ok(!model.cart.some(line=>line.key===first.key));
 model=host.render('account-b:HT');
 assert.equal(model.cart.length,0);
 assert.deepEqual(model.cartWorkspace,cart.emptyCartWorkspace());
});
test('WTX-TB-001/WTX-TB-002 cart routes, interaction surfaces and direct purchase lock',()=>{
 const read=name=>fs.readFileSync(path.join(directory,name),'utf8');
 const screen=read('PreviewCartWorkspaceScreen.tsx'),checkout=read('PreviewCartCheckoutScreen.tsx'),overlays=read('PreviewCartOverlays.tsx'),controls=read('PreviewCartControls.tsx'),journey=read('HomePreviewJourney.tsx');
 assert.match(journey,/<PreviewCartWorkspaceScreen model=\{model\}/);
 assert.match(journey,/<PreviewCartCheckoutScreen route=/);
 assert.match(journey,/<PreviewPurchasePreparation product=\{product\}/);
 for(const id of ['preview-cart-address','preview-cart-search','preview-cart-compare-open','preview-cart-manage','preview-cart-filter-open','preview-cart-checkout'])assert.ok(screen.includes(id),id);
 for(const id of ['preview-cart-filters','preview-cart-compare','preview-cart-comparison-results','preview-cart-variant','preview-cart-amount'])assert.ok(overlays.includes(id),id);
 for(const id of ['preview-checkout-loading','preview-checkout-anchor-','preview-checkout-note-editor','preview-checkout-note-confirm','preview-cart-pay-for-me','preview-checkout-payment-wallet','preview-checkout-payment-other','preview-checkout-payment-friend'])assert.ok(checkout.includes(id),id);
 assert.match(checkout,/const ANCHORS=\['Address','Delivery','Details','Payment'\]/);
 assert.match(checkout,/Inter_400Regular_Italic/);
 assert.match(checkout,/Requests outside your order aren’t guaranteed/);
 assert.match(controls,/strokeWidth=\{name==='back'\?1\.4:1\.25\}/);
 assert.match(controls,/header:\{height:100/);
 assert.match(controls,/sheetFooter:\{flexShrink:0/);
 assert.doesNotMatch(screen+checkout+overlays,/Design preview|Secure checkout preview|Buyer protection preview|>Preview only|Add something extra/);
 const bytes=Buffer.from(restoreMainAppearance('src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx',fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8')));
 assert.equal(require('node:crypto').createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'de285d10e32f5fc543667966e7b77ad1cb97b17d');
});


test('WTX-TB-001/WTX-TB-002 cart search and comparison sources respect recording and retain existing Home search',()=>{
 const read=name=>fs.readFileSync(path.join(directory,name),'utf8');
 const search=read('PreviewCartSearchScreen.tsx'),browse=read('PreviewBrowseScreens.tsx'),journey=read('HomePreviewJourney.tsx'),compare=read('PreviewCartOverlays.tsx');
 assert.match(journey,/route\.fromCart \? <PreviewCartSearchScreen/);
 assert.match(journey,/: <PreviewSearchScreen initialQuery=/);
 assert.doesNotMatch(browse,/Design preview|Sample products & prices/);
 for(const id of ['preview-cart-search-input','preview-cart-picture-search','preview-cart-voice-search'])assert.ok(search.includes(id),id);
 assert.match(search,/Keyboard\.dismiss\(\);setMode\('picture'\)/);
 assert.match(search,/onPress=\{\(\)=>submit\(product\.category\)\}/);
 assert.match(search,/Use the microphone on your keyboard/);
 assert.match(compare,/type CompareSource='Recently browsed'\|'Cart'\|'Saved'/);
 assert.match(compare,/if\(source==='Cart'\)return lines\.filter\(cartAvailable\)\.map\(compareFromLine\)/);
 assert.match(compare,/if\(source==='Saved'\)return fromIds\(savedIds\)/);
 assert.match(compare,/return fromIds\(\[\.\.\.new Set\(recentIds\)\]\)/);
 assert.match(compare,/setSource\(tab\);setCategory\('All'\);setCategoryPicker\(false\)/);
 assert.doesNotMatch(search,/Design preview|>Preview only|>Demo only|sample products/);
});


test('WTX-TB-001/WTX-TB-002 shared shop and Wantiss voucher quotes reconcile exactly',()=>{
 const v=load('previewVoucherModel'),q=load('previewCheckoutQuote'),c=load('previewCartModel');
 const groups=[{id:'a',name:'A',subtotal:60000,quantitySaving:3000},{id:'b',name:'B',subtotal:25000,quantitySaving:1250}];
 const choice={merchant:{a:'shop',b:'cart'},wantiss:true,quantity:true};
 const quote=v.quoteVoucherGroups(groups,choice);
 assert.equal(quote.merchant,6500);assert.equal(quote.quantitySaving,1250);assert.equal(quote.wantiss,5000);
 assert.equal(quote.groups.reduce((s,g)=>s+g.wantiss,0),quote.wantiss);assert.equal(85000-quote.applied,quote.net);
 const small=v.quoteVoucherGroups([{id:'a',name:'A',subtotal:500,quantitySaving:0}],choice);
 assert.equal(small.net,0);assert.equal(small.wantiss,0);assert.equal(small.merchant,500);
 const removed=v.quoteVoucherGroups(groups,v.updateVoucherChoice(choice,'a','shop'));
 assert.equal(removed.groups[0].merchant,0);assert.equal(removed.groups[0].quantitySaving,3000);
 const lines=c.selectedCartLines(c.cartExampleLines([]),[]);
 const ids=q.cartVoucherGroups(lines).map(g=>g.id);
 const full=q.cartQuote(lines,[],undefined,{}, {merchant:Object.fromEntries(ids.map(id=>[id,'shop'])),wantiss:true,quantity:true});
 assert.equal(full.gross-full.merchantSaving-full.platformSaving-full.coupon-full.wantiss,full.net);
 assert.equal(full.groups.reduce((s,g)=>s+g.net,0),full.net);
 const read=name=>fs.readFileSync(path.join(directory,name),'utf8');
 assert.match(read('PreviewProductScreen.tsx'),/preview-variant-vouchers/);
 assert.match(read('PreviewPurchasePreparation.tsx'),/preview-purchase-vouchers-confirm/);
 assert.match(read('PreviewCartCheckoutScreen.tsx'),/preview-checkout-vouchers/);
 assert.match(read('PreviewCartCheckoutScreen.tsx'),/amountRow\('Wantiss voucher'/);
 assert.match(read('HomePreviewJourney.tsx'),/voucherChoice=\{model\.voucherChoice\}/);
 const nav=fs.readFileSync(path.join(root,'src/shared/ui/WantissBottomDock.tsx'),'utf8');
 assert.match(nav,/strokeWidth=\{1\.25\}/);assert.doesNotMatch(nav,/MaterialCommunityIcons/);
});


test('WTX-TB-001/WTX-TB-002 purchase render evaluates all non-visual variant prices without a dangling helper',()=>{
 const source=fs.readFileSync(path.join(directory,'PreviewPurchasePreparation.tsx'),'utf8');
 const h=(type,props,...children)=>({type,props:props||{},children});
 const react={createElement:h,Fragment:'Fragment',useState:value=>[typeof value==='function'?value():value,()=>{}],useMemo:factory=>factory(),useRef:current=>({current}),useEffect:()=>{}};
 react.default=react;
 const native=new Proxy({StyleSheet:{create:value=>value,absoluteFill:{}},Platform:{OS:'ios'}},{get:(obj,key)=>key in obj?obj[key]:String(key)});
 const stubs={
  '../../../../shared/appearance/commerceStyles':{useCommerceTheme:(styles,colors)=>({styles,colors,dark:false})},
  react,'react-native':native,'react-native-svg':{default:'Svg',Path:'Path'},
  'expo-font':{useFonts:()=>[true]},'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})},
  './PreviewAddressEditor':{PreviewAddressEditor:'AddressEditor'},
  './PreviewCartControls':{CartAddressSheet:'AccountAddressPicker'},
  '../../../../shared/addresses/SavedAddressRow':{SavedAddressRow:'SavedAddressRow'},
  './PreviewNavigationContext':{usePreviewOverlayBack:()=>{}},
  './PreviewChatQuickMenu':{PreviewChatQuickMenu:'QuickMenu'},
  '../../../../shared/quickMenu/FloatingQuickMenuButton':{QUICK_MENU_DOT_SIZES:[5,7,10]},
  './PreviewPrimitives':{PreviewImage:'Image',colors:{}},
  './PreviewVoucherSheet':{VoucherEntry:'VoucherEntry',VoucherChoices:'VoucherChoices'},
  '../GeneralQuantityPricingStrip':{GeneralQuantityPricingStrip:'QuantityPricingStrip'}
 };
 const module={exports:{}};
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 new Function('require','module','exports',compiled)(name=>{
  if(Object.prototype.hasOwnProperty.call(stubs,name))return stubs[name];
  if(['../../../../lib/generalPurchaseReview','../../../../lib/generalQuantityPricing'].includes(name))return load(name);
  if(name.endsWith('.ttf'))return name;
  if(name.startsWith('./'))return load(name.slice(2));
  throw new Error('Unexpected render dependency '+name);
 },module,module.exports);
 const render=module.exports.PreviewPurchasePreparation;
 const voucher=load('previewVoucherModel');
 const delivery=load('previewProductDisclosureModel').DEMO_DELIVERY;
 const priced=(product,option)=>option.id!==types.getPreviewVisualRailOption(product)?.id&&/size|pack|capacity|length/i.test(option.label);
 const collect=(node,predicate,result=[])=>{
  if(Array.isArray(node))node.forEach(child=>collect(child,predicate,result));
  else if(node&&typeof node==='object'){if(predicate(node))result.push(node);collect(node.children,predicate,result);}
  return result;
 };
 const fixtures=products.filter(product=>product.options.some(option=>priced(product,option)));
 assert.ok(fixtures.length>0,'real catalogue must exercise the previously crashing branch');
 for(const product of fixtures)for(const intent of ['cart','buy'])for(const choice of [voucher.emptyVoucherChoice(),{merchant:{[product.sellerId]:'shop'},wantiss:true,quantity:true}]){
  const selection=types.initialPreviewSelection(product);
  const view=render({product,selection,delivery,intent,voucherChoice:choice,onVoucherChoice:()=>{},onDelivery:()=>{},onBack:()=>{},onContinue:()=>{}});
  for(const option of product.options.filter(option=>priced(product,option)))for(const [index,value] of option.values.entries()){
   const [row]=collect(view,node=>node.props?.testID==='preview-purchase-variant-'+option.id+'-'+index);
   assert.ok(row,'variant must render in '+intent);
   const expected=types.formatPreviewPrice(state.previewPurchaseUnitCents(product,{...selection.options,[option.id]:value})/100);
   assert.ok(collect(row,node=>node.children?.includes(expected)).length,'variant price must use shared SKU pricing');
  }
 }
});


test('WTX-TB-003 shared merchant-follow preview seeds only on entry, preserves explicit decisions and resets account scope',()=>{
 const host=controllerHarness();let model=host.render();
 const sellers=load('previewFollowingModel').FOLLOWING_SAMPLE_SELLERS;
 assert.deepEqual(model.followedSellerIds,[]);
 model.setSellerFollowing(sellers[0],false);model.prepareFollowing();model=host.render();
 assert.deepEqual(model.followedSellerIds,sellers.slice(1));
 model.setSellerFollowing(sellers[1],false);model=host.render();model.prepareFollowing();model=host.render();
 assert.deepEqual(model.followedSellerIds,sellers.slice(2));
 model.setSellerFollowing(sellers[0],true);model.setSellerFollowing(sellers[0],true);model=host.render();
 assert.equal(model.followedSellerIds.filter(id=>id===sellers[0]).length,1);
 model.openShopProducts(sellers[0]);model=host.render();assert.equal(model.routes.at(-1).shopPane,'catalog');
 model.pop();model=host.render();assert.ok(model.followedSellerIds.includes(sellers[0]));
 assert.deepEqual(model.favorites,[]);
 model=host.render('account-b:HT');assert.deepEqual(model.followedSellerIds,[]);
 model.prepareFollowing();model=host.render();assert.deepEqual(model.followedSellerIds,sellers);
});


test('Cart direct drag inserts items and merchants across multiple positions without changing their contents, selection or quote',()=>{
 const c=load('previewCartModel'),r=load('previewCartReorder'),q=load('previewCheckoutQuote');
 const seed=c.cartExampleLines([]),seller=c.resolveCartRows(seed)[0].product.sellerId;
 const extra=products.find(p=>p.sellerId===seller&&!seed.some(line=>line.productId===p.id));assert.ok(extra);
 const lines=state.addPreviewCartLine(seed,extra,types.initialPreviewSelection(extra),'recording'),rows=c.resolveCartRows(lines),groups=c.groupCartRows(rows),group=groups.find(g=>g.id===seller);
 assert.ok(group&&group.rows.length>=3);assert.ok(groups.length>=3);
 const ids=group.rows.map(row=>row.line.key),source=ids[0],target=ids.at(-1),next=r.reorderCartLines(lines,source,target);
 const groupIds=items=>c.groupCartRows(c.resolveCartRows(items)).find(g=>g.id===group.id).rows.map(row=>row.line.key);
 assert.deepEqual(groupIds(next),[...ids.slice(1),source]);
 assert.deepEqual(groupIds(r.reorderCartLines(next,source,ids[1])),ids);
 assert.equal(r.reorderCartLines(lines,source,groups.find(g=>g.id!==group.id).rows[0].line.key),lines);
 assert.equal(r.reorderCartLines(lines,source,'unknown'),lines);
 assert.equal(r.reorderCartLines(lines,source,source),lines);
 for(const line of next)assert.equal(line,lines.find(row=>row.key===line.key));
 let workspace=c.setCartPurchaseKeys(c.emptyCartWorkspace(),lines,[lines.find(c.cartAvailable).key]);
 workspace=c.setCartGroup(workspace,'Gifts',[source,target]);
 const originalOrder=c.groupCartRows(rows,workspace).map(g=>g.id);
 const moved=r.reorderCartMerchant(workspace,rows,originalOrder[0],originalOrder.at(-1));
 assert.deepEqual(c.groupCartRows(rows,moved).map(g=>g.id),[...originalOrder.slice(1),originalOrder[0]]);
 assert.deepEqual(moved.excluded,workspace.excluded);assert.deepEqual(moved.groups,workspace.groups);
 const pinned=c.toggleCartPin(workspace,originalOrder[0]);
 assert.equal(r.reorderCartMerchant(pinned,rows,originalOrder[0],originalOrder.at(-1)),pinned);
 const before=q.cartQuote(c.selectedCartLines(lines,workspace.excluded),[]);
 const after=q.cartQuote(c.selectedCartLines(next,moved.excluded),[]);
 for(const key of ['gross','net','payable','count','coupon','wantiss'])assert.equal(after[key],before[key],key);
 const host=controllerHarness();let model=host.render();model.loadCartExamples();model=host.render();
 const initialGroup=groupIds(model.cart),expected=r.reorderCartLines(model.cart,initialGroup[0],initialGroup[1]);
 model.reorderCartItem(initialGroup[0],initialGroup[1]);model=host.render();assert.deepEqual(groupIds(model.cart),groupIds(expected));
 assert.equal(model.cartCount,seed.reduce((sum,line)=>sum+line.quantity,0));
});

test('Cart drag geometry supports unequal row sizes, distant insertion, edge scrolling and safe rejection',()=>{
 const r=load('previewCartReorder'),entries=[{id:'a',y:7,height:100},{id:'b',y:116,height:230},{id:'c',y:355,height:60},{id:'d',y:424,height:400}];
 const down=r.cartDragSlot(entries,'a',1000);assert.equal(down.targetIndex,3);assert.equal(down.translation,717);assert.equal(r.cartDragPeerOffset(down,1),-109);assert.equal(r.cartDragPeerOffset(down,3),-109);
 const up=r.cartDragSlot(entries,'d',-1000);assert.equal(up.targetIndex,0);assert.equal(up.translation,-417);assert.equal(r.cartDragPeerOffset(up,0),409);
 assert.equal(r.cartDragSlot(entries,'b',0).targetIndex,1);
 assert.equal(r.cartDragSlot(entries,'missing',0),null);assert.equal(r.cartDragSlot(entries,'a',NaN),null);assert.equal(r.cartDragSlot([{id:'a',y:0,height:0}], 'a',10),null);
 assert.equal(r.cartDragScrollStep(100,100,500),-24);assert.equal(r.cartDragScrollStep(350,100,500),0);assert.equal(r.cartDragScrollStep(600,100,500),24);
 const screen=fs.readFileSync(path.join(directory,'PreviewCartWorkspaceScreen.tsx'),'utf8'),drag=fs.readFileSync(path.join(directory,'PreviewCartDrag.tsx'),'utf8');
 assert.doesNotMatch(screen,/kind:'reorder'|Reorder items|Reorder merchants/);
 assert.match(screen,/<CartDragHandle drag=\{drag\} kind="merchant"/);assert.match(screen,/<CartDragHandle drag=\{drag\} kind="item"/);
 assert.match(screen,/scrollEnabled=\{!drag.held\}/);
 assert.match(drag,/onPanResponderTerminate/);assert.match(drag,/onPanResponderRelease/);assert.match(drag,/scrollTo\(\{y:target,animated:false\}\)/);
 assert.match(drag,/onAccessibilityAction/);
});


test('only Home New Arrivals opens the standalone marketplace calendar',()=>{
 const read=name=>fs.readFileSync(path.join(directory,name),'utf8');
 const controller=read('useHomeDesignPreview.ts'),journey=read('HomePreviewJourney.tsx'),store=read('PreviewStorefrontScreen.tsx'),deep=read('PreviewProductDeepSections.tsx');
 const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');
 assert.ok(controller.includes("push({type:'homeArrivals'})"));
 assert.ok(journey.includes("case 'homeArrivals': content=<PreviewHomeArrivalsScreen"));
 assert.ok(home.includes("id==='newArrivals'&&preview.enabled"));
 assert.ok(home.includes('preview.openHomeArrivals()'));
 assert.ok(store.includes("tab.key === 'message' ? openMessage() : choosePane(tab.key)"));
 assert.ok(deep.includes('onPress={() => setTab(item.id)}'));
 assert.doesNotMatch(journey+controller+deep,/openShopArrivals|onShopArrivals|onNewArrivals/);
 assert.ok(store.includes('height:catalogue?100-TOP_HEIGHT:insets.top,backgroundColor:s.top.backgroundColor'));
 assert.ok(store.includes('height:live?100-TOP_HEIGHT:insets.top,backgroundColor:s.homeArrivalsHeader.backgroundColor'));
 assert.ok(store.includes('PREVIEW_PRODUCTS,sellerId,anchor'));
});

test('homepage arrivals header provides the shared three-dot quick menu next to cart',()=>{
 const store=fs.readFileSync(path.join(directory,'PreviewStorefrontScreen.tsx'),'utf8');
 const page=store.slice(store.indexOf('export function PreviewHomeArrivalsScreen'));
 assert.match(page,/label=\{t\("Open cart"\)\} onPress=\{onCart\}\/><Pressable testID="preview-home-arrivals-more"/);
 assert.ok(page.includes('QUICK_MENU_DOT_SIZES.map'));
 assert.ok(page.includes('<PreviewChatQuickMenu page={menu} dark={dark}'));
 assert.ok(page.includes('if(menu){setMenu(null);return true;}'));
});


test('WTX-TB-004C public wish discovery is reciprocal and friend-only by default',()=>{
 const w=load('previewWishlistModel'),p=products[0],ctx={favorites:[p.id],names:['Birthday'],memberships:{[p.id]:['Birthday']}};
 let session=w.createWishSession();const act=a=>session=w.updateWishSession(session,ctx,a);const id=w.ownWishListId('Birthday');
 act({type:'settings',listId:id,patch:{visibility:'public',gifting:true}});act({type:'privacy',patch:{acceptGifts:true,market:'PH'}});
 const own=()=>w.wishLists(session,ctx).find(l=>l.id===id);const publicList=()=>w.wishLists(session,ctx).find(l=>l.owner===w.WISH_PUBLIC);
 assert.equal(session.privacy.publicDiscovery,false);assert.equal(w.canViewWishList(session,own(),w.WISH_PEER),true);assert.equal(w.canViewWishList(session,own(),w.WISH_PUBLIC),false);assert.equal(w.canViewWishList(session,publicList(),w.WISH_ME),false);
 assert.ok(w.discoverWishes(session,ctx,w.WISH_ME,100).every(v=>v.friend));assert.ok(w.wishAvailability(session,own(),p.id,w.WISH_PUBLIC,100));
 act({type:'privacy',patch:{publicDiscovery:true}});assert.equal(w.canViewWishList(session,own(),w.WISH_PUBLIC),true);assert.equal(w.canViewWishList(session,publicList(),w.WISH_ME),true);
 const discovered=w.discoverWishes(session,ctx,w.WISH_ME,100);assert.ok(discovered.some(v=>!v.friend));assert.ok(discovered.length<=6);assert.ok(discovered.every(v=>v.list.settings.visibility==='public'&&v.list.owner!==w.WISH_ME));
 act({type:'begin',listId:id,productId:p.id,actor:w.WISH_PUBLIC,now:100});const giftId=session.gifts.at(-1).id;
 act({type:'privacy',patch:{publicDiscovery:false}});assert.equal(w.canViewWishList(session,own(),w.WISH_PUBLIC),false);act({type:'pay',giftId,actor:w.WISH_PUBLIC,anonymous:false,message:'',now:101});assert.equal(session.gifts.at(-1).status,'cancelled');
 assert.equal(w.filterGiftHistory(session,w.WISH_ME,'Received','Closed').length,1);assert.equal(w.filterGiftHistory(session,w.WISH_ME,'Granted','Closed').length,0);assert.equal(w.filterGiftHistory(session,w.WISH_ME,'Received','Delivered').length,0);
 act({type:'privacy',patch:{blockPeer:true}});assert.equal(w.discoverWishes(session,ctx,w.WISH_ME,102).length,0);
});


test('signed-in Cart and product pickers use the owned address book and omit illustrative pickup options', () => {
  const delivery=load('previewProductDisclosureModel');
  const checkout=load('previewCheckoutQuote');
  const address={...delivery.DEMO_DELIVERY.addresses[0],id:'owned-id',line:'Private saved street'};
  const account={ownerId:'account-a',loading:false,failed:false,refresh:async()=>{}};
  let selection=null;
  const host=controllerHarness(undefined,()=>undefined,owner=>({
    delivery:{addresses:owner==='account-a'?[address]:[],selectedId:owner==='account-a'?address.id:null,
      account:{...account,ownerId:owner}},
    select:id=>{selection=id;},
  }));
  const product=products.find(item=>delivery.demoPickupPoints(item).length>0);
  const a=host.render('account-a:PH','account-a');
  assert.deepEqual(a.cartAddress.addresses,[address]);
  assert.deepEqual(a.deliveryFor(product.id).addresses,[address]);
  assert.equal(delivery.selectDemoPickup(a.cartAddress,product,delivery.demoPickupPoints(product)[0].id),a.cartAddress);
  assert.equal(checkout.cartQuote(state.addPreviewCartLine([],product,types.initialPreviewSelection(product)),[],a.cartAddress).validDelivery,false);
  a.updateCartAddress(a.cartAddress);assert.equal(selection,address.id);
  const b=host.render('account-b:PH','account-b');assert.deepEqual(b.cartAddress.addresses,[]);
  selection=null;b.updateCartAddress(a.cartAddress);assert.equal(selection,null);
});


test('bottom navigation shares its height, outer insets and surface opacity', () => {
  const nav=load('../../../../shared/ui/bottomNavigation');
  assert.equal(nav.bottomNavFrame.height,65);
  assert.deepEqual(nav.bottomNavAnchor,{position:'absolute',left:14,right:14,bottom:18});
  assert.deepEqual(nav.bottomNavFooter,{paddingHorizontal:14,paddingBottom:18});
  assert.equal(nav.BOTTOM_NAV_CLEARANCE,83);
  assert.equal(nav.bottomNavBackground(),'rgba(255,255,255,0.88)');
  assert.equal(nav.bottomNavBackground('#17171A'),'rgba(23,23,26,0.88)');
});
