const assert = require('node:assert/strict');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('../../agent-3/scripts/fixture.cjs');

const [root] = process.argv.slice(2);
assert.ok(root, 'Pass the pinned Expo web export.');
const server = serve(path.resolve(root));
const walletId = '10000000-0000-4000-8000-000000000394';
const ownerId = '10000000-0000-4000-8000-000000000301';
const token = '0123456789abcdef'.repeat(4);
let qrReads = 0;

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport: { width: 390, height: 844 },
      async handle({ route, method, endpoint, url, respond }) {
        if (method === 'GET' && endpoint === '/rest/v1/wallets') {
          assert.equal(url.searchParams.get('user_id'), `eq.${ownerId}`);
          await respond([{ id: walletId, closed_at: null, account_number: '12345678', replacement_of: null }]);
          return true;
        }
        if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_wallet_receive_qr') {
          assert.deepEqual(route.request().postDataJSON(), { p_wallet_id: walletId });
          qrReads++;
          await respond({ token });
          return true;
        }
        return false;
      },
      async exercise({ page, button, label, fixture }) {
        await page.getByTestId('home-dock-me').click();
        await label('Wallet').click();
        await button('Account').click();
        await label('Wallet account').waitFor();
        const expand = button('Expand wallet receiving QR');
        await expand.locator('svg').waitFor();
        await expand.click();
        await button('Open Wallet QR').click();
        await label('My Wallet QR').waitFor();
        await page.getByTestId('wantiss-qr-frame').locator('svg').waitFor();
        await button('Back').click();
        await label('Wallet account').waitFor();
        await expand.locator('svg').waitFor();
        await button('Back').click();
        await label('Recent Activity').waitFor();
        await button('Back').click();
        await button('My Wantiss ID').waitFor();
        assert.ok(qrReads >= 1);
        assert.deepEqual(fixture.sideEffects, []);
        console.log('PASS Receiving QR renders and Back restores Wallet account, Wallet and Me.');
      },
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
