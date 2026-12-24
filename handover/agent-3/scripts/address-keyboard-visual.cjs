const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer Expo export and evidence directory.');
const server = serve(root);
const normal = { width: 320, height: 740 };
const shortened = { width: 320, height: 420 };

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  await visit({
    origin: 'http://127.0.0.1:' + server.address().port,
    viewport: normal,
    language: 'English',
    reducedMotion: 'reduce',
    async exercise({ page, button, label, fixture }) {
      await page.getByTestId('home-dock-me').press('Enter');
      await label('Settings').click();
      await label('Addresses').click();
      await page.getByTestId('wantiss-address-book').waitFor();
      await label('No saved addresses yet.').waitFor();
      await button('Add address').press('Enter');
      const recipient = page.getByRole('textbox', { name: 'Recipient name', exact: true });
      const phone = page.getByRole('textbox', { name: 'Phone number', exact: true });
      const close = button('Close address form');
      const save = button('Save address');
      await recipient.focus();
      await page.keyboard.type('Synthetic Recipient');
      await page.keyboard.press('Tab');
      assert.equal(await phone.evaluate(node => node === document.activeElement), true);
      await page.setViewportSize(shortened);
      await save.scrollIntoViewIfNeeded();
      const saveBounds = await save.boundingBox();
      assert(saveBounds && saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= shortened.height);
      await save.press('Enter');
      await label('Enter a recipient, phone number, country, city and street address.').waitFor();
      assert.equal(await recipient.inputValue(), 'Synthetic Recipient');
      await close.press('Enter');
      await recipient.waitFor({ state: 'hidden' });
      await page.setViewportSize(normal);
      await button('Add address').click();
      await recipient.waitFor();
      assert.equal(await recipient.inputValue(), '');
      assert.deepEqual(fixture.sideEffects, []);
      console.log(JSON.stringify({ normal, shortened, recipientToPhoneTab: true, saveReachableAfterResize: true,
        requiredErrorShown: true, existingDraftRetained: true, cancelAndReopenClearedDraft: true,
        classification: 'Chromium viewport resize, no software keyboard or native acceptance' }));
    },
  });
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
