const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit, id } = require('../../agent-3/scripts/fixture.cjs');

const [web, output, mode] = process.argv.slice(2);
assert(web && output && ['baseline', 'candidate'].includes(mode), 'Pass web export, result path and baseline or candidate');
const server = serve(path.resolve(web));
const thread = '00000000-0000-4000-8000-000000000913';
const peer = '00000000-0000-4000-8000-000000000914';
const conversation = { id: thread, title: 'Sticker layout fixture', participant_ids: [id, peer], feature: 'general', status: 'active' };
const packs = [['ti-wi', 'Ti Wi', 23], ['mango', 'Mango', 1]].map(([id, label, count]) => ({
  id, label, columns: 5, items: Array.from({ length: count }, (_, index) => ({
    id: 'test-' + index, assetKey: 'stickers.' + id + '.test-' + index, label: label + ' test ' + index,
  })),
}));
const results = [];

async function run() {
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  try {
    for (const width of [320, 390]) {
      await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport: { width, height: 844 },
        handle: async ({endpoint, respond, url, route}) => {
          if (endpoint === '/rest/v1/conversations') {
            await respond([conversation]);
            return true;
          }
          if (endpoint === '/rest/v1/messages' || endpoint.endsWith('/wantiss_secure_messages')) {
            await respond([]);
            return true;
          }
          if (endpoint.endsWith('/wantiss_sticker_catalogue')) {
            await respond({ catalogue: { schema: 1, packs }, version: 3 });
            return true;
          }
          if (endpoint === '/functions/v1/wantiss-public-content' && url.searchParams.has('asset_file')) {
            await route.fulfill({ status: 200, contentType: 'image/png',
              body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJ1sAAAAASUVORK5CYII=', 'base64') });
            return true;
          }
          return false;
        },
        exercise: async ({page, button}) => {
          await page.getByTestId('home-dock-messages').tap();
          await page.getByTestId('activity-messages-tab').waitFor();
          await page.getByTestId('main-inbox-thread-' + thread).tap();
          await button('Emoji').click();
          const panel = page.getByTestId('wantiss-sticker-picker');
          await panel.getByRole('tab', {name: 'Ti Wi', exact: true}).click();
          const first = panel.getByRole('button', {name: 'Send Ti Wi test 0', exact: true});
          await first.waitFor({state: 'attached'});
          const geometry = await first.evaluate(tile => {
            const row = tile.parentElement;
            const cells = Array.from(row.children).map(child => {
              const bounds = child.getBoundingClientRect();
              return { x: bounds.x, width: bounds.width };
            });
            return { rowWidth: row.getBoundingClientRect().width, flexBasis: getComputedStyle(tile).flexBasis, cells };
          });
          assert.equal(geometry.cells.length, 5);
          if (mode === 'baseline') {
            assert(geometry.cells.every(cell => cell.width === 0));
          } else {
            assert(geometry.cells.every(cell => Math.abs(cell.width - geometry.rowWidth / 5) < 1));
            assert(geometry.cells.every((cell, index, cells) => index === 0 || cell.x >= cells[index - 1].x + cells[index - 1].width - 1));
            const fifthRow = panel.getByRole('button', {name: 'Send Ti Wi test 22', exact: true});
            await fifthRow.scrollIntoViewIfNeeded();
            assert(await fifthRow.isVisible());
            await panel.getByRole('tab', {name: 'Mango', exact: true}).click();
            await panel.getByRole('button', {name: 'Send Mango test 0', exact: true}).waitFor();
            assert.equal(await first.count(), 0);
          }
          results.push({ viewportWidth: width, ...geometry, ...(mode === 'candidate' ? { fifthRowReached: true, separateMangoPack: true } : {}) });
        },
      });
    }
    fs.writeFileSync(output, JSON.stringify({ mode, results }, null, 2) + '\n');
    console.log(`Sticker picker ${mode} geometry verified at 320 and 390 CSS pixels.`);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
