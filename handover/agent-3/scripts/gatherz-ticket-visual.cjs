const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer Expo export and evidence directory.');
const candidate = process.env.EXPECT_GATHERZ_TICKET_TAB === '1';
const server = serve(root);

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const mode of ['light', 'dark']) {
    const viewport = { width: mode === 'dark' ? 320 : 390, height: mode === 'dark' ? 740 : 844 };
    await visit({
      origin: 'http://127.0.0.1:' + server.address().port,
      viewport, language: mode === 'dark' ? 'Français' : 'English', reducedMotion: 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['gatherz']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(feature => localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({
          version: 1, main: feature === 'dark' ? 'light' : 'dark', allFeatures: null, features: { gatherz: feature },
        })), mode);
      },
      async exercise({ page, context, button, label, fixture }) {
        await expandCarousel(page, context);
        await button('Gatherz', page.getByTestId('home-category-carousel')).press('Enter');
        await label('gatherz.').waitFor();
        const event = button(/^Rooftop Jazz Night,/).first();
        await event.click();
        await label('Event gallery').waitFor();
        await button('Back').filter({ visible: true }).last().press('Enter');
        await label('gatherz.').waitFor();
        const tickets = page.getByRole('tab', { name: 'My Tickets', exact: true });
        await tickets.press('Enter');
        const upcoming = page.getByRole('tab', { name: /^Upcoming ·/ });
        const transferred = page.getByRole('tab', { name: /^Transferred ·/ });
        const past = page.getByRole('tab', { name: /^Past ·/ });
        await upcoming.waitFor();
        assert.equal(await upcoming.evaluate(node => node.parentElement.getAttribute('role')), candidate ? 'tablist' : null);
        const initialSelected = await upcoming.getAttribute('aria-selected');
        assert.equal(initialSelected, candidate ? 'true' : null);
        await transferred.press('Enter');
        await label('No transferred tickets').waitFor();
        assert.equal(await transferred.getAttribute('aria-selected'), candidate ? 'true' : null);
        assert.equal(await upcoming.getAttribute('aria-selected'), candidate ? 'false' : null);
        if (candidate && mode === 'dark') {
          await page.screenshot({ path: path.join(output, 'gatherz-transferred-empty-320-dark.png'), animations: 'disabled' });
        }
        await past.press('Enter');
        await label('No transferred tickets').waitFor({ state: 'hidden' });
        assert.equal(await past.getAttribute('aria-selected'), candidate ? 'true' : null);
        await upcoming.press('Enter');
        const ticket = page.getByRole('button', { name: /ticket for / }).first();
        await ticket.or(label('No upcoming tickets')).first().waitFor();
        const hasTicket = await ticket.isVisible();
        if (hasTicket) {
          await ticket.press('Enter');
          await label('Ticket Details').waitFor();
          await button('Back').filter({ visible: true }).last().press('Enter');
          await upcoming.waitFor();
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ mode, viewport, candidate, initialSelected, emptyTransfers: true,
          eventDetailReturned: true, ticketDetailReturned: hasTicket, sideEffects: [] }));
      },
    });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
