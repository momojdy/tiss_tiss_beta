const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = async function verifyBuyerRegionPreference({ actors, base, anonKey, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner, eligibleEmpty } = actors;
  for (const actor of [owner, foreignOwner, eligibleEmpty]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const profilePolicy = `create policy census_profile_currency_update on public.profiles for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());`;
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${foreignOwner.id}','buyer') on conflict do nothing;
      grant insert,update on public.user_settings to authenticated;
      grant update(preferred_currency) on public.profiles to authenticated;
      ${profilePolicy}
      update public.profiles set preferred_currency='DOP' where id='${foreignOwner.id}';
      insert into public.user_settings(user_id,region,currency,notification_preferences,privacy_preferences)
      values ('${owner.id}','Haiti','USD','{"orders":false}','{"analytics":false}')
      on conflict (user_id) do update set notification_preferences=excluded.notification_preferences;`);
  const currencyMigration = readFileSync(join(__dirname, '../supabase/migrations/20261214070000_set_my_currency_preference.sql'), 'utf8');
  pg(currencyMigration);
  pg("notify pgrst, 'reload schema';");
  const settings = actor => JSON.parse(pg(`select row_to_json(u)::text from public.user_settings u where u.user_id='${actor.id}'`) || 'null');
  const profileCurrency = actor => pg(`select preferred_currency from public.profiles where id='${actor.id}'`);
  const write = request => new URL(request.url()).pathname === '/rest/v1/user_settings' && ['POST', 'PATCH'].includes(request.method());
  const rpcPath = '/rest/v1/rpc/set_my_currency_preference';
  const currencyResponse = page => page.waitForResponse(response => new URL(response.url()).pathname === rpcPath);
  const rpc = (actor, currency) => actor.sdk.rpc('set_my_currency_preference', { p_currency: currency });

  async function openSettings(ui, actor) {
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
  }

  async function open(ui, actor) {
    await openSettings(ui, actor);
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
      const saved = currencyResponse(ui.page);
      await ui.page.getByRole('radio', { name: 'DOP', exact: true }).click();
      assert.equal((await saved).status(), 200);
      await ui.text('Changes saved').waitFor();
      assert.equal(settings(owner).currency, 'DOP');
      assert.equal(settings(owner).region, 'France');
      assert.equal(profileCurrency(owner), 'DOP');
      evidence.cases.push({ name: 'buyer-currency-save-region-preserved', settingsAndProfileUpdated: true, concurrentRegionPreserved: true });
    }));

  await scenario('Buyer currency rejects a filtered profile write and retries without showing a false saved choice', () =>
    withPage({}, async ui => {
      await open(ui, owner);
      pg('drop policy census_profile_currency_update on public.profiles');
      try {
        const denied = currencyResponse(ui.page);
        await ui.page.getByRole('radio', { name: 'HTG', exact: true }).click();
        assert.equal((await denied).status(), 403);
        await ui.text('Could not save settings').waitFor();
        await ui.page.getByRole('radio', { name: 'DOP', exact: true, checked: true }).waitFor();
        assert.equal(await ui.text('Changes saved').count(), 0);
        assert.equal(settings(owner).currency, 'DOP');
        assert.equal(profileCurrency(owner), 'DOP');
        await ui.screenshot('buyer-currency-rejected');
      } finally {
        pg(profilePolicy);
      }
      const retried = currencyResponse(ui.page);
      await ui.page.getByTestId('main-settings-currency-save-retry').click();
      assert.equal((await retried).status(), 200);
      await ui.text('Changes saved').waitFor();
      await ui.page.getByRole('radio', { name: 'HTG', exact: true, checked: true }).waitFor();
      assert.equal(settings(owner).currency, 'HTG');
      assert.equal(profileCurrency(owner), 'HTG');
      evidence.cases.push({ name: 'buyer-currency-save-retry', deniedProfilePreservedBothValues: true, retryReconciledBothValues: true });
    }));

  await scenario('Currency transaction rolls back the profile when settings write permission is denied', async () => {
    pg('revoke insert,update on public.user_settings from authenticated');
    try {
      const denied = await rpc(owner, 'DOP');
      assert.equal(denied.error?.code, '42501');
      assert.equal(settings(owner).currency, 'HTG');
      assert.equal(profileCurrency(owner), 'HTG');
    } finally {
      pg('grant insert,update on public.user_settings to authenticated');
    }
    evidence.cases.push({ name: 'buyer-currency-transaction-rollback', settingsWriteDenied: true, profileRolledBack: true });
  });

  await scenario('Currency RPC denies signed-out and unsupported writes, and binds the first save to its caller', async () => {
    const anonymous = await fetch(new URL(rpcPath, base), {
      method: 'POST', headers: { apikey: anonKey, authorization: `Bearer ${anonKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_currency: 'USD' }), redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    assert.equal(anonymous.ok, false);
    assert.equal((await rpc(owner, 'EUR')).error?.code, '22023');
    assert.equal(settings(owner).currency, 'HTG');
    assert.equal(settings(eligibleEmpty), null);
    pg(`insert into public.profiles (id) values ('${eligibleEmpty.id}') on conflict do nothing`);
    const first = await rpc(eligibleEmpty, 'DOP');
    assert.equal(first.error, null, first.error?.message);
    assert.equal(first.data, 'DOP');
    assert.equal(settings(eligibleEmpty).currency, 'DOP');
    assert.equal(profileCurrency(eligibleEmpty), 'DOP');
    assert.equal(settings(owner).currency, 'HTG');
    assert.equal(profileCurrency(owner), 'HTG');
    evidence.cases.push({ name: 'buyer-currency-rpc-scope', anonymousDenied: true, unsupportedDenied: true, firstSaveOwned: true, otherAccountPreserved: true });
  });

  await scenario('Concurrent currency requests for one Buyer leave both preference records in agreement', async () => {
    const results = await Promise.all([rpc(owner, 'DOP'), rpc(owner, 'USD')]);
    for (const result of results) assert.equal(result.error, null, result.error?.message);
    assert.ok(['DOP', 'USD'].includes(profileCurrency(owner)));
    assert.equal(settings(owner).currency, profileCurrency(owner));
    assert.equal(settings(owner).region, 'France');
    assert.deepEqual(settings(owner).notification_preferences, { orders: true });
    assert.deepEqual(settings(owner).privacy_preferences, { analytics: true });
    evidence.cases.push({ name: 'buyer-currency-concurrent', bothCommitsSucceeded: true, currenciesAgree: true, unrelatedPreferencesPreserved: true });
  });

  await scenario('Buyer opens About Wantiss and returns to Settings without writing preferences', () =>
    withPage({}, async ui => {
      await openSettings(ui, owner);
      await ui.text('About Wantiss').tap();
      await ui.text('Version 1.10').waitFor();
      await ui.text('Available in Help Center').waitFor();
      await ui.screenshot('buyer-about');
      await ui.button('Back').press('Enter');
      await ui.page.getByTestId('main-appearance-open').waitFor();
      assert.equal(ui.requests.filter(request => request.path === '/rest/v1/user_settings' && request.method !== 'GET').length, 0);
      evidence.cases.push({ name: 'buyer-settings-about', versionShown: true, supportShown: true, keyboardReturnedToSettings: true, writes: 0 });
    }));

  await scenario('Isolated currency routine can be removed and reinstalled without changing saved preferences', async () => {
    const before = settings(owner);
    const beforeProfile = profileCurrency(owner);
    pg('drop function public.set_my_currency_preference(text)');
    assert.equal(pg("select (to_regprocedure('public.set_my_currency_preference(text)') is null)::text"), 'true');
    pg(currencyMigration);
    assert.equal(pg("select (to_regprocedure('public.set_my_currency_preference(text)') is not null)::text"), 'true');
    assert.deepEqual(settings(owner), before);
    assert.equal(profileCurrency(owner), beforeProfile);
    evidence.cases.push({ name: 'buyer-currency-migration-roundtrip', droppedAndReinstalled: true, storedPreferencesPreserved: true });
  });
};
