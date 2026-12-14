const assert = require('node:assert/strict');

module.exports = async function verifyBusinessInformationPickers({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  assert.match(businesses.ownerBusiness, /^[a-f0-9-]{36}$/i);
  const initials = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
    from auth.users u left join public.profiles p on p.id=u.id where u.id='${owner.id}'`)
    .trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
  const workspace = `'${businesses.ownerBusiness}'`;
  pg(`update public.businesses set is_live=false,country='NG',phone_country='NG',phone='8012345678' where id=${workspace}`);
  const contact = () => pg(`select concat_ws(',',country,phone_country,phone) from public.businesses where id=${workspace}`);

  await scenario('Business information calling-code and country pickers search and return without saving contact details', () =>
    withPage({}, async ui => {
      const { page, button, text, requests, screenshot } = ui;
      await signIn(ui, owner);
      await text(businesses.ownerName).waitFor();
      await button(initials).tap();
      await text('Business information').tap();
      await text('Publish your shop to activate its QR.').waitFor();

      await text('+234').tap();
      const search = page.getByPlaceholder('Search', { exact: true });
      await search.fill(' +63 ');
      const philippines = text('Philippines');
      await philippines.waitFor({ timeout: 4500 });
      assert.equal(await text('Ghana').count(), 0);
      await search.fill('not-a-country');
      await text('No countries found.').waitFor();
      assert.equal(await philippines.count(), 0);
      await screenshot('business-calling-code-no-results');
      await page.keyboard.press('Escape');
      await search.waitFor({ state: 'hidden' });
      const callingCode = button('Country code, Nigeria +234');
      await page.getByRole('button', { name: 'Country code, Nigeria +234', exact: true }).and(page.locator(':focus')).waitFor();

      await callingCode.tap();
      assert.equal(await search.inputValue(), '');
      await search.fill('+63');
      await philippines.tap();
      await button('Country code, Philippines +63').waitFor();
      assert.equal(await page.getByPlaceholder('Phone number', { exact: true }).inputValue(), '8012345678');

      const country = button('Country, Nigeria');
      await country.tap();
      await search.fill(' CANADA ');
      const canada = page.getByRole('dialog', { name: 'Country', exact: true }).getByRole('button', { name: 'Canada', exact: true });
      await canada.waitFor();
      assert.equal(await page.getByRole('button', { name: 'Ghana', exact: true }).count(), 0);
      await button('Close country picker').tap();
      await search.waitFor({ state: 'hidden' });
      await country.and(page.locator(':focus')).waitFor();
      await country.tap();
      assert.equal(await search.inputValue(), '');
      await search.fill('CANADA');
      await canada.tap();
      await button('Country, Canada').waitFor();
      await button('Country code, Philippines +63').waitFor();

      await text('Back').tap();
      await text('Profile').waitFor();
      await text('Business information').tap();
      await country.waitFor();
      await callingCode.waitFor();
      assert.equal(contact(), 'NG,NG,8012345678');
      assert.equal(requests.filter(item => item.path === '/rest/v1/rpc/update_my_business_info').length, 0);
      evidence.cases.push({
        name: 'business-information-pickers',
        dialSearchWithPrefix: true, countrySearchNormalizesCaseAndSpace: true, emptyResults: true,
        closeAndEscapeRestoreFocus: true, draftFieldsIndependent: true, returnTarget: 'Profile', contactUpdateRequests: 0,
      });
    }));
};
