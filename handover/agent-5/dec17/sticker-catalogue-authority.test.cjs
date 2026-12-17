const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {PGlite} = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const read = (root, file) => readFileSync(path.join(root, file), 'utf8');
const sql = file => read(consumer, 'supabase/migrations/' + file);
const identity = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const publisher = identity(851), editor = identity(852), member = identity(853);
const hash = 'a'.repeat(64);
const key = 'stickers.ti-wi.' + hash;
const storagePath = publisher + '/stickers/ti-wi/' + hash + '.png';
const item = {id: hash, label: 'Synthetic artwork', assetKey: key};
const collection = (baseVersion, items) => ({schema: 1, baseVersion,
  packs: [{id: 'ti-wi', label: 'Ti Wi', columns: 5, items}]});

async function actor(db, user) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? '']);
  await db.exec(user ? 'set role authenticated' : 'set role anon');
}

test('the staged Sticker Studio gate binds the same synthetic artwork across CMS, picker and retained message', async () => {
  const db = await PGlite.create();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage; create schema private;
      grant usage on schema auth to authenticated, anon;
      create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text);
      create function storage.foldername(name text) returns text[] language sql as $$select string_to_array(name,'/')$$;
      create table public.messages(sender_id uuid not null, body text not null);
      grant select,insert on public.messages to authenticated;
    `);
    await db.exec(sql('20261024000600_wantiss_admin_cms_security_foundation.sql'));
    await db.exec(sql('20261024110018_wantiss_staff_expiry_cms_assets.sql'));
    const cms = sql('20261024111421_wantiss_invite_cms_lifecycle_security.sql');
    await db.exec('create or replace function public.wantiss_admin_save_cms_draft' + cms
      .split('create or replace function public.wantiss_admin_save_cms_draft')[1]
      .split('create or replace function public.wantiss_admin_upsert_asset')[0]);
    await db.exec(sql('20261031191833_protect_goodies_financial_settings_from_cms_publish.sql'));
    await db.exec(`alter table public.wantiss_admin_staff add column if not exists invited_at timestamptz,
      add column if not exists invitation_expires_at timestamptz`);
    await db.exec(sql('20261117155800_goodies_admin_invitation_accepted_server_side.sql'));
    await db.exec(read(consumer, 'docs/stickers/sticker_guard.sql'));

    assert.equal(read(consumer, 'src/shared/messaging/stickerCatalogue.ts'),
      read(admin, 'src/features/admin/lib/stickerCatalogue.ts'));
    await db.query('insert into auth.users values($1,now()),($2,now()),($3,now())', [publisher, editor, member]);
    await db.query(`insert into wantiss_admin_staff(user_id,display_name,status,role)
      values($1,'Synthetic publisher','active','super_admin'),($2,'Synthetic editor','active','staff')`, [publisher, editor]);
    await db.query(`insert into wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
      values($1,'content.manage','edit',$2,'Synthetic edit only')`, [editor, publisher]);
    await db.query("insert into storage.objects values('wantiss-cms-assets',$1)", [storagePath]);

    const save = async payload => (await db.query("select wantiss_admin_save_cms_draft('wantiss.stickers','en',$1) as id", [payload])).rows[0].id;
    const publish = (id, version) => db.query('select wantiss_admin_publish_sticker_catalogue($1,$2)', [id, version]);
    const picker = async () => (await db.query('select wantiss_sticker_catalogue() as result')).rows[0].result;
    const message = body => db.query('insert into public.messages values($1,$2)', [member, body]);

    await actor(db, editor);
    const editOnly = await save(collection(0, []));
    await assert.rejects(publish(editOnly, 0), {code: '42501'});
    await actor(db, member);
    assert.equal((await picker()).version, 0);
    await assert.rejects(save(collection(0, [])), {code: '42501'});
    await message('Ordinary text and Unicode emoji 🙂');
    await actor(db, null);
    await assert.rejects(picker(), {code: '42501'});

    await actor(db, publisher);
    const asset = (await db.query(`select wantiss_admin_register_cms_asset($1,$2,'image/png',25,512,512,
      '{"en":"Synthetic artwork"}'::jsonb) as id`, [key, storagePath])).rows[0].id;
    const badDraft = await save(collection(0, [item, {...item, id: 'missing', assetKey: 'stickers.ti-wi.' + 'b'.repeat(64)}]));
    await assert.rejects(publish(badDraft, 0), /artwork must be published and available/);
    assert.equal((await db.query('select status from wantiss_cms_assets where id=$1', [asset])).rows[0].status, 'draft');

    const valid = await save(collection(0, [item]));
    await publish(valid, 0);
    const current = (await db.query('select id,version from wantiss_cms_content where id=$1 and status=$2', [valid, 'published'])).rows[0];
    assert.equal(current.id, valid);
    await assert.rejects(publish(editOnly, 0), /publication changed/);
    await actor(db, member);
    const response = await picker();
    assert.equal(response.version, current.version);
    assert.deepEqual(response.catalogue.packs[0].items, [item]);
    const marker = '[wantiss-sticker-v1]' + key;
    await message(marker);

    await actor(db, publisher);
    const hidden = await save(collection(current.version, [{...item, hidden: true}]));
    await publish(hidden, current.version);
    await actor(db, member);
    assert.equal((await picker()).catalogue.packs[0].items[0].hidden, true);
    await assert.rejects(message(marker), {code: '22023'});
    assert.equal((await db.query('select count(*)::int as n from messages where body=$1', [marker])).rows[0].n, 1);
    await actor(db, publisher);
    assert.equal((await db.query('select status from wantiss_cms_assets where id=$1', [asset])).rows[0].status, 'published');
  } finally {
    await db.close();
  }
});
