const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer Expo export and evidence directory.');
const server = serve(root);
const candidate = process.env.EXPECT_GLOWZ_RADIOS === '1';
const settings = [
  { mode: 'dark', language: 'Français', viewport: { width: 320, height: 740 } },
  { mode: 'light', language: 'English', viewport: { width: 390, height: 844 } },
  { mode: 'dark', language: 'Kreyòl Ayisyen', viewport: { width: 390, height: 844 } },
  { mode: 'light', language: 'Español', viewport: { width: 320, height: 740 } },
  { mode: 'dark', language: '简体中文', viewport: { width: 430, height: 932 } },
];

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const { mode, language, viewport } of settings) {
    await visit({
      origin: 'http://127.0.0.1:' + server.address().port,
      language, viewport, reducedMotion: 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['glowz']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(appearance => localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({
          version: 1, main: appearance === 'dark' ? 'light' : 'dark', allFeatures: null, features: { glowz: appearance },
        })), mode);
      },
      async exercise({ page, context, button, fixture }) {
        await expandCarousel(page, context);
        await button('Glowz', page.getByTestId('home-category-carousel')).press('Enter');
        const provider = button('Open Maison Kulay Salon').filter({ visible: true }).first();
        await provider.waitFor();
        await provider.click();
        const services = page.getByRole('tab', { name: 'Services', exact: true });
        const about = page.getByRole('tab', { name: 'About', exact: true });
        await services.waitFor();
        const initialTab = await services.getAttribute('aria-selected');
        assert.equal(initialTab, candidate ? 'true' : null);
        await about.press('Enter');
        if (candidate) assert.equal(await about.getAttribute('aria-selected'), 'true');
        await button('Book now').press('Enter');
        await page.getByText('Choose your services', { exact: true }).waitFor();
        const next = button('Continue');
        assert.equal(await next.isDisabled(), true);
        const service = page.getByRole('checkbox').first();
        await service.press('Space');
        const spaceActivated = await next.isEnabled();
        assert.equal(spaceActivated, candidate);
        if (!spaceActivated) await service.press('Enter');
        const serviceState = await service.getAttribute('aria-checked');
        assert.equal(serviceState, candidate ? 'true' : null);
        await next.press('Enter');
        await page.getByText('Choose a professional', { exact: true }).waitFor();
        const any = page.getByRole('radio', { name: /^Any available/ });
        const staff = page.getByRole('radio').nth(1);
        await any.waitFor();
        const checked = role => role.getAttribute('aria-checked');
        const initialRadio = await checked(any);
        assert.equal(initialRadio, candidate ? 'true' : null);
        assert.equal(await checked(staff), candidate ? 'false' : null);
        await staff.press(candidate ? 'Space' : 'Enter');
        assert.equal(await checked(staff), candidate ? 'true' : null);
        assert.equal(await checked(any), candidate ? 'false' : null);
        await button('Back').filter({ visible: true }).last().press('Enter');
        await page.getByText('Choose your services', { exact: true }).waitFor();
        assert.equal(await service.getAttribute('aria-checked'), candidate ? 'true' : null);
        assert.equal(await next.isEnabled(), true);
        await next.press('Enter');
        await any.waitFor();
        assert.equal(await checked(staff), candidate ? 'true' : null);
        if (candidate && viewport.width === 320 && mode === 'dark') {
          await page.screenshot({ path: path.join(output, 'glowz-booking-staff-320-dark.png'), animations: 'disabled' });
        }
        await button('Close booking').press('Enter');
        await button('Book now').waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ mode, language, viewport, candidate, initialTab, spaceActivated, serviceState, initialRadio, retainedService: true, retainedStaffStateVerified: candidate, closedToProvider: true, sideEffects: [] }));
      },
    });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
