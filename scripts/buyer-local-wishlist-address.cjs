const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { installSavedAddresses } = require('./buyer-local-addresses.cjs');

const preferencePath = '/rest/v1/user_profile_visibility';
const defaultAddress = '00000000-0000-4000-8000-000000000521';
const alternateAddress = '00000000-0000-4000-8000-000000000522';
const foreignAddress = '00000000-0000-4000-8000-000000000523';
const ownerName = 'Synthetic Wishlist Owner';

module.exports = async ({ actors, pg, scenario, withPage, evidence }) => {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[0-9a-f-]{36}$/i);
  installSavedAddresses(pg);

  const fixture = readFileSync(join(__dirname, '../handover/agent-4/fixtures/member-creator.sql'), 'utf8');
  const preferenceSchema = fixture.split('\n').filter(line => [
    'create table public.user_profile_visibility(',
    'alter table public.user_profile_visibility enable row level security;',
    'create policy fixture_preferences_owner on public.user_profile_visibility ',
  ].some(prefix => line.startsWith(prefix)));
  assert.equal(preferenceSchema.length, 3);
  pg(preferenceSchema.join('\n'));
  pg(readFileSync(join(__dirname, '../supabase/migrations/20261214124825_wantiss_private_wishlist_address.sql'), 'utf8'));
  pg(`grant select (user_id), insert (user_id), update (user_id) on public.user_profile_visibility to authenticated;
    insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer') on conflict do nothing;
    update public.profiles set full_name = '${ownerName}' where id = '${owner.id}';
    insert into public.user_addresses(id,user_id,recipient_name,phone_number,city,country,street_address,is_default) values
      ('${defaultAddress}','${owner.id}','Synthetic Buyer','+15095550181','Cap-Haitien','Haiti','Synthetic Home Street',true),
      ('${alternateAddress}','${owner.id}','Synthetic Buyer','+15095550181','Cap-Haitien','Haiti','Synthetic Work Street',false),
      ('${foreignAddress}','${foreignOwner.id}','Synthetic Foreign Buyer','+15095550182','Cap-Haitien','Haiti','Synthetic Foreign Street',true);
    insert into public.user_profile_visibility(user_id,wishlist_delivery_address_id) values
      ('${owner.id}','${defaultAddress}'),('${foreignOwner.id}','${foreignAddress}');
    notify pgrst,'reload schema';`);
  const preference = (actor, user = owner.id) => actor.sdk.from('user_profile_visibility')
    .select('wishlist_delivery_address_id').eq('user_id', user).maybeSingle();
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!(await preference(owner)).error) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  await scenario('Wishlist keeps the confirmed address on failure, then saves exactly one owned preference on retry', () => withPage({}, async ui => {
    assert.equal((await preference(owner)).data?.wishlist_delivery_address_id, defaultAddress);
    assert.equal((await preference(foreignOwner)).data, null);
    const foreignWrite = await foreignOwner.sdk.from('user_profile_visibility')
      .update({ wishlist_delivery_address_id: alternateAddress }).eq('user_id', foreignOwner.id);
    assert.equal(foreignWrite.error?.code, '22023');

    await ui.fill('Email', owner.email);
    await ui.fill('Password', owner.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text(ownerName).first().tap();
    await ui.button('Social profile').tap();
    await ui.button('Creator center').tap();
    await ui.button('Wishlist').tap();
    await ui.button('Wishlist settings').tap();
    const settings = ui.page.getByTestId('wishlist-address-settings');
    const selected = settings.getByRole('radio', { name: /Synthetic Home Street/, checked: true });
    const alternate = settings.getByRole('radio', { name: /Synthetic Work Street/ });
    try {
      await selected.waitFor();
    } catch (error) {
      throw new Error('Wishlist settings did not show the confirmed synthetic address.\n' + await settings.ariaSnapshot(), { cause: error });
    }
    assert.equal(await ui.text('Synthetic Foreign Street').count(), 0);

    let intercepted = 0;
    const matchPreference = url => url.pathname === preferencePath;
    const loseWrite = async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      intercepted++;
      await route.abort('failed');
    };
    await ui.page.route(matchPreference, loseWrite);
    await alternate.tap();
    await ui.text('Could not save this wishlist address.').waitFor();
    await selected.waitFor();
    assert.equal(intercepted, 1);
    assert.equal((await preference(owner)).data?.wishlist_delivery_address_id, defaultAddress);
    await ui.page.unroute(matchPreference, loseWrite);

    await alternate.tap();
    await ui.page.getByRole('radio', { name: /Synthetic Work Street/, checked: true }).waitFor();
    assert.equal((await preference(owner)).data?.wishlist_delivery_address_id, alternateAddress);
    assert.equal((await preference(foreignOwner, foreignOwner.id)).data?.wishlist_delivery_address_id, foreignAddress);
    assert.equal(ui.requests.filter(row => row.path === preferencePath && row.method === 'POST' && row.status < 300).length, 1);
    await ui.button('Close Wishlist settings').tap();
    await ui.button('Back').tap();
    await ui.button('Wishlist').waitFor();
    evidence.cases.push({ name: 'wishlist-address-confirm-and-retry', previousChoicePreserved: true, confirmedWrites: 1,
      foreignReadEmpty: true, foreignAddressRejected: true, returnedToCreator: true });
  }));
};
