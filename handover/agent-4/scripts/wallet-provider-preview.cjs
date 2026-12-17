const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('../../agent-3/scripts/fixture.cjs');

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the pinned Expo web export and an evidence directory.');
const server = serve(path.resolve(root));
const references = ['68271439', '3740916825'];
const utilityAccount = '469218357';
const fixtureName = 'Fictional QA Account';
const fixtureEmail = 'utility-preview@example.test';
const sensitiveFields = [...references, utilityAccount, fixtureName, fixtureEmail];
const testResults = [];

async function run() {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await visit({ origin, viewport: { width: 390, height: 844 }, exercise: async ({ page, button, label }) => {
      const header = page.getByTestId('wallet-page-header');
      const title = name => header.getByText(name, { exact: true }).waitFor();
      const back = () => button('Back', header).click();
      const box = name => page.getByRole('textbox', { name, exact: true });
      const screenshots = name => page.screenshot({ path: path.join(out, name + '.png'), animations: 'disabled' });
      await page.getByTestId('home-dock-me').click();
      await label('Wallet').click();
      await button('Cash In').waitFor();

      const disclosedFields = new Set();
      const unexpectedMutations = new Set();
      page.on('request', request => {
        const payload = `${request.url()} ${request.postData() || ''}`;
        sensitiveFields.forEach((field,index) => {
          if (payload.includes(field) || payload.includes(encodeURIComponent(field)) || payload.includes(field.replaceAll(' ', '+'))) disclosedFields.add(index);
        });
        if (['GET','OPTIONS','HEAD'].includes(request.method())) return;
        const endpoint = new URL(request.url()).pathname;
        const reader = /^\/rest\/v1\/rpc\/(?:get_|read_|list_)/.test(endpoint);
        const cms = endpoint === '/functions/v1/wantiss-public-content';
        const availability = endpoint === '/functions/v1/wallet-card-topup' && request.postDataJSON()?.action === 'availability';
        if (!reader && !cms && !availability) unexpectedMutations.add(`${request.method()} ${endpoint}`);
      });

      await button('Cash In').click();
      await title('Cash In');
      const partnerSearch = box('Search cash in partners');
      await partnerSearch.fill('No synthetic provider matches');
      await label('No cash in partners match your search.').waitFor();
      await partnerSearch.fill('MoneyGram');
      await label('Search results').waitFor();
      await label('MoneyGram').waitFor();
      await page.getByLabel('Clear search', { exact: true }).click();
      assert.equal(await partnerSearch.inputValue(), '');
      await label('Search results').waitFor({ state:'hidden' });
      testResults.push('Cash In search shows the empty state, filters provider results and clears back to the directory.');
      await button(/^Over-the-Counter,/).click();
      const barcode = button(/^Cash In via Code or Barcode/);
      assert.equal(await barcode.getAttribute('aria-expanded'), 'false');
      await barcode.click();
      await label('Barcode generation is not connected. No valid payment code can be issued in this preview.').waitFor();
      assert.equal(await barcode.getAttribute('aria-expanded'), 'true');
      await barcode.click();
      assert.equal(await barcode.getAttribute('aria-expanded'), 'false');
      await back();
      testResults.push('Barcode expands and collapses without issuing a payment code.');

      await label('MoneyGram').click();
      await title('International remittance');
      await button('Next').click();
      assert.equal(await page.getByRole('alert').count(), 3);
      await box('Expected amount (USD)').fill('125.01');
      await box('Reference number').fill(references[0]);
      await button(/^Purpose of remittance,/).click();
      await page.getByRole('radio', { name: 'Family support', exact: true }).click();
      await button('Next').click();
      await title('Review sample claim');
      await label('••••1439').waitFor();
      assert.equal(await page.getByText(references[0], { exact: true }).count(), 0);
      await screenshots('moneygram-masked-review');
      await back();
      assert.equal(await box('Reference number').inputValue(), references[0]);
      await back();
      await title('Cash In');
      testResults.push('MoneyGram validates all fields, masks the reference and cancels without creating a claim.');

      await label('Western Union').click();
      await title('International remittance');
      await box('Expected amount (USD)').fill('64.20');
      await box('MTCN').fill(references[1]);
      await button(/^Country of birth,/).click();
      await box('Search countries').fill('nonexistent country');
      await label('No countries match your search.').waitFor();
      await box('Search countries').fill('Canada');
      await page.getByRole('radio', { name: 'Canada', exact: true }).click();
      await button('Next').click();
      await title('Review sample claim');
      await label('••••••6825').waitFor();
      assert.equal(await page.getByText(references[1], { exact: true }).count(), 0);
      await button('Done').click();
      await title('Cash In');
      await back();
      testResults.push('Western Union searches countries, masks the MTCN and returns without creating a claim.');

      await button('Utility').click();
      await title('Utility');
      await button('Add Biller').click();
      await button('Electric Utilities').click();
      await button(/^CENECO/).first().click();
      await label('Favorite biller added for this preview.').waitFor();
      await button('CENECO').click();
      await button('Remove favorite').click();
      await button('Save favorite').waitFor();
      await back();
      testResults.push('A local sample favorite can be added and removed.');

      await button('Add scheduled bill payment').click();
      await button('Electric Utilities').click();
      await button(/^CENECO/).first().click();
      await box('Bill amount in PHP').fill('123.75');
      await page.getByPlaceholder('Enter 5-10 Digit Account Number', { exact: true }).fill(utilityAccount);
      await page.getByPlaceholder('Enter Account Name', { exact: true }).fill(fixtureName);
      await page.getByPlaceholder('Enter Email Address (optional)', { exact: true }).fill(fixtureEmail);
      const date = page.getByPlaceholder('YYYY-MM-DD', { exact: true });
      await date.fill('2000-01-01');
      assert.equal(await button('Next').isDisabled(), true);
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0,10);
      await date.fill(tomorrow);
      await page.getByRole('radio', { name: 'Once', exact: true }).click();
      await button('Next').click();
      await title('Review Bill');
      await label('••••8357').waitFor();
      await label('PHP 133.75').waitFor();
      assert.equal(await page.getByText(utilityAccount, { exact: true }).count(), 0);
      await screenshots('utility-masked-schedule-review');
      await back();
      assert.equal(await date.inputValue(),tomorrow);
      await button('Next').click();
      await button('Save sample schedule').click();
      await label('Sample schedule saved. No automatic payment will be made.').waitFor();
      await button('Remove sample schedule').click();
      await label('No scheduled bill payments').waitFor();
      testResults.push('Utility validates the date, masks the account, retains the draft and saves and removes a local schedule.');

      assert.equal(disclosedFields.size,0,'A synthetic private field appeared in an attempted network request.');
      assert.deepEqual([...unexpectedMutations],[]);
      testResults.push('No synthetic private field or financial mutation appeared in an attempted network request.');
    } });
    fs.writeFileSync(path.join(out,'wallet-provider-preview.json'), JSON.stringify({ cases: testResults },null,2)+'\n');
    for (const result of testResults) console.log(`PASS ${result}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
