const assert = require('node:assert/strict');

module.exports = async function verifyBuyerRegionPreference({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${foreignOwner.id}','buyer') on conflict do nothing;
      grant insert,update on public.user_settings to authenticated;
      grant update(preferred_currency) on public.profiles to authenticated;
      create policy census_profile_currency_update on public.profiles for update to authenticated
        using (id = auth.uid()) with check (id = auth.uid());
      update public.profiles set preferred_currency='DOP' where id='${foreignOwner.id}';
      insert into public.user_settings(user_id,region,currency,notification_preferences,privacy_preferences)
      values ('${owner.id}','Haiti','USD','{"orders":false}','{"analytics":false}')
      on conflict (user_id) do update set notification_preferences=excluded.notification_preferences;`);
  const settings = actor => JSON.parse(pg(`select row_to_json(u)::text from public.user_settings u where u.user_id='${actor.id}'`) || 'null');
  const write = request => new URL(request.url()).pathname === '/rest/v1/user_settings' && ['POST', 'PATCH'].includes(request.method());

  async function open(ui, actor) {
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
    await ui.text('Region & Currency').tap();
    await ui.text('Regional settings').waitFor();
  }

  await scenario('Buyer retains the saved region after rejection, and Retry changes only the region', () =>
    withPage({}, async ui => {
      const { page, text, button, screenshot } = ui;
      await open(ui, owner);
      const writeResult = () => page.waitForResponse(response => write(response.request()));
      pg('revoke insert,update on public.user_settings from authenticated');
      try {
        const rejected = writeResult();
        await text('Canada').click();
        assert.equal((await rejected).status(), 403);
        await text('Could not save settings').waitFor({ timeout: 5500 });
        assert.equal(settings(owner).region, 'Haiti');
        await screenshot('buyer-region-rejected');
        await page.getByRole('radio', { name: 'Haiti', exact: true, checked: true }).waitFor();
        await page.getByRole('radio', { name: 'Canada', exact: true, checked: false }).waitFor();
      } finally {
        pg('grant insert,update on public.user_settings to authenticated');
      }
      pg(`update public.user_settings set notification_preferences='{"orders":true}',
          privacy_preferences='{"analytics":true}',currency='HTG' where user_id='${owner.id}'`);
      const accepted = writeResult();
      await button('Retry').click();
      const response = await accepted;
      assert.equal(response.status(), 200);
      assert.equal(response.request().method(), 'PATCH');
      assert.deepEqual(Object.keys(response.request().postDataJSON()).sort(), ['region', 'updated_at']);
      await text('Changes saved').waitFor();
      await page.getByRole('radio', { name: 'Canada', exact: true, checked: true }).waitFor();
      const stored = settings(owner);
      assert.equal(stored.region, 'Canada');
      assert.equal(stored.currency, 'HTG');
      assert.deepEqual(stored.notification_preferences, { orders: true });
      assert.deepEqual(stored.privacy_preferences, { analytics: true });
      const returned = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
      });
      await button('Back').press('Enter');
      assert.equal(await (await returned).finished(), null);
      await text('Region & Currency').tap();
      await page.getByRole('radio', { name: 'Canada', exact: true, checked: true }).waitFor();
      evidence.cases.push({ name: 'buyer-region-save-retry', rejectedChoicePreserved: true, retryScopedToRegion: true, concurrentPreferencesPreserved: true, keyboardReturnAndReopen: true });
    }));

  await scenario('Buyer choosing a first region preserves their legacy profile currency', () =>
    withPage({}, async ui => {
      assert.equal(settings(foreignOwner), null);
      await open(ui, foreignOwner);
      const written = ui.page.waitForResponse(response => write(response.request()) && response.request().method() === 'POST');
      await ui.text('France').click();
      assert.equal((await written).status(), 201);
      await ui.text('Changes saved').waitFor();
      const stored = settings(foreignOwner);
      assert.equal(stored.region, 'France');
      assert.equal(stored.currency, 'DOP');
      assert.deepEqual(stored.privacy_preferences, { personalization: true, analytics: false });
      evidence.cases.push({ name: 'buyer-region-first-save', rowCreated: true, legacyCurrencyPreserved: true });
    }));

  await scenario('Buyer saving the preferred currency leaves a newly saved region intact', () =>
    withPage({}, async ui => {
      await open(ui, owner);
      pg(`update public.user_settings set region='France' where user_id='${owner.id}'`);
      await ui.text('DOP').click();
      await ui.text('Changes saved').waitFor();
      assert.equal(settings(owner).currency, 'DOP');
      assert.equal(settings(owner).region, 'France');
      assert.equal(pg(`select preferred_currency from public.profiles where id='${owner.id}'`), 'DOP');
      evidence.cases.push({ name: 'buyer-currency-save-region-preserved', settingsAndProfileUpdated: true, concurrentRegionPreserved: true });
    }));

  await scenario('Diagnostics reproduce the legacy currency split when profile row access filters the second write', () =>
    withPage({}, async ui => {
      await open(ui, owner);
      pg('drop policy census_profile_currency_update on public.profiles');
      const profileUpdate = ui.page.waitForResponse(response =>
        new URL(response.url()).pathname === '/rest/v1/profiles' && response.request().method() === 'PATCH');
      await ui.text('HTG').click();
      const filtered = await profileUpdate;
      assert.equal(filtered.status(), 204);
      await ui.text('Changes saved').waitFor();
      assert.equal(settings(owner).currency, 'HTG');
      assert.equal(pg(`select preferred_currency from public.profiles where id='${owner.id}'`), 'DOP');
      evidence.cases.push({ name: 'buyer-legacy-currency-split-diagnostic', acceptance: 'OPEN', profileUpdateStatus: 204, settingsAndProfileDiverged: true });
    }));
};
