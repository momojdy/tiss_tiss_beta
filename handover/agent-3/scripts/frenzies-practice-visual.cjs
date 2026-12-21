const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const viewport = mode === 'dark' ? { width: 320, height: 740 } : { width: 390, height: 844 };
const locale = process.env.VISUAL_LOCALE || (mode === 'dark' ? 'fr' : 'en');
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(locale in languages);
const candidate = process.env.EXPECT_FRENZIES_ACCESSIBILITY === '1';
const artwork = process.env.FRENZIES_ASSET_DIR;
const server = serve(root);

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport,
      language: languages[locale],
      reducedMotion: 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST') return false;
        if (endpoint.endsWith('/wantiss_feature_entry_registry_v3')) await respond(homeFeatureRegistry(['frenzies']));
        else if (/\/frenzies_get_(tournaments|leaderboard)$/.test(endpoint)) await respond([]);
        else return false;
        return true;
      },
      async setupPage(page) {
        if (artwork) {
          for (const file of ['RPS_thumbnail.jpg', 'LLS_thumbnail.jpg', 'Korido.PNG', 'Trophy.png']) {
            await page.route(`https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/${file}`,
              route => route.fulfill({ path: path.join(artwork, file) }));
          }
        }
        await page.addInitScript(main => localStorage.setItem('wantiss.manual-appearance.v1',
          JSON.stringify({ version: 1, main, allFeatures: null, features: {} })), mode);
      },
      async exercise({ page, context, button, label, fixture }) {
        const capture = async state => {
          if (process.env.VISUAL_CAPTURE !== '1') return;
          if (artwork) await page.waitForFunction(() => Array.from(document.images).some(
            img => img.src.endsWith('/RPS_thumbnail.jpg') && img.complete && img.naturalWidth > 0));
          await page.screenshot({ path: path.join(output, `frenzies-${state}-${locale}-main-${mode}.png`), animations: 'disabled' });
        };
        const home = page.getByTestId('home-search-input');
        const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        await expandCarousel(page, context);
        await button('Frenzies', page.getByTestId('home-category-carousel')).press('Enter');
        await home.waitFor({ state: 'hidden' });
        const playRps = page.getByRole('button', { name: 'Play Rock Paper Scissors', exact: true }).first();
        await label('Play').waitFor();
        assert.equal(await playRps.count(), candidate ? 1 : 0);
        await (candidate ? playRps : label('Play').locator('..')).press('Enter');
        if (candidate) {
          assert.equal(await button('Practice').getAttribute('aria-pressed'), 'true');
          await button('Live Challenge').press('Enter');
          assert(await button('Find a Challenge').isDisabled());
          await button('Tournament').press('Enter');
          assert(await button('View Tournaments').isDisabled());
          await button('Practice').press('Enter');
        }
        const practice = button('Start practice');
        await label('Start practice').waitFor();
        assert.equal(await practice.count(), candidate ? 1 : 0);
        await (candidate ? practice : label('Start practice').locator('..')).press('Enter');
        await label('Practice your game.').waitFor();
        await label('Virtual funds only').waitFor();

        const credits = button('Add practice credits');
        assert.equal(await credits.count(), candidate ? 1 : 0);
        await (candidate ? credits : label('Add practice credits').locator('..')).press('Enter');
        await label('Practice credits added.').waitFor();
        await label('20.00').waitFor();
        if (candidate) {
          assert.equal(await page.getByRole('status').innerText(), 'Practice credits added.');
          await button('Dismiss notice').press('Enter');
          await label('Practice credits added.').waitFor({ state: 'hidden' });
        }

        const rock = button('Rock Paper Scissors');
        const cargo = button('Load Lock Ship');
        assert.equal(await rock.count(), candidate ? 1 : 0);
        if (candidate) {
          assert.equal(await rock.getAttribute('aria-pressed'), 'true');
          await cargo.press('Enter');
          assert.equal(await rock.getAttribute('aria-pressed'), 'false');
          assert.equal(await cargo.getAttribute('aria-pressed'), 'true');
          await label('Selected: Load Lock Ship').waitFor();
          const challenge = button('Challenge Maya');
          await challenge.press('Enter');
          await label('Practice challenge selected for Maya.').waitFor();
          if (process.env.VISUAL_CAPTURE === '1') {
            await label('Practice challenge selected for Maya.').scrollIntoViewIfNeeded();
            await capture('practice');
          }
        }
        await button('Go back').press('Enter');
        await label('Start practice').waitFor();
        await button('Go back').press('Enter');
        await label('Play').waitFor();
        assert.equal((await preference()).main, mode);
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        if (candidate || mode === 'light') assert.equal(scrollWidth, viewport.width);
        if (candidate) {
          const dock = page.getByTestId('frenzies-home-dock');
          const bounds = await dock.boundingBox();
          const profile = await dock.getByText('Profile', { exact: true }).boundingBox();
          assert(bounds && profile && profile.x + profile.width <= bounds.x + bounds.width);
          await capture('home-dock');
        }
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ candidate, mode, locale, viewport, virtualCredits: 20, scrollWidth, pinnedArtwork: Boolean(artwork), returnToLobby: true, sideEffects: fixture.sideEffects }));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
