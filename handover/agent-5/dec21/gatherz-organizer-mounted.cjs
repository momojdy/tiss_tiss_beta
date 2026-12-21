const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('../../agent-3/scripts/fixture.cjs');

const [exportDirectory, output] = process.argv.slice(2);
assert(exportDirectory && output, 'Pass a local Consumer web export and an evidence directory');
const server = serve(path.resolve(exportDirectory));

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  try {
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce', handle: async ({ endpoint, respond }) => {
        if (!endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['gatherz']));
        return true;
      },
      exercise: async ({ page, context, label, button, fixture }) => {
        await expandCarousel(page, context);
        await button('Gatherz', page.getByTestId('home-category-carousel')).tap();
        const cases = [];
        async function openOrganizer(event, organizer, count, excluded) {
          await button(event).filter({ visible: true }).first().click();
          await label('View organizer profile').click();
          await label(organizer).waitFor();
          await label(count).waitFor();
          assert.equal(await label(excluded).count(), 0);
          await button('Follow organizer').click();
          await label('Following ✓').waitFor();
          await button('Report host').click();
          await label('Choose a reason. Reports stay on this device.').waitFor();
          await page.getByRole('radio', { name: /Spam/ }).click();
          await page.getByPlaceholder('Additional details (optional)').fill('Synthetic organizer report');
          await button('Submit report').click();
          const status = page.getByText(/^(This report target is unavailable\.|Report saved on this device\.)$/);
          await status.waitFor();
          assert.equal(await status.textContent(), 'Report saved on this device.');
          cases.push({ organizer, event, upcoming: count, result: await status.textContent() });
          await page.screenshot({ path: path.join(output, `report-${cases.length}.png`) });
          await button('Back').click();
          await label('Following ✓').waitFor();
          await button('Back').click();
          await label('Following organizer').waitFor();
          await button('Back').click();
          await label('Make moments happen.').waitFor();
        }
        await openOrganizer('Rooftop Jazz Night', 'Skyline Collective', '2 upcoming events', 'Harbor Street Food Fest');
        await openOrganizer('Harbor Street Food Fest', 'Riverside Events', '1 upcoming event', 'Rooftop Jazz Night');
        await page.getByRole('tab', { name: 'Favorites', exact: true }).click();
        await button('Organizers (2)').click();
        await label('Skyline Collective').waitFor();
        await label('Riverside Events').waitFor();
        assert.deepEqual(fixture.sideEffects, []);
        fs.writeFileSync(path.join(output, 'organizer-mounted.json'), JSON.stringify({ cases, savedOrganizers: 2, externalWrites: 0 }, null, 2) + '\n');
      },
    });
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
