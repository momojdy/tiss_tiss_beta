const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = file => readFileSync(join(__dirname, '../supabase/migrations', file), 'utf8');
const readPath = '/rest/v1/rpc/wantiss_work_drafts_list';
const deletePath = '/rest/v1/rpc/wantiss_remove_work_draft';
const draftId = '00000000-0000-4000-8000-000000000511';
const version = '00000000-0000-4000-8000-000000000611';
const draftCaption = 'Synthetic private Creator draft';

function definition(sql, name) {
  const start = sql.indexOf('create function ' + name + '(');
  const body = sql.indexOf('$$', start);
  const end = sql.indexOf('$$;', body + 2);
  assert.ok(start >= 0 && body > start && end > body);
  return sql.slice(start, end + 3);
}

module.exports = async ({ actors, pg, scenario, withPage, evidence }) => {
  const { owner, foreignOwner } = actors;
  const personas = [[owner, 'Synthetic Creator'], [foreignOwner, 'Synthetic Unrelated Buyer']];
  const drafts = migration('20261215200000_wantiss_creator_drafts_and_privacy.sql');
  const activity = migration('20261215113554_wantiss_server_profile_activity.sql');
  for (const [actor] of personas) assert.match(actor.id, /^[0-9a-f-]{36}$/i);
  const tableStart = drafts.indexOf('create table private.wantiss_work_drafts');
  const tableEnd = drafts.indexOf('create function private.wantiss_work_drafts_list');
  assert.ok(tableStart >= 0 && tableEnd > tableStart);
  pg(definition(activity, 'private.wantiss_profile_activity_actor'));
  pg(drafts.slice(tableStart, tableEnd));
  for (const schema of ['private', 'public']) {
    pg(definition(drafts, schema + '.wantiss_work_drafts_list'));
    pg(definition(drafts, schema + '.wantiss_remove_work_draft'));
    pg(`revoke all on function ${schema}.wantiss_work_drafts_list(),${schema}.wantiss_remove_work_draft(uuid,uuid) from public,anon;
        grant execute on function ${schema}.wantiss_work_drafts_list(),${schema}.wantiss_remove_work_draft(uuid,uuid) to authenticated;`);
  }
  pg('grant usage on schema private to authenticated;');
  for (const [actor, name] of personas) {
    pg(`insert into public.account_modes(user_id,mode) values ('${actor.id}','buyer') on conflict do nothing;
        update public.profiles set full_name='${name}' where id='${actor.id}';`);
  }
  pg(`insert into private.wantiss_work_drafts(id,user_id,edit_version,caption,private_work,signed,signature_choice,remember_privacy)
      values ('${draftId}','${owner.id}','${version}','${draftCaption}',true,false,'auto',false);
      notify pgrst, 'reload schema';`);
  const readOwned = actor => actor.sdk.rpc('wantiss_work_drafts_list');
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!(await readOwned(owner)).error) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  async function openDrafts(ui, actor, name) {
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text(name).first().tap();
    let releaseRead;
    const waitForCreator = new Promise(resolve => { releaseRead = resolve; });
    await ui.page.route(url => url.pathname === readPath, async route => {
      await waitForCreator;
      await route.fallback();
    });
    await ui.button('Social profile').tap();
    try {
      await ui.button('Creator center').tap();
    } finally {
      releaseRead();
    }
    await ui.button('Drafts').tap();
  }
  await scenario('The unrelated Buyer opens Drafts and sees a confirmed empty list before the owner deletes anything', () =>
    withPage({}, async ui => {
      const owned = await readOwned(owner);
      assert.equal(owned.error, null);
      assert.deepEqual(owned.data.map(row => row.id), [draftId]);
      assert.deepEqual((await readOwned(foreignOwner)).data, []);
      await openDrafts(ui, ...personas[1]);
      await ui.text('No saved drafts').waitFor();
      assert.equal(await ui.text(draftCaption).count(), 0);
      assert.ok(ui.requests.some(row => row.path === readPath && row.status === 200));
      assert.ok(!ui.requests.some(row => row.path === deletePath));
      await ui.screenshot('creator-drafts-unrelated-empty');
    }));

  await scenario('The Creator cancels one delete and confirms one scoped delete from the browser', () =>
    withPage({}, async ui => {
      await openDrafts(ui, ...personas[0]);
      await ui.text(draftCaption).waitFor();
      await ui.screenshot('creator-drafts-owned');
      const choose = async accept => {
        const dialog = ui.page.waitForEvent('dialog', { timeout: 8000 }).then(async shown => {
          assert.equal(shown.type(), 'confirm');
          assert.equal(shown.message(), 'Delete this draft?');
          await (accept ? shown.accept() : shown.dismiss());
        });
        await Promise.all([dialog, ui.button('Delete draft').tap()]);
      };
      await choose(false);
      assert.deepEqual((await readOwned(owner)).data.map(row => row.id), [draftId]);
      assert.equal(ui.requests.filter(row => row.path === deletePath).length, 0);
      await choose(true);
      await ui.text('No saved drafts').waitFor();
      assert.deepEqual((await readOwned(owner)).data, []);
      assert.deepEqual(ui.requests.filter(row => row.path === deletePath).map(row => row.status), [200]);
      await ui.button('Back').press('Enter');
      await ui.button('Drafts').waitFor();
      evidence.cases.push({ name: 'creator-drafts-owned-and-foreign', exactDraft: true, foreignEmpty: true,
        cancelWrites: 0, confirmedDeletes: 1, serverEmpty: true, returnedToCreatorCenter: true });
    }));
};
