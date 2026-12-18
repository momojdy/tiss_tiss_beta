// WP-02 source evidence. This scanner inventories declarations and call sites.
// Mounting, permission reachability and interaction outcomes require separate evidence.
const {readFileSync, writeFileSync, existsSync, readdirSync} = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const ts = require('typescript');

const consumer = path.resolve(__dirname, '..');
const positional = process.argv.slice(2).filter(arg => arg !== '--check');
const admin = path.resolve(positional[0] ?? path.join(consumer, '../tiss-admin'));
const register = path.join(consumer, 'docs/production-readiness');
const checking = process.argv.includes('--check');
const version = 1;

const anchors = {
  consumer: {
    'App.tsx': [
      ['buyer-host', 'branch', 'buyerScreen'], ['app-mode', 'branch', 'appMode'],
      ['consumer-auth', 'branch', 'screen'], ['general', 'mount', 'HomeScreen', 'home'],
      ['consumer-auth', 'mount', 'AuthScreen', 'auth'],
    ],
    'src/screens/Main/home/discovery/HomePreviewJourney.tsx': [['marketplace', 'switch', 'route.type'], ['marketplace', 'mount', 'PreviewCartSearchScreen', 'search/from-cart']],
    'src/screens/Main/mainHomeScreen.tsx': [
      ['following', 'mount', 'PreviewFollowingFeed', 'home/following'],
      ['general-favs', 'mount', 'GeneralFollowingFeed', 'home/favs'],
      ['general-search', 'mount', 'HomeSearchEntry', 'home/search'],
      ['general-search', 'mount', 'HomeSearchResults', 'home/search/results'],
      ['general-search', 'mount', 'HomeSearchCapture', 'home/search/capture'],
    ],
    'src/screens/Main/home/GeneralShopping.tsx': [
      ['general-favs', 'mount', 'GeneralFollowedShopsWorkspace', 'home/favs/shops'],
    ],
    'src/screens/Main/mainMessagesScreen.tsx': [['member-profile', 'mount', 'MomentVideoModal', 'member/moments/video']],
    'src/screens/Wallet/WalletActivityScreen.tsx': [['wallet', 'mount', 'WalletActivityDetail', 'wallet/activity/detail']],
    'src/screens/Wallet/WalletNotificationsScreen.tsx': [['wallet', 'mount', 'WalletActivityDetail', 'wallet/notifications/detail']],
    'src/screens/Main/home/discovery/PreviewFollowingFeed.tsx': [['following-panels', 'branch', 'overlay?.kind']],
    'src/screens/Main/home/discovery/PreviewWishlistScreen.tsx': [['wishlist-panes', 'branch', 'pane']],
    'src/screens/Main/home/discovery/PreviewVoucherSheet.tsx': [['voucher-selector', 'mount', 'CartSheet', 'confirmable-selector']],
    'src/screens/Main/home/discovery/PreviewProductScreen.tsx': [
      ['product-variant-vouchers', 'mount', 'VoucherChoices', 'product/variant-vouchers'],
      ['wallet-group-join', 'mount', 'PreviewWalletGroupJoinOverlay', 'wallet-group/join'],
    ],
    'src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx': [['purchase-preparation', 'branch', 'page']],
    'src/screens/Main/home/discovery/PreviewCartCheckoutScreen.tsx': [['cart-checkout-panels', 'branch', 'panel?.type']],
    'src/screens/Main/home/discovery/PreviewProductDisclosureSheet.tsx': [['product-disclosures', 'branch', 'kind']],
    'src/screens/Main/profilePreview/MeProfilePreviewEntry.tsx': [
      ['profile-preview', 'switch', 'r.page'], ['profile-preview', 'branch', 'r.id'],
      ['profile-preview', 'mount', 'SkinArchivePreview', 'member/skin-archive'],
      ['profile-preview', 'mount', 'ContentDiscussion', 'member/works/discussion'],
    ],
    'src/screens/Main/profilePreview/ProfileWishesScreen.tsx': [
      ['profile-wishlist', 'mount', 'WishlistAddressSettings', 'member/wishlist/settings/address'],
    ],
    'src/screens/Wallet/WalletFundingScreen.tsx': [
      ['wallet-funding', 'mount', 'WalletTopupDirectory', 'cash-in'],
      ['wallet-funding', 'mount', 'WalletTopupFilterScreen', 'cash-in/filters'],
      ['wallet-funding', 'mount', 'WalletRemittanceScreen', 'cash-in/remittance'],
    ],
    'src/screens/Wallet/WalletTopupDirectory.tsx': [
      ['wallet-funding', 'mount', 'WalletTopupGuide', 'cash-in/spotlight'],
    ],
    'src/screens/Wallet/WalletUtilityScreen.tsx': [['wallet-utility', 'branch', 'route.page']],
    'src/screens/Main/profilePreview/membership/MembershipPreview.tsx': [
      ['membership-preview', 'branch', 'page'], ['membership-preview', 'literal-prop', 'testID', 'overview', 'membership-overview-scroll'],
    ],
    'src/screens/Main/mainSettingsScreen.tsx': [['appearance', 'literal-prop', 'visible', 'main-settings', '{appearanceOpen}']],
    'src/screens/Stayz/stayzRootNavigator.tsx': [['stayz-stack', 'navigation']],
    'src/screens/Stayz/stayzTabNavigator.tsx': [['stayz-tabs', 'navigation']],
    'src/features/Goodies/GoodiesApp.tsx': [['goodies', 'switch', 'r']],
    'src/features/Goodies/screens/Account.tsx': [['goodies-account', 'switch', 'r']],
    'src/features/gatherz/GatherzStandaloneEntry.tsx': [['gatherz', 'branch', 'top.route']],
    'src/features/prezo/PrezoRouteView.tsx': [
      ['prezo', 'switch', 'route.name'],
      ['prezo', 'mount', 'PrezoPolicyScreen', 'policy'],
      ['prezo', 'mount', 'PrezoWaitlistScreen', 'me/wl'],
      ['prezo', 'mount', 'PrezoOrdersScreen', 'me/orders'],
    ],
    'src/navigation/glowz/GlowzRouteView.tsx': [['glowz-tabs', 'switch', 'tab'], ['glowz', 'switch', 'route.name']],
    'src/components/glowz/sheets/GlowzSheetHost.tsx': [['glowz-sheets', 'switch', 'sheet.kind']],
    'src/screens/ArtsLits/PreviewSheet.tsx': [['arts-lits-sheets', 'branch', 'name']],
    'src/screens/Services/ServicesHomeScreen.tsx': [['services-tabs', 'array', 'tabs'], ['services-panels', 'switch', 'panel.type']],
    'src/screens/Rideza/RidezaHomeScreen.tsx': [['rideza-views', 'branch', 'tab']],
    'src/screens/Bidz/BidzHomeScreen.tsx': [['bidz-tabs', 'array', 'tabs']],
    'src/screens/Habita/HabitaHomeScreen.tsx': [['habita-sheets', 'branch', 'sheet']],
    'src/features/woulib/WoulibFlow.tsx': [['woulib', 'branch', 'screen']],
    'src/screens/businessSpace/BusinessSpaceScreen.tsx': [
      ['business-dispatch', 'object', 'PAGES'], ['business-tabs', 'array', 'TABS'],
      ['business-onboarding', 'mount', 'BusinessSpaceOnboarding', 'first-workspace'],
      ['business-panels', 'mount', 'FeaturesPanel', 'features'],
      ['business-panels', 'mount', 'OrdersPanel', 'orders'],
      ['business-panels', 'mount', 'ListingsPanel', 'listings'],
      ['business-panels', 'mount', 'PayoutsPanel', 'payouts'],
      ['business-wizard', 'mount', 'ListingWizard', 'listing-wizard'],
    ],
    'src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx': [['business-general', 'mount', 'GeneralFeaturePage', 'general/workspace']],
    'src/screens/businessSpace/BusinessSpaceGeneral.tsx': [
      ['business-general', 'mount', 'GeneralProductsWorkspace', 'general/products'],
      ['business-general', 'mount', 'GeneralFulfillmentSettings', 'general/fulfillment'],
      ['business-general', 'mount', 'GeneralCommerceWorkspace', 'general/orders'],
      ['business-general', 'mount', 'GeneralImportBilling', 'general/import/billing'],
    ],
    'src/screens/businessSpace/GeneralProductsWorkspace.tsx': [
      ['business-general', 'mount', 'DraftEditor', 'general/products/draft'],
      ['business-general', 'mount', 'GeneralVoucherDrafts', 'general/products/shop-vouchers'],
      ['business-general', 'mount', 'GeneralCategoryPicker', 'general/products/draft/category'],
      ['business-general', 'mount', 'GeneralProductControls', 'general/products/published/stock-and-discounts'],
    ],
    'src/screens/businessSpace/GeneralCommerceWorkspace.tsx': [
      ['business-general', 'mount', 'GeneralGroupBuyDraft', 'general/products/published/group-buy'],
    ],
    'src/screens/businessSpace/BusinessSpaceSheets.tsx': [['business-sheets', 'object', 'map']],
    'src/screens/businessSpace/BusinessSpaceShared.tsx': [['business-listing-steps', 'feature-steps', 'FEATURES']],
  },
  admin: {
    'src/features/admin/shell/ScreenHost.tsx': [['admin-host', 'object', 'SCREENS']],
    'src/features/admin/auth/AuthFlow.tsx': [['admin-auth', 'branch', 'view']],
    'src/features/admin/screens/content/ContentScreen.tsx': [['content-sections', 'array', 'contentSections']],
    'src/features/admin/screens/content/HomePageEditor.tsx': [['content-home', 'mount', 'ShoppingGuideEditor', 'content/home/shopping-guide']],
    'src/features/admin/screens/goodies/GoodiesAdminScreen.tsx': [['goodies-admin-modules', 'array', 'MODULES']],
    'src/features/admin/screens/konsoliss/KonsolissAdminScreen.tsx': [['konsoliss-admin-modules', 'array', 'MODULES']],
    'src/features/admin/screens/potssy/modules.ts': [['potssy-modules', 'array', 'POTSSY_MODULES']],
    'src/features/admin/overlays/ApplicationDrawers.tsx': [['admin-drawers', 'assignment', 'drawers']],
    'src/features/admin/overlays/GrantDrawers.tsx': [['admin-drawers', 'assignment', 'drawers']],
    'src/features/admin/overlays/PeopleDrawers.tsx': [['admin-drawers', 'assignment', 'drawers']],
    'src/features/admin/overlays/TransactionDrawers.tsx': [['admin-drawers', 'assignment', 'drawers']],
    'src/features/admin/screens/ecosystem/ServiceHubScreen.tsx': [['admin-general-import', 'mount', 'GeneralImportAdminScreen', 'general/import']],
    'src/features/admin/screens/general/GeneralImportAdminScreen.tsx': [['admin-general-import', 'branch', 'section']],
    'src/features/admin/screens/finance/FinanceScreen.tsx': [['admin-finance', 'mount', 'MoneyRequestReviews', 'refunds/money-requests']],
    'src/features/admin/screens/people/PeopleScreen.tsx': [['admin-people', 'switch', 'sub']],
  },
};

const businessSourceRoles = {
  'BusinessSpaceStandaloneEntry.tsx': 'account-mode-entry',
  'BusinessSpaceScreen.tsx': 'known-dispatch-host',
  'BusinessSpaceHomeScreen.tsx': 'workspace-overview',
  'BusinessSpaceApplication.tsx': 'onboarding-and-shared-application',
  'BusinessSpaceAccountScreens.tsx': 'account-pages',
  'BusinessSpaceActivityScreens.tsx': 'activity-pages',
  'BusinessSpaceCommunicationScreens.tsx': 'inbox-and-search-pages',
  'BusinessSpaceMarketplaceScreens.tsx': 'workspace-panels-and-pages',
  'BusinessSpaceGeneral.tsx': 'general-activation-access-and-workspace',
  'GeneralProductsWorkspace.tsx': 'general-private-catalogue-and-draft-editor',
  'GeneralFulfillmentSettings.tsx': 'general-merchant-fulfillment-panel',
  'GeneralCommerceWorkspace.tsx': 'general-orders-payouts-and-product-controls',
  'GeneralGroupBuyDraft.tsx': 'general-group-buy-draft-panel',
  'GeneralImportBilling.tsx': 'general-import-billing-panel',
  'GeneralVoucherDrafts.tsx': 'general-shop-voucher-drafts-panel',
  'general-category-picker.tsx': 'general-product-editor-category-picker',
  'generalDraftReadiness.ts': 'general-draft-validation-helper',
  'generalPhotoDownload.ts': 'general-photo-download-helper',
  'generalPhotoOrder.ts': 'general-photo-reordering-helper',
  'generalImportLinks.ts': 'general-supplier-link-parser',
  'legacyPayoutReads.ts': 'legacy-payout-read-adapter',
  'BusinessSpaceGoodies.tsx': 'goodies-workspace-pages',
  'BusinessSpaceGoodiesOrders.tsx': 'goodies-orders-page',
  'BusinessSpaceSheets.tsx': 'known-dispatch-host',
  'BusinessSpaceGoodiesSettlement.tsx': 'financial-panel-and-sheet-variants',
  'BusinessSpaceShared.tsx': 'shared-ui-and-listing-wizard',
  'BusinessSpaceGoodiesFeedback.tsx': 'shared-control-and-error-components',
  'BusinessSpaceGoodiesLabels.ts': 'label-adapter',
  'goodiesTemplates.ts': 'builder-template-data',
  'stayzWorkspaceAccess.ts': 'access-helper',
  'countries.ts': 'unmounted-country-data',
};

const inputTags = /^(Pressable|Touchable\w*|Button|TextInput|Switch|Link|Checkbox|Slider|Picker)$/;
const presentationTags = /^(Modal|BottomSheetModal|BottomSheet|Dialog|Drawer|\w+QuickMenu|\w+SheetHost)$/;
const callbackNames = /^(onPress(In|Out)?|onLongPress|onTap|onBack|onChange(Text)?|onValueChange|onSubmit(Editing)?|onAccessibilityAction|onAccessibilityTap|onMagicTap|onRequestClose|onDismiss|onCancel|onConfirm|onEndReached|onRefresh|onScroll|onMomentumScrollEnd|onTouch\w*|onResponder\w*|onKeyPress|onOpen\w*|onSwipe\w*|onSelect\w*|onToggle|onFocus|onBlur)$/;
const navigates = /(^|\.)(navigate|push|replace|go|goBack|pop|back|openDrawer|openSheet|openModal|setBuyerScreen|setScreen|showSheet)$/;
const navigationReceivers = /^(router|navigation|nav|model|app|A|ctx|stackNav|routes)\./;
const gestureAndLifecycle = /^(Gesture\.(Pan|Tap|LongPress|Pinch|Rotation|Swipe|Fling|Native)|PanResponder\.create|BackHandler\.addEventListener|Linking\.(addEventListener|getInitialURL)|AppState\.addEventListener)$/;

function navigationCall(name) {
  if (name === 'app.sheet' || name === 'app.panel') return true;
  if (!navigates.test(name)) return false;
  if (/^(push|pop|replace)$/.test(name.split('.').at(-1))) return !name.includes('.') || navigationReceivers.test(name);
  return true;
}

const digest = value => createHash('sha256').update(value).digest('hex');
const clean = value => value.replace(/\s+/g, ' ').trim();
const literal = node => node && (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) ? node.text : undefined;
const open = node => ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);
const array = node => node && ts.isAsExpression(node) ? array(node.expression) : node && ts.isArrayLiteralExpression(node) ? node : undefined;
function localImports(src, file, available) {
  const imports = new Set();
  walk(src,node => {
    const reference = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      !node.isTypeOnly && !node.importClause?.isTypeOnly ? node.moduleSpecifier :
      ts.isCallExpression(node) && /^(require|import)$/.test(node.expression.getText(src)) ? node.arguments[0] : undefined;
    const target = literal(reference);
    if (!target || (!target.startsWith('.') && !target.startsWith('@/'))) return;
    const stem = target.startsWith('@/') ? 'src/' + target.slice(2) :
      path.posix.normalize(path.posix.join(path.posix.dirname(file),target));
    const possibilities = [stem,...['.ts','.tsx','.native.ts','.native.tsx','.android.tsx','.ios.tsx','.web.tsx','.js','.jsx',
      '/index.ts','/index.tsx','/index.js'].map(extension => stem + extension)];
    for (const candidate of possibilities) if (available.has(candidate)) imports.add(candidate);
  });
  return [...imports].sort();
}

function sourceReachability(graph, starts) {
  const seen = new Set();
  const pending = [...starts];
  while (pending.length) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    pending.push(...(graph.get(file) ?? []));
  }
  return seen;
}

const walk = (node, visit) => { visit(node); ts.forEachChild(node, child => walk(child, visit)); };
const lineOf = (src,node) => src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1;

function classify(repo, file, hasJsx) {
  if (/^src\/features\/admin\/(goodiesConsumer|screens\/content\/konsolissPreview)\//.test(file)) {
    return ['admin', 'consumer-cms-preview', 'cms-representation'];
  }
  if (repo === 'admin') {
    const group = file.match(/^src\/features\/admin\/screens\/([^/]+)/)?.[1] ?? 'admin-shell';
    return ['admin', group, hasJsx ? 'requires-surface-classification' : 'non-jsx'];
  }
  if (file.includes('GoodiesCourier')) return ['courier', 'goodies', hasJsx ? 'requires-surface-classification' : 'non-jsx'];
  if (file.startsWith('src/screens/businessSpace/') || file.startsWith('src/features/BusinessSpace/')) {
    return ['business', 'business-space', businessSourceRoles[path.basename(file)] ?? 'requires-surface-classification'];
  }
  const section = file.match(/^src\/(?:screens|features|navigation|components|lib)\/([^/]+)\//)?.[1];
  const feature = file.includes('/home/discovery/') ? 'marketplace' : section?.toLowerCase() ?? 'shared';
  return ['consumer', feature === 'main' ? 'general' : feature, hasJsx ? 'requires-surface-classification' : 'non-jsx'];
}

function destinations(node, src) {
  const result = new Set();
  walk(node, n => {
    if (open(n) && /^[A-Z]/.test(n.tagName.getText(src))) result.add(n.tagName.getText(src));
  });
  return [...result].slice(0, 12);
}

function branchRoutes(condition, target, src) {
  condition = unwrap(condition);
  if (ts.isCallExpression(condition) && ts.isPropertyAccessExpression(condition.expression) &&
      condition.expression.name.text === 'includes' && condition.arguments.length === 1 &&
      condition.arguments[0].getText(src) === target) {
    const values = array(condition.expression.expression);
    return values?.elements.map(literal).filter(value => value !== undefined) ?? [];
  }
  if (!ts.isBinaryExpression(condition)) return [];
  if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(condition.operatorToken.kind)) {
    return [...branchRoutes(condition.left,target,src), ...branchRoutes(condition.right,target,src)];
  }
  return condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
    condition.left.getText(src) === target && literal(condition.right) !== undefined ? [literal(condition.right)] : [];
}

function unwrap(node) {
  return ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node;
}

function routesFor(src, specs, emit) {
  walk(src, node => {
    for (const [group, type, target, mountName, propValue] of specs) {
      const here = lineOf(src, node);
      if (type === 'mount' && open(node) && node.tagName.getText(src) === target) {
        emit(group,mountName,here,[target],'explicit JSX mount');
      } else if (type === 'literal-prop' && open(node)) {
        const prop = node.attributes.properties.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(src) === target);
        const value = literal(prop?.initializer) ?? prop?.initializer?.getText(src);
        if (value === propValue) emit(group,mountName,here,[node.tagName.getText(src)],target);
      } else if (type === 'assignment' && ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left) &&
        node.left.expression.getText(src) === target) {
        emit(group,node.left.name.text,here,destinations(node.right,src),target);
      } else if (type === 'navigation' && open(node) && node.tagName.getText(src).endsWith('.Screen')) {
        const attrs = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map(p => [p.name.getText(src),p.initializer]));
        const name = literal(attrs.get('name'));
        const component = attrs.get('component');
        if (name) emit(group, name, here, component && ts.isJsxExpression(component) && component.expression ? [component.expression.getText(src)] : [], node.tagName.getText(src));
      } else if (type === 'switch' && ts.isSwitchStatement(node) && node.expression.getText(src) === target) {
        for (const c of node.caseBlock.clauses) {
          if (ts.isCaseClause(c) && literal(c.expression) !== undefined) emit(group, literal(c.expression), lineOf(src,c), destinations(c,src), target);
        }
      } else if (type === 'branch') {
        const render = ts.isIfStatement(node) ? node.thenStatement :
          ts.isConditionalExpression(node) ? node.whenTrue :
          ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? node.right : null;
        const condition = ts.isIfStatement(node) || ts.isConditionalExpression(node) ? node.expression ?? node.condition : render && node.left;
        if (!render || !condition) continue;
        const tags = destinations(render,src);
        for (const route of branchRoutes(condition, target,src)) if (tags.length || ts.isJsxFragment(unwrap(render))) emit(group,route,here,tags,target);
      } else if (type === 'feature-steps' && ts.isVariableDeclaration(node) && node.name.getText(src) === target) {
        for (const feature of array(node.initializer)?.elements ?? []) {
          if (!ts.isObjectLiteralExpression(feature)) continue;
          const fields = new Map(feature.properties.filter(ts.isPropertyAssignment).map(prop => [prop.name.getText(src), prop.initializer]));
          const key = literal(fields.get('key'));
          for (const step of array(fields.get('steps'))?.elements ?? []) {
            if (!ts.isObjectLiteralExpression(step)) continue;
            const titleProperty = step.properties.find(prop => ts.isPropertyAssignment(prop) && prop.name.getText(src) === 't');
            const title = titleProperty && literal(titleProperty.initializer);
            if (key && title) emit(group, `${key}/${title}`, lineOf(src, step), ['ListingWizard'], target);
          }
        }
      } else if ((type === 'object' || type === 'array') && ts.isVariableDeclaration(node) && node.name.getText(src) === target) {
        if (type === 'object' && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
          for (const prop of node.initializer.properties.filter(ts.isPropertyAssignment)) {
            const tags = destinations(prop.initializer,src);
            emit(group,literal(prop.name) ?? prop.name.getText(src),lineOf(src,prop),tags.length ? tags : [prop.initializer.getText(src)],target);
          }
        }
        if (type === 'array') {
          for (const element of array(node.initializer)?.elements ?? []) {
            const key = literal(element) ?? literal(array(element)?.elements[0]);
            if (key !== undefined) emit(group,key,lineOf(src,element),[],target);
          }
        }
      }
    }
  });
}

function collect(root, repo) {
  const sourceFiles = directory => readdirSync(path.join(root,directory),{withFileTypes:true}).flatMap(entry => {
    const file = path.posix.join(directory,entry.name);
    return entry.isDirectory() ? sourceFiles(file) : entry.isFile() ? [file] : [];
  });
  const files = ['App.tsx','index.ts',...sourceFiles('src')].filter(file => existsSync(path.join(root,file)))
    .filter(file => /\.(tsx?|jsx?)$/.test(file) && !/\.d\.ts$/.test(file)).sort();
  const sourceHash = createHash('sha256');
  const surfaces = [], controls = [], paths = [];
  const available = new Set(files);
  const graph = new Map();
  const counts = {};
  const ids = new Map();
  function id(role, feature, key) {
    const base = 'WTX-' + feature.replace(/[^a-z0-9]+/gi,'-').toUpperCase() + '-' +
      {consumer:'C',business:'V',courier:'K',admin:'A'}[role] + '-' + digest(key).slice(0,12);
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base,n);
    return n === 1 ? base : base + '-' + n;
  }
  function total(role, feature, kind) {
    const bucket = counts[role + '/' + feature] ??= {files:0, jsx:0, dispatch:0, overlay:0, control:0, navigation:0, gestureOrLifecycle:0};
    bucket[kind]++;
  }
  for (const file of files) {
    const code = readFileSync(path.join(root,file),'utf8');
    sourceHash.update(file + '\0' + digest(code) + '\n');
    const src = ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true);
    const records = [];
    graph.set(file,localImports(src,file,available));
    let jsx = false;
    walk(src, node => {
      if (open(node)) {
        jsx = true;
        const tag = node.tagName.getText(src);
        const props = node.attributes.properties.filter(ts.isJsxAttribute);
        const handlers = props.map(p => p.name.getText(src)).filter(p => callbackNames.test(p));
        const labels = props.filter(p => /^(accessibilityLabel|accessibilityRole|testID|placeholder|title|label)$/.test(p.name.getText(src)))
          .map(p => [p.name.getText(src), clean(p.initializer?.getText(src) ?? '').slice(0,110)]);
        if (handlers.length || inputTags.test(tag) || props.some(p => p.name.getText(src) === 'accessibilityActions')) {
          records.push(['control',lineOf(src,node),tag,handlers,labels]);
        }
        if (presentationTags.test(tag)) records.push(['overlay',lineOf(src,node),tag]);
      } else if (ts.isCallExpression(node)) {
        const call = node.expression.getText(src);
        const kind = gestureAndLifecycle.test(call) ? 'gestureOrLifecycle' : navigationCall(call) ? 'navigation' : null;
        const argument = node.arguments[0];
        if (kind === 'navigation' && /^(app\.(sheet|go|panel)|nav\.go)$/.test(call) && argument && ts.isConditionalExpression(argument)) {
          const choices = [literal(argument.whenTrue), literal(argument.whenFalse)];
          records.push([kind, lineOf(src, node), call, choices.every(Boolean) ? choices : null]);
        } else if (kind) records.push([kind,lineOf(src,node),call,literal(argument) ?? null]);
      }
    });
    const [role,feature,classification] = classify(repo,file,jsx);
    const sourceClass = classification === 'requires-surface-classification' && anchors[repo][file] ?
      'known-dispatch-host' : classification;
    paths.push([file,role,feature,sourceClass]);
    total(role,feature,'files');
    if (jsx) total(role,feature,'jsx');
    routesFor(src,anchors[repo][file] ?? [],(group,name,line,components,selector) => {
      const routeRole = group === 'app-mode' && name === 'vendor' ? 'business' :
        group === 'app-mode' && name === 'courier' ? 'courier' : role;
      const domain = group === 'buyer-host' ? (/^wallet/i.test(name) ? 'wallet' :
        /^(flyz|frenzies|goodies|woulib|stayz|gatherz|glowz|prezo|habita|services|rideza|bidz|artsLits|konsoliss)/.exec(name)?.[1] ?? 'general') : group;
      const key = [repo,file,group,name,components.join(',')].join(':');
      surfaces.push([id(routeRole,domain,key),repo,routeRole,domain,'dispatch',file,line,name,components,selector,'NOT_AUDITED']);
      total(routeRole,domain,'dispatch');
    });
    for (const [kind,line,...info] of records) {
      total(role,feature,kind);
      const key = JSON.stringify([repo,file,kind,info]);
      if (kind === 'overlay') surfaces.push([id(role,feature,key),repo,role,feature,kind,file,line,info[0],[],'JSX candidate','NOT_AUDITED']);
      else controls.push([id(role,feature,key),repo,role,feature,kind,file,line,...info]);
    }
  }
  for (const file of Object.keys(anchors[repo])) {
    if (!files.includes(file)) throw new Error('Missing census anchor ' + repo + ':' + file);
  }
  const seen = sourceReachability(graph, ['index.ts','App.tsx'].filter(file => available.has(file)));
  const sources = paths.map(row => [...row, seen.has(row[0]) ? 'entry-import-chain' : 'needs-import-trace']);
  return {paths:sources, surfaces, controls, counts, sourceDigest:sourceHash.digest('hex')};
}

function output(file, meta, rows) {
  const destination = path.join(register,file);
  const data = JSON.stringify(meta,null,2).slice(0,-2) + ',\n  "records": [\n' +
    rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]\n}\n';
  if (checking) {
    if (!existsSync(destination) || readFileSync(destination,'utf8') !== data) throw new Error('Regenerate ' + file + ' for the current sources.');
  } else writeFileSync(destination,data);
}

function checkRuntimeEvidence(surfaces, controls) {
  const runtime = JSON.parse(readFileSync(path.join(register, 'RUNTIME_RECONCILIATION.json'), 'utf8'));
  const sourceIds = new Set(surfaces.map(([id]) => id));
  const seen = new Set();
  for (const record of runtime.surfaces) {
    const {candidateId} = record;
    if (!sourceIds.has(candidateId)) throw new Error(`Runtime source ID ${candidateId} is missing from the census.`);
    if (seen.has(candidateId)) throw new Error(`Runtime source ID ${candidateId} has more than one record.`);
    seen.add(candidateId);
    for (const [field, evidence] of Object.entries(record)) {
      if (/evidence$/i.test(field) && !/^https?:\/\//.test(evidence) && !existsSync(path.join(register, evidence))) {
        throw new Error(`Runtime source ID ${candidateId} refers to missing evidence ${evidence}.`);
      }
    }
  }
  const canonicalIds = new Set();
  const reconciledCandidates = new Set();
  const controlSourceIds = new Set(controls.filter(row => row[4] === 'control').map(([id]) => id));
  const controlTestIds = new Set(controls.filter(row => row[4] === 'control').flatMap(row =>
    row[9].filter(([prop]) => prop === 'testID').map(([, value]) => /^['"]([^'"]+)['"]$/.exec(value)?.[1])));
  for (const {id, candidateIds, controls: testIds = [], controlCandidateIds = []} of runtime.canonicalRoutes ?? []) {
    if (canonicalIds.has(id) || !candidateIds.length) throw new Error(`Invalid canonical route ${id}.`);
    canonicalIds.add(id);
    for (const candidate of candidateIds) {
      if (!sourceIds.has(candidate) || reconciledCandidates.has(candidate)) throw new Error(`Reconcile ${id} source candidate ${candidate}.`);
      reconciledCandidates.add(candidate);
    }
    for (const testId of testIds) {
      if (!controlTestIds.has(testId)) throw new Error(`Canonical route ${id} refers to missing control ${testId}.`);
    }
    for (const controlId of controlCandidateIds) {
      if (!controlSourceIds.has(controlId)) throw new Error(`Canonical route ${id} refers to missing control candidate ${controlId}.`);
    }
  }
  const drawers = JSON.parse(readFileSync(path.join(register, 'WP02_ADMIN_DRAWER_RECONCILIATION.json'), 'utf8'));
  const registrations = new Map(surfaces.filter(row => row[1] === 'admin' && row[3] === 'admin-drawers')
    .map(([id, , , , , file, line, key, [renderer]]) => [key, {id, file, line, renderer}]));
  const remainingKeys = new Set(registrations.keys());
  for (const {candidateId, key, renderer, file, line, status} of drawers.registrations) {
    const source = registrations.get(key);
    if (!remainingKeys.delete(key) || source.id !== candidateId || source.renderer !== renderer || source.file !== file || source.line !== line) {
      throw new Error(`Reconcile the Admin ${key} drawer disposition with its source registration.`);
    }
    if ((status === 'MOUNTED_WEB') !== seen.has(candidateId)) {
      throw new Error(`Reconcile runtime evidence for the Admin ${key} drawer.`);
    }
  }
  if (remainingKeys.size) throw new Error(`Classify the remaining Admin drawer keys: ${[...remainingKeys].join(', ')}.`);
  for (const {key} of drawers.unresolvedDispatches) {
    if (registrations.has(key)) throw new Error(`The Admin ${key} dispatch now has a drawer factory.`);
  }
}

function checkBusinessTargets(surfaces, controls) {
  const keys = group => new Set(surfaces.filter(row => row[3] === group).map(row => row[7]));
  const sheetKeys = keys('business-sheets');
  const pageKeys = keys('business-dispatch');
  const panelKeys = keys('business-panels');
  const dispatchers = new Map([['app.sheet', sheetKeys], ['app.go', pageKeys], ['nav.go', pageKeys], ['app.panel', panelKeys]]);
  for (const [, , role, , , file, line, call, target] of controls) {
    const registered = dispatchers.get(call);
    if (role !== 'business' || !registered || target === null) continue;
    for (const key of [].concat(target)) {
      if (!registered.has(key)) throw new Error(`The Business Space ${call} target ${key} at ${file}:${line} is missing from its host.`);
    }
  }
}

const c = collect(consumer,'consumer');
const a = collect(admin,'admin');
const surfaces = [...c.surfaces, ...a.surfaces];
const meta = {schema:version, phase:'WP-02', scope:'static-source-candidates', sourceDigests:{consumer:c.sourceDigest,admin:a.sourceDigest}};
const summary = {schema:version, sourceDigests:meta.sourceDigests, anchors:Object.fromEntries(Object.entries(anchors).map(([repo,values])=>[repo,Object.keys(values)])), counts:{consumer:c.counts,admin:a.counts}};
output('MASTER_SCREEN_INVENTORY.json',{...meta, summaries:summary.counts,
  columns:['id','repo','role','featureOrHost','kind','file','line','routeOrTag','components','selector','acceptance']},surfaces);
output('INTERACTION_INVENTORY.json',{...meta,
  columns:['id','repo','role','feature','kind','file','line','tagOrCall','handlersOrTarget','labelProps'],
  acceptance:'NOT_AUDITED'},[...c.controls,...a.controls]);
output('SOURCE_SURFACE_CLASSIFICATION.json',{...meta,
  columns:['repo','file','role','feature','classification','staticEntryTrace']},[...c.paths.map(x=>['consumer',...x]),...a.paths.map(x=>['admin',...x])]);
if (checking) {
  checkRuntimeEvidence(surfaces, [...c.controls, ...a.controls]);
  checkBusinessTargets(surfaces, c.controls);
  for (const [file, role, , classification] of c.paths) {
    if (role === 'business' && classification === 'requires-surface-classification') {
      throw new Error(`Classify the Business Space source file ${file} in the workspace trace.`);
    }
  }
}
console.log(JSON.stringify(summary,null,2));
