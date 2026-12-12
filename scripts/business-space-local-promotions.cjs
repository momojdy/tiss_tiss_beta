const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = name => fs.readFileSync(path.join(__dirname, '../supabase/migrations', name), 'utf8');

function migrationSection(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `Reconcile migration section ${from}`);
  return source.slice(start, end);
}

module.exports = async function verifyBusinessPromotions({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  const { ownerBusiness, foreignBusiness, ownerName, foreignName } = businesses;
  for (const id of [ownerBusiness, foreignBusiness]) assert.match(id, /^[a-f0-9-]{36}$/i);
  pg(migrationSection(
    migration('20261025124437_seed_server_validated_goodies_promotions.sql'),
    'create table if not exists public.goodies_promotions',
    'insert into public.goodies_promotions',
  ));
  pg(migrationSection(
    migration('20261106081225_goodies_reviews_preferences_and_store_link.sql'),
    'create or replace function public.goodies_vendor_promotions',
    'create or replace function private.goodies_notification_preference_filter',
  ));
  pg(`insert into public.business_features(business_id,feature,status)
       values ('${ownerBusiness}','stayz','active'),('${foreignBusiness}','goodies','active');
      insert into public.goodies_store_schedules(business_id,store_id,store_name) values
       ('${foreignBusiness}','census-store-promotions','Census Goodies store'),
       ('${ownerBusiness}','census-other-promotions','Census unrelated store');
      insert into public.goodies_promotions(code,discount_type,discount_value,store_id,expires_at) values
       ('CENSUSACTIVE','percent',10,'census-store-promotions',now()+interval '1 day'),
       ('CENSUSEXPIRED','free_delivery',0,'census-store-promotions',now()-interval '1 day'),
       ('CENSUSFOREIGN','percent',5,'census-other-promotions',now()+interval '1 day');
      notify pgrst, 'reload schema';`);

  async function openPromotions(ui, actor, workspaceName) {
    assert.match(actor.id, /^[a-f0-9-]{36}$/i);
    const initials = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
      from auth.users u left join public.profiles p on p.id=u.id where u.id='${actor.id}'`)
      .trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
    assert.ok(initials);
    await signIn(ui, actor);
    await ui.text(workspaceName).waitFor();
    await ui.button(initials).tap();
    await ui.text('Profile').waitFor();
    await ui.text('Promotions').tap();
    await ui.text('Promotions').waitFor();
  }

  await scenario('Goodies Promotions shows owned offers, keeps expired ones inactive and returns to Profile', async () => {
    await withPage({}, async ui => {
      await openPromotions(ui, foreignOwner, foreignName);
      const active = ui.text('CENSUSACTIVE');
      const expired = ui.text('CENSUSEXPIRED');
      await active.waitFor();
      await expired.waitFor();
      await active.locator('xpath=../../..').getByText('Active', {exact: true}).waitFor();
      await expired.locator('xpath=../../..').getByText('Inactive', {exact: true}).waitFor();
      assert.equal(await ui.text('CENSUSFOREIGN').count(), 0);
      assert.equal(await ui.button('Create').count(), 0);
      await ui.screenshot('business-goodies-promotions');
      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
    });
    const denied = await owner.sdk.rpc('goodies_vendor_promotions', {p_business: foreignBusiness});
    assert.equal(denied.error?.code, '42501');
    const raw = await foreignOwner.sdk.from('goodies_promotions').select('code');
    assert.equal(raw.error?.code, '42501');
    evidence.cases.push({name: 'business-goodies-promotion-scope', expiredInactive: true, foreignDenied: true, rawTableDenied: true, returnTarget: 'Profile'});
  });

  await scenario('Legacy promotion composer preserves input on invalid discount and discards the draft on Close', async () => {
    assert.equal(pg("select to_regclass('public.promotions') is null"), 'true', 'Update the scenario when the canonical legacy relation is restored');
    await withPage({}, async ui => {
      const read = ui.page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/promotions');
      await openPromotions(ui, owner, ownerName);
      assert.equal((await read).status(), 404);
      await ui.button('Create').tap();
      await ui.text('Create promotion').waitFor();
      const field = label => ui.text(label).locator('xpath=..').locator('input');
      const submit = ui.button('Submit for review');
      assert.ok(await submit.isDisabled());
      await field('Title').fill('Census draft');
      await field('Discount %').fill('91');
      assert.equal(await field('Title').inputValue(), 'Census draft');
      assert.ok(await submit.isDisabled());
      await field('Discount %').fill('10');
      assert.ok(await submit.isEnabled());
      await ui.screenshot('business-legacy-promotion-draft');
      await ui.label('Close').tap();
      await ui.button('Create').tap();
      await ui.text('Create promotion').waitFor();
      assert.equal(await field('Title').inputValue(), '');
      assert.equal(await field('Discount %').inputValue(), '10');
      assert.ok(await submit.isDisabled());
      await ui.label('Close').tap();
      assert.ok(!ui.requests.some(request => request.path === '/rest/v1/promotions' && request.method !== 'GET'));
      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
    });
    evidence.cases.push({name: 'business-legacy-promotion-draft', validation: true, draftDiscarded: true, writes: 0, returnTarget: 'Profile', backendSchema: 'legacy relation absent from reconstruction'});
  });
};
