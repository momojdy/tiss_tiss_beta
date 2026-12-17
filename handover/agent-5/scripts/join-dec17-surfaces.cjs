const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(process.argv[2] ?? process.cwd());
const inventory = require(path.join(root, 'docs/production-readiness/MASTER_SCREEN_INVENTORY.json'));
const interactions = require(path.join(root, 'docs/production-readiness/INTERACTION_INVENTORY.json'));
const byId = new Map(inventory.records.map(row => [row[0], row]));
const reviewParents = ['WTX-ADMIN-HOST-A-a1980e987516'];
const finance = 'WTX-ADMIN-HOST-A-c18cae48f4fb';
const dictionary = 'WTX-CONTENT-SECTIONS-A-f584277ddb7b';
const wallet = 'src/screens/Wallet/';
const profile = 'src/screens/Main/profilePreview/';
const admin = 'src/features/admin/screens/';
const business = 'src/screens/businessSpace/';
const group = (feature, route) => inventory.records.filter(row => row[3] === feature && route(row[7])).map(row => row[0]);
const exact = (...routeNames) => route => routeNames.includes(route);
const scopes = [
  ['CASH-IN', [...group('wallet-funding', exact('cash-in', 'cash-in/filters')), finance, dictionary],
    [wallet+'WalletTopupDirectory.tsx', admin+'finance/WalletPolicyEditor.tsx']],
  ['REMITTANCE', [...group('wallet-funding', exact('cash-in/remittance')), finance, dictionary],
    [wallet+'WalletRemittanceScreen.tsx', admin+'finance/WalletPolicyEditor.tsx']],
  ['SPOTLIGHT', [...group('wallet-funding', exact('cash-in/spotlight')), dictionary],
    [wallet+'WalletTopupDirectory.tsx', 'src/components/guide/SpotlightGuide.tsx']],
  ['UTILITY', [...group('wallet-utility', () => true), dictionary], [wallet+'WalletUtilityScreen.tsx']],
  ['ACCOUNT', [...group('wallet', exact('walletSettings', 'walletPersonalInfo')), 'WTX-WALLET-C-01f016470499', ...reviewParents],
    [wallet+'WalletLifecycleScreen.tsx', wallet+'WalletSettingsScreen.tsx', wallet+'WalletIdentityScreen.tsx', wallet+'WalletPersonalInfoScreen.tsx']],
  ['WALLET-POLICY', [...group('wallet', exact('walletFunding')), finance],
    [wallet+'WalletFundingScreen.tsx', admin+'finance/WalletPolicyEditor.tsx']],
  ['WALLET-RESTRICTIONS', [...group('wallet', exact('wallet', 'walletFunding')), 'WTX-ADMIN-PEOPLE-A-db1c30740c77'],
    [wallet+'WalletHomeScreen.tsx', 'src/features/admin/overlays/PeopleDrawers.tsx']],
  ['WALLET-REVIEWS', [...group('wallet', exact('walletSettings', 'walletFunding')), ...reviewParents],
    [wallet+'WalletWithdrawalLimit.tsx', wallet+'WalletIdentityScreen.tsx', admin+'people/WalletReviews.tsx']],
  ['WALLET-ACTIVITY', [...group('wallet', exact('walletHistory', 'walletRecentActivity', 'walletActivityDetail', 'walletInsights')), finance],
    [wallet+'WalletActivityScreen.tsx', wallet+'WalletInsightsScreen.tsx']],
  ['WALLET-NOTIFICATIONS', [...group('wallet', exact('walletNotifications', 'walletSettings')), dictionary],
    [wallet+'WalletNotificationsScreen.tsx', wallet+'WalletNotificationSettingsScreen.tsx']],
  ['FINANCE', [finance, 'WTX-ADMIN-DRAWERS-A-08db27f289e0', 'WTX-ADMIN-DRAWERS-A-4ac095404ea8',
    'WTX-ADMIN-DRAWERS-A-5473e245ed3d', 'WTX-ADMIN-DRAWERS-A-52753ffee236', 'WTX-ADMIN-DRAWERS-A-3f4d9578a55d',
    'WTX-BUSINESS-TABS-V-77c621e67368'],
    [admin+'finance/FinanceScreen.tsx', 'src/features/admin/overlays/TransactionDrawers.tsx', business+'BusinessSpaceMarketplaceScreens.tsx']],
  ['SOCIAL-PROFILE', [...group('profile-preview', exact('social', 'private', 'privacy', 'connections', 'connectionNotices',
    'edit', 'editField', 'connectionPerson')), 'WTX-ADMIN-PEOPLE-A-db1c30740c77'],
    [profile+'MeProfilePreviewEntry.tsx', profile+'MemberProfileEditor.tsx', 'src/screens/Main/mainProfilePrivacyScreen.tsx']],
  ['CREATOR-WORKS', group('profile-preview', exact('creator', 'work-drafts', 'compose', 'media', 'detail')),
    [profile+'MeProfilePreviewEntry.tsx', profile+'CreatorWorkSheets.tsx']],
  ['DISCUSSION', [...group('profile-preview', exact('detail')), 'WTX-GENERAL-C-f5ea411b2a73', 'WTX-GENERAL-C-f5ea411b2a73-2'],
    [profile+'ContentDiscussion.tsx']],
  ['CREATOR-ANALYTICS', group('profile-preview', exact('creator-analytics')), [profile+'CreatorAnalytics.tsx']],
  ['WISHLIST', [...group('profile-preview', exact('goodies-wishlist', 'wish-recognition')), 'WTX-MARKETPLACE-C-c8cd16a67741'],
    [profile+'GoodiesWishlist.tsx', profile+'ProfileWishesScreen.tsx', profile+'WishCheckout.tsx']],
  ['MERCHANT-AUTHORITY', ['WTX-BUSINESS-DISPATCH-V-f734a28be402', 'WTX-BUSINESS-SHEETS-V-a7ba5aef2705',
    'WTX-BUSINESS-TABS-V-1cc538793056', 'WTX-ADMIN-PEOPLE-A-f5f5f39141da'],
    [business+'BusinessSpaceAccountScreens.tsx', business+'BusinessSpaceApplication.tsx', business+'BusinessSpaceSheets.tsx']],
  ['STAFF-AND-EXPORT', ['WTX-BUSINESS-DISPATCH-V-88a762976370', 'WTX-ADMIN-PEOPLE-A-65e6f80bd0ac',
    'WTX-ADMIN-PEOPLE-A-f76f838a5275', 'WTX-ADMIN-DRAWERS-A-ffc38ac1a69a'],
    [business+'BusinessSpaceAccountScreens.tsx', admin+'people/PermissionsPanels.tsx', 'src/features/admin/overlays/GrantDrawers.tsx']],
];

const delta = scopes.map(([operation, screenIds, files]) => {
  assert(screenIds.length, operation);
  const screens = [...new Set(screenIds)].map(id => {
    const row = byId.get(id);
    assert(row, id);
    return { id, role: row[2], route: row[7] };
  });
  const sourceControls = files.map(file => ({
    file,
    interactionIds: interactions.records.filter(row => row[5] === file).map(row => row[0]),
  }));
  assert(sourceControls.some(entry => entry.interactionIds.length), operation);
  return { operation, screens, sourceControls };
});

process.stdout.write(JSON.stringify({
  screens: inventory.records.length,
  interactions: interactions.records.length,
  scope: 'Existing source IDs only. Admin Wallet reviews/policy and Creator moderation lack dedicated census IDs. Control lists are file scopes and can contain neighboring operations. A file with no matched controls remains an inventory gap.',
  delta,
}, null, 2) + '\n');
