const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const viewport = mode === 'dark' ? { width: 320, height: 740 } : { width: 390, height: 844 };
const code = process.env.VISUAL_LOCALE || 'en';
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(code in languages);
const dict = {};
const src = fs.readFileSync(path.join(__dirname, '../../../src/lib/mainLanguageCopy.ts'), 'utf8');
new Function('exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(dict);
const t = text => dict.translateMain(text, code);
const server = serve(root);
const cases = [];
let rejected = 0;
let deny = false;
const saved = { discover_phone: false, discover_wantiss_id: true, discover_email: false, discover_qr: true,
  moments_visibility: 'friends', membership_visibility: 'private', membership_visibility_confirmed: true };
const kind = process.env.MEMBER_CASE || 'privacy';

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport,
      language: languages[code], reducedMotion: 'reduce',
      handle: async ({ endpoint, method, respond }) => {
        if (method === 'GET' && endpoint === '/rest/v1/user_profile_visibility') {
          if (deny) { rejected++; await respond({ message: 'Synthetic read unavailable' }, 503); }
          else await respond([saved]);
          return true;
        }
        return false;
      },
      exercise: async ({ page, button, label }) => {
        const id = name => page.getByTestId(name);
        const write = name => page.screenshot({ path: path.join(out, mode + '-' + code + '-' + name + '.png'), animations: 'disabled' });
        const settings = async () => {
          await id('home-dock-me').click();
          await label(t('Settings')).click();
          await id('main-appearance-open').waitFor();
        };
        if (kind === 'privacy' || mode === 'dark') {
          await settings();
          if (mode === 'dark') {
            await id('main-appearance-open').click();
            await id('main-appearance-dark').click();
            await id('main-appearance-save').click();
            await id('main-appearance-save').waitFor({ state: 'hidden' });
          }
        } else {
          await id('home-dock-me').click();
        }
        if (kind === 'privacy') {
          deny = code === 'zh-Hans';
          await label(t('Privacy & Permissions')).click();
          const privacy = id('account-privacy-screen');
          const phone = privacy.getByRole('switch', { name: t('Phone number') });
          if (deny) {
            await privacy.getByRole('alert').waitFor({ timeout: 18000 });
            assert(rejected > 0);
            assert.equal(await privacy.getByRole('switch').count(), 0);
            assert.equal(await button(t('Save permissions'), privacy).count(), 0);
            deny = false;
            await button(t('Try again'), privacy).click();
            cases.push('Read fails closed and retry restores stored privacy settings');
          }
          await phone.waitFor();
          assert.equal(await phone.isChecked(), false);
          const header = privacy.getByText(t('Privacy & Permissions'), { exact: true });
          const measured = await header.evaluate(node => ({
            viewport: document.documentElement.scrollWidth, weight: getComputedStyle(node).fontWeight,
            overflow: node.scrollWidth > node.clientWidth + 1,
          }));
          const background = await privacy.evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(measured.viewport, viewport.width);
          if (code === 'fr' && mode === 'dark') await write('fr-privacy-heading');
          const expectedOverflow = process.env.BASELINE_PRIVACY_OVERFLOW === '1';
          assert.equal(measured.overflow, expectedOverflow,
            'Profile Privacy header overflow for ' + code + ' at ' + viewport.width);
          assert.equal(background === 'rgb(255, 255, 255)', mode === 'light');
          if (code === 'zh-Hans') await write('profile-privacy');
          const back = button(t('Back'), privacy);
          await back.focus();
          await page.keyboard.press('Enter');
          await id('main-appearance-open').waitFor();
          cases.push({ screen: 'Profile Privacy', background, ...measured, return: 'keyboard to Settings' });
          await label(t('Language')).click();
          await page.getByRole('radio', { name: languages[code], exact: true }).waitFor();
          assert.equal(await page.getByRole('radio', { name: languages[code], exact: true }).getAttribute('aria-checked'), 'true');
          cases.push({ screen: 'Language', selected: languages[code] });
          return;
        }

        if (mode === 'dark') await button(t('Back')).click();
        await label('Visual Sample').click();
        const privatePage = id('profile-private-scroll');
        await privatePage.waitFor();
        if (kind === 'sizes') {
          await button('My sizes', privatePage).click();
          const sizes = id('size-archive-preview');
          await button('AI body measurement', sizes).click();
          await button('Confirm', sizes).click();
          await sizes.getByText('Place the phone upright against a stable object, near the edge of a table.', { exact: true }).waitFor();
          await button('Got it', sizes).click();
          await sizes.getByText('Keep your full body inside the frame.', { exact: true }).waitFor();
          await button('Got it', sizes).click();
          await sizes.getByText('Check the lighting and keep the camera steady.', { exact: true }).waitFor();
          await button('Close capture', sizes).click();
          await sizes.getByText('My sizes', { exact: true }).waitFor();
          cases.push('Size Archive capture walkthrough advances numerically, then closes to archive');
          return;
        }

        await button('Social profile').click();
        await id('profile-social-stats-with-gifts').waitFor();
        assert.equal(await id('profile-create').count(), 1);
        await button(/Followers/).first().click();
        await label('Followers').waitFor();
        await button('Back').filter({ visible: true }).last().click();
        await label('Creator center').click();
        await label('My works').waitFor();
        await write('creator-center');
        await label('Analytics').click();
        await page.getByText(/Views|Analytics|could not load/i).filter({ visible: true }).first().waitFor();
        cases.push('Signed-in Social Profile, connections, owner-only create control, Creator Center and Analytics mounted');
      }});
    fs.writeFileSync(path.join(out, kind + '-' + mode + '-' + code + '.json'),
      JSON.stringify({ viewport, mode, locale: code, cases, rejected }, null, 2) + '\n');
    console.log(kind, mode, code, JSON.stringify(cases));
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
