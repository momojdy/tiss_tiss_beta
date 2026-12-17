const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const serve = require('../../../scripts/serve-census-export.cjs');
const { id: owner, visit } = require('./fixture.cjs');

const root = process.argv[2];
const out = process.argv[3];
if (!root || !out) throw new Error('Pass the Expo web export and a new evidence directory.');
const kind = process.env.VISUAL_CASE || 'wallet';
const mode = process.env.VISUAL_MODE || 'light';
const locale = process.env.VISUAL_LOCALE || 'en';
const activityProbe = kind === 'activity-copy';
const pairedCopyProbe = kind === 'paired-copy';
const managedCopyProbe = kind === 'managed-copy' || pairedCopyProbe;
const fixtureContacts = 'Fixture contacts ' + locale;
const cmsDictionary = require('../../../src/content/accountSurfaceCopy.json');
const frenchFixture = {
  Utility: 'Services publics',
  'Electric Utilities': 'Électricité',
  'Search biller here': 'Rechercher un fournisseur',
  'Review Bill': 'Vérifier la facture',
};
const languageMarker = { en: 'EN', ht: 'HT', fr: 'FR', es: 'ES', 'zh-Hans': '简体' };
const fixtureLabel = source => locale === 'fr' && frenchFixture[source] || languageMarker[locale] + ' · ' + source;
const languages = { en:'English', ht:'Kreyòl Ayisyen', fr:'Français', es:'Español', 'zh-Hans':'简体中文' };
assert(locale in languages);
const narrow = mode === 'dark';
const viewport = narrow ? { width: 320, height: 658 } : { width: 430, height: 932 };
const transaction = { id: '10000000-0000-4000-8000-000000000399', activity_category: 'money',
  source_feature: 'Wallet', direction: 'credit', money_amount: 12.35, money_currency: 'USD',
  status: 'completed', title: 'Synthetic Activity payment', subtitle: 'Offline Wallet fixture',
  reference_id: 'TEST-ACTIVITY-399', created_at: '2026-12-17T06:00:00Z' };
const activityLabels = locale === 'zh-Hans'
  ? { filter: '测试付款', empty: '此筛选条件下没有测试交易', completed: '测试完成' }
  : { filter: 'Fixture payments', empty: 'No matching sample activity', completed: 'Fixture completed' };
const activityRoutes = [];
const server = serve(path.resolve(root));
const cases = [];
const screenshots = [];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const setupPage = kind.startsWith('guide') ? page => page.addInitScript(missingAnchor => {
      const BaseObserver = window.ResizeObserver;
      let paused = false;
      const held = [];
      window.holdWalletGuideLayout = () => { paused = true; };
      window.releaseWalletGuideLayout = () => {
        paused = false;
        held.splice(0).forEach(run => run());
      };
      window.ResizeObserver = class extends BaseObserver {
        constructor(report) {
          super((entries, observer) => {
            const discard = entry => missingAnchor && (
              /^(Over-the-Counter|Global Banks and Partners),/.test(entry.target.getAttribute('aria-label') || '') ||
              entry.target.firstElementChild?.textContent === 'How would you like to cash in?'
            );
            const accepted = entries.filter(entry => !discard(entry));
            const postpone = entry => paused && entry.target.closest('[data-testid="wallet-topup-guide"]');
            const later = accepted.filter(postpone);
            const now = accepted.filter(entry => !postpone(entry));
            if (now.length) report(now, observer);
            if (later.length) held.push(() => report(later, observer));
          });
        }
      };
    }, kind==='guide-missing') : undefined;
    const handleActivity = async ({ route, method, endpoint, respond }) => {
      if (method !== 'POST') return false;
      const payload = route.request().postDataJSON();
      if (endpoint === '/functions/v1/wantiss-public-content') {
        const stored = locale === 'zh-Hans' ? 'zh-CN' : locale;
        const legacy = locale === 'zh-Hans' && payload.locale === 'zh-Hans';
        const fields = payload.locale === stored ? {
          copy_wallet_activity_filter_payments: activityLabels.filter,
          copy_wallet_activity_empty_history: activityLabels.empty,
          ...(locale === 'zh-Hans' ? {} : { copy_wallet_activity_status_completed: activityLabels.completed }),
        } : legacy ? { copy_wallet_activity_filter_payments: '历史测试付款',
          copy_wallet_activity_status_completed: activityLabels.completed } : null;
        await respond({ assets: [], content: fields ? [{ locale: payload.locale, version: 1,
          content_key: 'dictionary.account.wallet.walletactivityscreen', payload: fields,
          updated_at: '2026-12-17T00:00:00Z' }] : [] });
        return true;
      }
      if (endpoint.endsWith('/get_my_wallet_activity_page')) {
        assert.equal(payload.p_expected_owner, owner);
        activityRoutes.push(payload.p_filter);
        await respond(payload.p_filter === 'points' ? [] : [transaction]);
        return true;
      }
      if (endpoint.endsWith('/get_my_wallet_activity_detail')) {
        assert.equal(payload.p_activity_id, transaction.id);
        assert.equal(payload.p_activity_category, 'money');
        await respond([transaction]);
        return true;
      }
      if (endpoint.endsWith('/get_my_wallet_notifications')) {
        await respond([{ id: '10000000-0000-4000-8000-000000000398', title: 'Synthetic Wallet notice',
          body: 'Offline transaction notice', notification_type: 'money_received', read: true,
          reference_id: 'wallet_transaction:' + transaction.id, metadata: {}, created_at: transaction.created_at }]);
        return true;
      }
      return false;
    };
    const handle = activityProbe ? handleActivity : managedCopyProbe ? async ({ route, method, endpoint, respond }) => {
      if (method !== 'POST' || endpoint !== '/functions/v1/wantiss-public-content') return false;
      const { locale: requested } = route.request().postDataJSON();
      const content = requested === locale ? [{
        content_key: 'dictionary.account.wallet.wallethomescreen',
        locale: requested,
        version: 1,
        updated_at: '2026-12-17T00:00:00Z',
        payload: { copy_b450645debe2: fixtureContacts },
      }] : [];
      if (pairedCopyProbe && requested === locale) {
        const fixtures = {
          walletutilityscreen: ['Utility', 'View All', 'Categories', 'Electric Utilities', 'Search biller here',
            'No billers match your search.', 'Review Bill', 'Total (sample)', 'Next'],
          wallettopupdirectory: ['How would you like to cash in?', 'Cashing in to your Wantiss Wallet'],
        };
        for (const [screen, strings] of Object.entries(fixtures)) {
          const contentKey = 'dictionary.account.wallet.' + screen;
          const fields = cmsDictionary.find(entry => entry.key === contentKey)?.fields ?? [];
          const payload = {};
          for (const source of strings) {
            const field = fields.find(item => item.fallback === source);
            assert(field, 'Missing fixture binding for ' + source);
            payload[field.id] = fixtureLabel(source);
          }
          content.push({ content_key: contentKey, payload, locale: requested, version: 1,
            updated_at: '2026-12-17T00:00:00Z' });
        }
      }
      await respond({ content, assets: [] });
      return true;
    } : undefined;
    await visit({ origin, viewport, language:languages[locale], reducedMotion: narrow ? 'reduce' : 'no-preference', setupPage, handle, exercise: async ({page, button, label}) => {
      const header = page.getByTestId('wallet-page-header');
      const guide = page.getByTestId('wallet-topup-guide');
      const save = async state => {
        const file = mode + '-' + state + '.png';
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(out, file), animations: 'disabled' });
        screenshots.push({ file, state, viewport, theme: mode, mode: narrow ? 'reduced motion' : 'regular motion' });
      };
      async function walletHeader(title, weight) {
        const subject = header.getByText(title, { exact: true });
        await subject.waitFor();
        const geometry = await subject.evaluate(node => {
          const s = getComputedStyle(node);
          return { weight: s.fontWeight, background: getComputedStyle(node.parentElement).backgroundColor,
            height: node.parentElement.getBoundingClientRect().height, viewport: document.documentElement.scrollWidth };
        });
        assert.equal(geometry.height, 100, title);
        assert.equal(geometry.viewport, viewport.width);
        if (weight) assert.equal(geometry.weight, weight, title);
        cases.push({ feature: title, ...geometry });
        return geometry;
      }
      const back = () => button('Back', header).click();
      await page.getByTestId('home-dock-me').click();
      await label('Wallet').click();
      await button('Cash In').waitFor();
      if (narrow) {
        await page.getByTestId('wallet-quick-menu').click();
        const menu = page.getByTestId('wallet-quick-menu-sheet');
        await menu.waitFor();
        await menu.getByText(/dark/i).filter({ visible: true }).first().click();
        await menu.waitFor({ state: 'hidden' });
      }
      if (activityProbe) {
        await button('Account').click();
        await walletHeader('Wallet account', '400');
        await button('Transaction history').click();
        await walletHeader('Transaction history');
        const payments = button(activityLabels.filter);
        const initialButtonColor = await payments.evaluate(node => getComputedStyle(node).backgroundColor);
        if (process.env.EXPECT_ACTIVITY_ARIA === '1') assert.equal(await payments.getAttribute('aria-pressed'), 'false');
        await payments.click();
        await label(activityLabels.completed).waitFor();
        const selectedButtonColor = await payments.evaluate(node => getComputedStyle(node).backgroundColor);
        assert.notEqual(selectedButtonColor, initialButtonColor);
        await button(/^Synthetic Activity payment/).click();
        await walletHeader('Transaction details');
        await page.getByText(/TEST-ACTIVITY-399/).waitFor();
        await back();
        await walletHeader('Transaction history');
        assert.equal(await payments.evaluate(node => getComputedStyle(node).backgroundColor), selectedButtonColor);
        const accessibleSelection = await payments.getAttribute('aria-pressed');
        if (process.env.EXPECT_ACTIVITY_ARIA === '1') assert.equal(accessibleSelection, 'true');
        await button('Rewards').click();
        await label(activityLabels.empty).waitFor();
        if (process.env.EXPECT_ACTIVITY_ARIA === '1') {
          assert.equal(await payments.getAttribute('aria-pressed'), 'false');
          assert.equal(await button('Rewards').getAttribute('aria-pressed'), 'true');
        }
        await back();
        await walletHeader('Wallet account', '400');
        await back();
        await button('Cash In').waitFor();
        const noticeTitle = locale === 'zh-Hans' ? '通知' : 'Notifications';
        await button('Notifications').click();
        await walletHeader(noticeTitle);
        await label('Synthetic Wallet notice').click();
        await label('View full details').click();
        await walletHeader('Transaction details');
        await page.getByText(/TEST-ACTIVITY-399/).waitFor();
        await back();
        await walletHeader(noticeTitle);
        await label('Synthetic Wallet notice').waitFor();
        await back();
        await button('Cash In').waitFor();
        assert(activityRoutes.includes('payments') && activityRoutes.includes('points'));
        cases.push({ locale, retainedHistoryFilter: true, accessibleSelection, localizedEmptyHistory: true, notificationDetailReturn: true,
          ...(locale === 'zh-Hans' ? { storedChineseWins: true, scriptTaggedStatusFillsGap: true } : {}) });
        return;
      }
      if (kind === 'details') {
        await button('Account').click();
        await walletHeader('Wallet account','400');
        await button(/^Nationality:/).click();
        await label('What’s your nationality?').waitFor();
        await page.getByRole('switch',{name:'Dual nationality',exact:true}).waitFor();
        await button('Close nationality picker').click();
        await button('Account details').click();
        await walletHeader('Account details');
        await back();
        await button('Transaction history').click();
        await walletHeader('Transaction history');
        await button(/^Synthetic Wallet entry/).click();
        await walletHeader('Transaction details');
        await label('TEST-FIXTURE-399').or(page.getByText(/TEST-FIXTURE-399/)).first().waitFor();
        if (narrow) await save('transaction-details');
        await back();
        await back();
        await back();
        await button('Contacts').click();
        await walletHeader('Wallet contacts');
        await page.getByRole('textbox',{name:'Search contacts'}).fill('No test member matches');
        await back();
        await button('Insights').click();
        await walletHeader('Wallet insights');
        await label('Cash flow').waitFor();
        await page.getByRole('tab').first().click();
        await label('Cash flow').waitFor();
        await back();
        await button('Cash In').click();
        await walletHeader('Cash In','400');
        await label('MoneyGram').click();
        await walletHeader('International remittance');
        await button('Next').click();
        assert((await page.getByRole('alert').count())>0);
        await button('Use sample details').click();
        await button('Next').click();
        await walletHeader('Review sample claim');
        await button('Done').click();
        await walletHeader('Cash In','400');
        await page.getByRole('textbox',{name:'Search cash in partners'}).fill('card');
        await button("Credit or debit card").click();
        const amount = page.getByRole('textbox',{name:'Top-up amount in USD'});
        await amount.fill('20.00');
        await button('Review top-up').click();
        await label('Total to pay').waitFor();
        await button('Continue to Stripe').waitFor();
        assert.equal(await page.getByText('20.00 USD',{exact:true}).count(),2);
        await label('0.00 USD').waitFor();
        await button('Edit amount').click();
        assert.equal(await amount.inputValue(),'20.00');
        cases.push({ feature:'Card funding review and edit return', amount:'USD 20.00', providerInvoked:false });
        return;
      }
      if (pairedCopyProbe) {
        await button(fixtureContacts).waitFor();
        await button('Cash In').click();
        await walletHeader('Cash In', '400');
        await label(fixtureLabel('How would you like to cash in?')).waitFor();
        await button('Top-up help').click();
        await guide.waitFor();
        const guideTitle = guide.getByText(fixtureLabel('Cashing in to your Wantiss Wallet'), { exact: true });
        await guideTitle.waitFor();
        const guideBox = await guideTitle.boundingBox();
        assert(guideBox && guideBox.x >= 0 && guideBox.x + guideBox.width <= viewport.width + 1);
        await back();
        await guide.waitFor({ state: 'detached' });
        await back();
        await button('Utility').click();
        await walletHeader(fixtureLabel('Utility'), '400');
        await button(fixtureLabel('View All')).click();
        await walletHeader(fixtureLabel('Categories'), '400');
        await button(fixtureLabel('Electric Utilities')).click();
        await walletHeader(fixtureLabel('Electric Utilities'), '400');
        const search = page.getByRole('textbox', { name: fixtureLabel('Search biller here'), exact: true });
        await search.fill('No test biller matches');
        await label(fixtureLabel('No billers match your search.')).waitFor();
        const emptyBounds = await label(fixtureLabel('No billers match your search.')).boundingBox();
        assert(emptyBounds && emptyBounds.x >= 0 && emptyBounds.x + emptyBounds.width <= viewport.width + 1);
        await search.fill('CENECO');
        await button(/^CENECO/).first().click();
        const amount = page.getByRole('textbox', { name: 'Bill amount in PHP' });
        await amount.fill('123');
        await page.getByPlaceholder('Enter 5-10 Digit Account Number', { exact: true }).fill('123456789');
        await page.getByPlaceholder('Enter Account Name', { exact: true }).fill('Visual Sample');
        await button(fixtureLabel('Next')).click();
        await walletHeader(fixtureLabel('Review Bill'), '400');
        await label(fixtureLabel('Total (sample)')).waitFor();
        await label('PHP 133.00').waitFor();
        await label('Design preview only. No payment will be submitted or funds deducted.').waitFor();
        assert.equal(await page.getByText('123456789', { exact: true }).count(), 0);
        await back();
        assert.equal(await amount.inputValue(), '123');
        cases.push({ locale, managedSpotlight: true, managedUtilitySearch: true, reviewTotal: 'PHP 133.00',
          draftPreserved: true });
        return;
      }
      if(kind==='wallet-copy' || managedCopyProbe){
        if (managedCopyProbe) await button(fixtureContacts).waitFor();
        await button('Cash In').click();
        await walletHeader('Cash In','400');
        await label('How would you like to cash in?').waitFor();
        await back();
        await button('Utility').click();
        await walletHeader('Utility','400');
        await button('View All').click();
        await walletHeader('Categories','400');
        await button('Electric Utilities').click();
        await walletHeader('Electric Utilities','400');
        await page.getByRole('textbox',{name:'Search biller here'}).waitFor();
        cases.push({ locale, ...(managedCopyProbe ? { registeredFixtureLabel: fixtureContacts } : {}),
          finding: 'Current Cash In and Utility labels use their source fallback in the fixture' });
        return;
      }
      if (kind === 'wallet') await save('wallet-home');
      await button('Cash In').click();
      const funding = await walletHeader('Cash In', '400');
      if (narrow) assert.notEqual(funding.background, 'rgb(245, 248, 243)');
      if (!narrow) assert.equal(funding.background, 'rgb(245, 248, 243)');

      if (kind.startsWith('guide')) {
        const help = button('Top-up help');
        const open = async () => {
          await help.click();
          await guide.waitFor();
        };
        let lastAdvance = 0;
        const advance = async (duplicate = false) => {
          const elapsed = Date.now() - lastAdvance;
          if (elapsed < 270) await new Promise(resolve => setTimeout(resolve, 270 - elapsed));
          const next = button('Continue', guide);
          if (duplicate) await next.evaluate(node => { node.click(); node.click(); });
          else await next.click();
          lastAdvance = Date.now();
        };
        const step = async (title, verifyBounds = true) => {
          const text = guide.getByText(title, { exact: true });
          await text.waitFor();
          await page.waitForFunction(node => {
            for (let el = node; el; el = el.parentElement) {
              if (el.getAttribute('data-testid') === 'wallet-topup-guide') break;
              if (Number(getComputedStyle(el).opacity) < 0.97) return false;
            }
            return true;
          }, await text.elementHandle());
          if (verifyBounds) {
            const bubble = await text.boundingBox();
            const bounds = await guide.boundingBox();
            assert(bubble.x >= bounds.x && bubble.x + bubble.width <= bounds.x + bounds.width + 1, title);
            assert(bubble.y >= bounds.y && bubble.y + bubble.height <= bounds.y + bounds.height + 1, title);
          }
          cases.push({ step: title });
        };
        if(kind==='guide-missing'){
          await open();
          await step('Cashing in to your Wantiss Wallet');
          const halo = await guide.evaluate(node => [...node.querySelectorAll('div')].some(element => {
            const border = getComputedStyle(element).borderTopColor;
            return border==='rgb(180, 227, 160)' || border==='rgb(209, 234, 197)';
          }));
          assert.equal(halo,false,'The missing-anchor fallback must not highlight another control');
          await button('Close information guide',guide).click();
          await guide.waitFor({state:'detached'});
          cases.push({step:'Missing overview measurement falls back to a dismissible card without a halo'});
          return;
        }
        await page.evaluate(() => window.holdWalletGuideLayout());
        await open();
        const initial = guide.getByText('Cashing in to your Wantiss Wallet', { exact: true });
        await initial.waitFor();
        try {
          await button('Tap to continue', guide).first().evaluate(node => { node.click(); node.click(); });
          assert.equal(await guide.getByText('From cash to Wantiss!', { exact: true }).count(), 0);
          assert(await initial.evaluate(node => {
            for (let element = node; element && !element.hasAttribute('data-testid'); element = element.parentElement) {
              if (Number(getComputedStyle(element).opacity) === 0) return true;
            }
            return false;
          }));
          cases.push({ step: 'Delayed initial layout stays invisible and ignores rapid advance' });
        } finally {
          await page.evaluate(() => window.releaseWalletGuideLayout());
        }
        await step('Cashing in to your Wantiss Wallet');
        await save('cash-in-spotlight');
        await advance(true);
        await step('From cash to Wantiss!');
        await advance();
        await step('Cash in from anywhere, anytime!');
        await button('Close information guide', guide).click();
        await guide.waitFor({ state: 'detached' });
        await button(/^Over-the-Counter,/).click();
        await open();
        await step('Cash in via code or barcode');
        await advance();
        await step('Find a cash in partner');
        await back();
        await guide.waitFor({ state: 'detached' });
        await page.getByRole('tab', { name: 'Local Banks' }).click();
        await open();
        await step('Link your bank account here!');
        await advance();
        await step('Cash in via your bank’s app or site');
        await advance();
        await step('Not on the list? Not a problem!');
        const waitBeforeDone = 270 - (Date.now() - lastAdvance);
        if(waitBeforeDone>0)await new Promise(resolve=>setTimeout(resolve,waitBeforeDone));
        await button('Done', guide).click();
        await guide.waitFor({ state: 'detached' });
        await page.getByRole('tab', { name: 'Global Partners' }).click();
        await open();
        await step('Cash in with global partners');
        await advance();
        await step('Get funds from banks abroad!');
        await back();
        await guide.waitFor({ state: 'detached' });
        return;
      }

      await button(/^Over-the-Counter,/).click();
      assert.equal(await page.getByRole('button', { name: 'Supermarkets', exact: true }).count(), 1);
      await button('Filter cash in partners').click();
      await page.getByRole('checkbox', { name: 'Supermarkets', exact: true }).click();
      await button('Close').click();
      await button('Supermarkets').click();
      await label('Partner listings for this category will appear here once configured.').waitFor();
      await back();
      await back();
      await button(/^Local Banks,/).click();
      const expand = button(/Linked Account Cash In/);
      const linked = button('Link Bank Account');
      await linked.waitFor();
      const beforeExpanded = await expand.getAttribute('aria-expanded');
      await expand.click();
      await linked.waitFor({ state: 'hidden' });
      const afterExpanded = await expand.getAttribute('aria-expanded');
      await expand.click();
      await linked.waitFor();
      if (process.env.EXPECT_CASHIN_ARIA==='1') {
        assert.deepEqual([beforeExpanded, afterExpanded], ['true','false']);
        assert.equal(await page.getByRole('tab', { name:'Local Banks' }).getAttribute('aria-selected'), 'true');
      }
      cases.push({ feature: 'Local Banks expansion', beforeExpanded, afterExpanded });
      await back();
      await back();
      await button('Withdraw').click();
      await walletHeader('Withdraw');
      await label('Where to withdraw').waitFor();
      await back();

      await button('Utility').click();
      await walletHeader('Utility', '400');
      await save('utility');
      await button('View All').click();
      await walletHeader('Categories', '400');
      assert.equal(await page.getByRole('button', { name: 'Others', exact: true }).count(), 1);
      await button('Electric Utilities').click();
      await walletHeader('Electric Utilities', '400');
      const search = page.getByRole('textbox', { name: 'Search biller here' });
      await search.fill('No sample biller matches');
      await label('No billers match your search.').waitFor();
      await search.fill('CENECO');
      await button(/^CENECO/).first().click();
      await page.getByRole('textbox', { name: 'Bill amount in PHP' }).fill('123');
      assert.equal(await button('Next').isDisabled(), true);
      await page.getByPlaceholder('Enter 5-10 Digit Account Number', { exact: true }).fill('123456789');
      await page.getByPlaceholder('Enter Account Name', { exact: true }).fill('Visual Sample');
      await button('Next').click();
      await walletHeader('Review Bill', '400');
      await label('PHP 133.00').waitFor();
      await save('utility-review');
      await back();
      await page.getByRole('textbox', { name: 'Bill amount in PHP' }).waitFor();
      assert.equal(await page.getByRole('textbox', { name: 'Bill amount in PHP' }).inputValue(), '123');
      cases.push({ feature: 'Utility local bill validation, total, and draft return' });
    }});
    fs.writeFileSync(path.join(out, kind + '-' + mode + (kind==='wallet-copy' || managedCopyProbe || activityProbe ? '-'+locale : '') + '.json'),
      JSON.stringify({ viewport, cases, screenshots }, null, 2) + '\n');
    console.log(kind, mode, cases.length, 'verified checkpoints');
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
