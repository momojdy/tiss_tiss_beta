const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');

const { PGlite } = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');
const root = path.resolve(process.env.HOME_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const admin = path.resolve(process.env.TISS_ADMIN_ROOT || path.join(root, '../tiss-admin'));
const migration = (checkout, file) => readFileSync(path.join(checkout, 'supabase/migrations', file), 'utf8');
const editor = '10000000-0000-4000-8000-000000000051';
const publisher = '10000000-0000-4000-8000-000000000052';
const member = '10000000-0000-4000-8000-000000000053';
const key = 'dictionary.account.wallet.walletutilityscreen';
const activityKey = 'dictionary.account.wallet.walletactivityscreen';
const creator = 'dictionary.creator_center';

async function setup(db) {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    create table public.wantiss_admin_staff (
      user_id uuid primary key, status text, role text, invited_at timestamptz, invitation_expires_at timestamptz
    );
    create table public.wantiss_admin_permission_grants (
      staff_user_id uuid, permission_key text, access_level text, expires_at timestamptz, revoked_at timestamptz
    );
    create table public.wantiss_cms_content (
      id uuid primary key default gen_random_uuid(), content_key text not null, locale text not null,
      version integer not null, payload jsonb not null, status text not null, created_by uuid, updated_by uuid,
      published_by uuid, published_at timestamptz, updated_at timestamptz default now(),
      unique(content_key,locale,version)
    );
    create table public.wantiss_admin_audit_log (
      actor_user_id uuid, action text, resource_type text, resource_id text, reason text, after_state jsonb
    );
    insert into auth.users(id,email_confirmed_at) values
      ('${editor}',now()), ('${publisher}',now()), ('${member}',now());
    insert into public.wantiss_admin_staff(user_id,status,role) values
      ('${editor}','active','staff'), ('${publisher}','active','staff');
    insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values
      ('${editor}','content.manage','edit'), ('${publisher}','content.publish','manage'),
      ('${publisher}','content.archive','manage');
  `);
  const permissions = migration(root, '20261117155800_goodies_admin_invitation_accepted_server_side.sql');
  const permissionStart = permissions.indexOf('create or replace function public.wantiss_has_permission(');
  const permissionEnd = permissions.indexOf('$body$;', permissions.indexOf('as $body$', permissionStart) + 'as $body$'.length);
  assert(permissionStart >= 0 && permissionEnd > permissionStart);
  await db.exec(permissions.slice(permissionStart, permissionEnd + '$body$;'.length));

  const lifecycle = migration(root, '20261024111421_wantiss_invite_cms_lifecycle_security.sql');
  const lifecycleStart = lifecycle.indexOf('create or replace function public.wantiss_admin_save_cms_draft(');
  const lifecycleEnd = lifecycle.indexOf('create or replace function public.wantiss_admin_upsert_asset(', lifecycleStart);
  assert(lifecycleStart >= 0 && lifecycleEnd > lifecycleStart);
  await db.exec(lifecycle.slice(lifecycleStart, lifecycleEnd));
  await db.exec(migration(root, '20261031191833_protect_goodies_financial_settings_from_cms_publish.sql'));
  await db.exec(migration(root, '20261122200500_fix_published_content_archived_version_visibility.sql'));
  await db.exec(migration(admin, '20261215174600_wantiss_creator_dictionary_title.sql'));
  // Match the original published-content function's execute grant, preserved by CREATE OR REPLACE.
  await db.exec('revoke all on function public.wantiss_cms_published_content(text) from public; grant execute on function public.wantiss_cms_published_content(text) to anon, authenticated;');
}

async function actor(db, id) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
  await db.exec(id ? 'set role authenticated' : 'set role anon');
}

async function draft(db, contentKey, locale, payload) {
  const { rows } = await db.query(
    'select public.wantiss_admin_save_cms_draft($1,$2,$3::jsonb) result',
    [contentKey, locale, JSON.stringify(payload)],
  );
  return rows[0].result;
}
const live = async (db, contentKey, locale) => (await db.query(
  'select locale,version,payload from public.wantiss_cms_published_content($1) where content_key=$2', [locale, contentKey],
)).rows;
const publish = (db, id) => db.query('select public.wantiss_admin_publish_cms_version($1)', [id]);
const archive = (db, id) => db.query('select public.wantiss_admin_archive_cms_version($1)', [id]);

test('tracked CMS lifecycle and Creator contract in disposable PostgreSQL', async t => {
  const db = await PGlite.create();
  try {
    await setup(db);
    let walletDraft;
    let firstCreator;
    let secondCreator;
    await t.test('anonymous and ordinary member have read-only published access', async () => {
      await actor(db);
      assert.deepEqual(await live(db, key, 'zh-CN'), []);
      await assert.rejects(draft(db, key, 'zh-CN', { title: 'Synthetic copy' }), { code: '42501' });
      await actor(db, member);
      await assert.rejects(draft(db, key, 'zh-CN', { title: 'Synthetic copy' }), { code: '42501' });
    });
    await t.test('writer accepts zh-CN and rejects zh-Hans while drafts stay private', async () => {
      await actor(db, editor);
      await assert.rejects(draft(db, key, 'zh-Hans', { title: '示例账单' }), /Invalid locale/);
      walletDraft = await draft(db, key, 'zh-CN', { title: '示例账单' });
      await assert.rejects(publish(db, walletDraft), { code: '42501' });
      await actor(db);
      assert.deepEqual(await live(db, key, 'zh-CN'), []);
    });
    await t.test('publisher exposes the exact zh-CN copy through the public reader', async () => {
      await actor(db, publisher);
      await assert.rejects(draft(db, key, 'zh-CN', { title: 'Other' }), { code: '42501' });
      await publish(db, walletDraft);
      await actor(db);
      assert.deepEqual(await live(db, key, 'zh-CN'), [{ locale: 'zh-CN', version: 1, payload: { title: '示例账单' } }]);
      assert.deepEqual(await live(db, key, 'zh-Hans'), []);
    });
    for(const [title,screenKey,component,count,output,editKey] of [
      ['Hybrid operator','dictionary.account.vendor.operatorworkspace','operators/OperatorWorkspace.tsx',23,process.env.WANTISS_OPERATOR_COPY,'choose'],
      ['General seller answer','dictionary.account.vendor.generalproductquestions','businessSpace/GeneralProductQuestions.tsx',17,process.env.WANTISS_SELLER_COPY,'reply'],
    ]) await t.test(title+' copy stays separate from scoped records in five locales', {
      skip: output === undefined,
    }, async () => {
      const registry = file => JSON.parse(readFileSync(file,'utf8')).filter(row=>row.key===screenKey);
      const rows=registry(path.join(root,'src/content/accountSurfaceCopy.json'));
      assert.equal(rows.length,1);
      assert.deepEqual(rows,registry(path.join(admin,'src/features/admin/screens/content/accountSurfaceCopy.json')));
      const fields=rows[0].fields;
      const source=readFileSync(path.join(root,'src/screens',component),'utf8');
      const labels=[...source.matchAll(/copy\('([^']+)', *'([^']+)'\)/g)].map(([,id,fallback])=>({id,fallback}));
      assert.deepEqual(Object.fromEntries(fields.map(x=>[x.id,x.fallback])),Object.fromEntries(labels.map(x=>[x.id,x.fallback])));
      if(screenKey.endsWith('.operatorworkspace'))assert.deepEqual(fields,labels);
      for(const label of labels)assert.deepEqual(fields.find(field=>field.id===label.id),label);
      assert.equal(fields.length,count);
      assert.equal(new Set(fields.map(field=>field.id)).size,count);
      const published=[];
      for(const locale of ['en','ht','fr','es','zh-CN']){
        const payload=Object.fromEntries(fields.map(({id,fallback})=>[id,fallback+' · '+locale]));
        await actor(db,member);
        await assert.rejects(draft(db,screenKey,locale,payload),{code:'42501'});
        await actor(db,editor);
        const version=await draft(db,screenKey,locale,payload);
        await assert.rejects(publish(db,version),{code:'42501'});
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[]);
        await actor(db,publisher);
        await publish(db,version);
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[{locale,version:1,payload}]);
        if(locale==='en') {
          for(const [n,value] of [[2,{...payload,[editKey]:'Synthetic changed label'}],[3,payload]]) {
            await actor(db,editor);
            const id=await draft(db,screenKey,locale,value);
            await actor(db,publisher);
            await publish(db,id);
            await actor(db);
            assert.deepEqual(await live(db,screenKey,locale),[{locale,version:n,payload:value}]);
          }
        }
        published.push({content_key:screenKey,...(await live(db,screenKey,locale))[0]});
      }
      writeFileSync(output,JSON.stringify(published,null,2)+'\n');
    });
    await t.test('General merchant voucher presentation publishes in five locales and preserves the earlier version after rollback', {
      skip: process.env.WANTISS_CMS_VOUCHERS !== '1',
    }, async () => {
      const voucherKey = 'dictionary.account.vendor.generalvoucherdrafts';
      const consumer = JSON.parse(readFileSync(path.join(root, 'src/content/accountSurfaceCopy.json'), 'utf8'))
        .find(screen => screen.key === voucherKey);
      const studio = JSON.parse(readFileSync(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'), 'utf8'))
        .find(screen => screen.key === voucherKey);
      assert.deepEqual(studio, consumer);
      assert.equal(consumer.group, 'Vendor');
      assert.deepEqual(consumer.fields.map(field => field.id), [
        'copy_voucher_markets_loading', 'copy_voucher_markets_unavailable', 'copy_voucher_campaigns_loading',
        'copy_voucher_campaigns_unavailable', 'copy_voucher_page_empty',
      ]);

      const ts = createRequire(path.join(root, 'package.json'))('typescript');
      const local = {exports: {}};
      const source = readFileSync(path.join(root, 'src/lib/profileExtraText.ts'), 'utf8');
      new Function('module', 'exports', ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS},
      }).outputText)(local, local.exports);
      const {profileExtraText} = local.exports;
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const language = locale === 'zh-CN' ? 'zh-Hans' : locale;
        const payload = Object.fromEntries(consumer.fields.map(field => {
          const fallback = profileExtraText(voucherKey, language, field.fallback);
          assert.ok(fallback.trim());
          if (language !== 'en') assert.notEqual(fallback, field.fallback);
          return [field.id, fallback];
        }));
        await actor(db, editor);
        const staged = await draft(db, voucherKey, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, voucherKey, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db, member);
        assert.deepEqual(await live(db, voucherKey, locale), [{locale, version: 1, payload}]);
      }
      const original = await live(db, voucherKey, 'fr');
      await actor(db, editor);
      const replacement = await draft(db, voucherKey, 'fr', {copy_voucher_page_empty: 'Texte de test'});
      await actor(db, publisher);
      await db.exec('begin');
      try {
        await publish(db, replacement);
        await actor(db, member);
        assert.deepEqual(await live(db, voucherKey, 'fr'), [
          {locale: 'fr', version: 2, payload: {copy_voucher_page_empty: 'Texte de test'}},
        ]);
      } finally {
        await db.exec('rollback');
      }
      await actor(db, member);
      assert.deepEqual(await live(db, voucherKey, 'fr'), original);
    });
    await t.test('General fulfillment copy requires authorized publication in five locales and rolls back to the live version', {
      skip: process.env.WANTISS_CMS_GENERAL_FULFILLMENT !== '1',
    }, async () => {
      const screenKey = 'dictionary.account.vendor.generalfulfillment';
      const registry = relativePath => JSON.parse(readFileSync(relativePath, 'utf8')).find(screen => screen.key === screenKey);
      const screen = registry(path.join(root, 'src/content/accountSurfaceCopy.json'));
      assert.deepEqual(registry(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')), screen);
      assert.equal(screen.group, 'Vendor');
      assert.deepEqual(screen.fields.map(field => field.id), [
        'copy_fulfillment_loading', 'copy_fulfillment_reload', 'copy_fulfillment_markets_error',
        'copy_fulfillment_unconfirmed', 'copy_fulfillment_saved', 'copy_shop_loading',
        'copy_shop_read_error', 'copy_shop_unconfirmed', 'copy_shop_saved',
      ]);
      const ts = createRequire(path.join(root, 'package.json'))('typescript');
      const translation = {exports: {}};
      new Function('module', 'exports', ts.transpileModule(readFileSync(path.join(root, 'src/lib/profileExtraText.ts'), 'utf8'), {
        compilerOptions: {module: ts.ModuleKind.CommonJS},
      }).outputText)(translation, translation.exports);

      const published = [];
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const appLocale = locale === 'zh-CN' ? 'zh-Hans' : locale;
        const payload = {};
        for (const field of screen.fields) {
          const copy = translation.exports.profileExtraText(screenKey, appLocale, field.fallback);
          assert.ok(copy.trim() && copy.length <= 300);
          if (locale !== 'en') assert.notEqual(copy, field.fallback);
          payload[field.id] = copy;
        }
        await actor(db, editor);
        const staged = await draft(db, screenKey, locale, payload);
        await assert.rejects(publish(db, staged), {code: '42501'});
        await actor(db, member);
        assert.deepEqual(await live(db, screenKey, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db);
        const rows = await live(db, screenKey, locale);
        assert.deepEqual(rows, [{locale, version: 1, payload}]);
        published.push({...rows[0], content_key: screenKey});
      }

      const original = await live(db, screenKey, 'fr');
      const payload = {...original[0].payload, copy_shop_saved: 'Test de publication'};
      await actor(db, editor);
      const staged = await draft(db, screenKey, 'fr', payload);
      await actor(db, publisher);
      await db.exec('begin');
      try {
        await publish(db, staged);
        await actor(db, member);
        assert.deepEqual(await live(db, screenKey, 'fr'), [{locale: 'fr', version: 2, payload}]);
      } finally {
        await db.exec('rollback');
      }
      await actor(db);
      assert.deepEqual(await live(db, screenKey, 'fr'), original);
      const readback = process.env.WANTISS_GENERAL_FULFILLMENT_CONTENT_READBACK;
      if (readback) writeFileSync(readback, JSON.stringify(published, null, 2) + '\n');
    });
    await t.test('General Group Buy copy publishes in five locales without editing campaign data', {
      skip: process.env.WANTISS_CMS_GENERAL_GROUP_DRAFT !== '1',
    }, async () => {
      const screenKey = 'dictionary.account.vendor.generalgroupbuydraft';
      const registry = filename => JSON.parse(readFileSync(filename, 'utf8')).find(screen => screen.key === screenKey);
      const screen = registry(path.join(root, 'src/content/accountSurfaceCopy.json'));
      assert.deepEqual(screen, registry(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')));
      assert.deepEqual(screen.fields.map(field => field.id), [
        'draft_open','draft_close','draft_intro','browse_only','read_failed','variant_empty',
        'retry','draft_saved','draft_save','draft_unconfirmed','draft_conflict',
      ]);
      const ts = createRequire(path.join(root, 'package.json'))('typescript');
      const translation = {exports:{}};
      new Function('module','exports',ts.transpileModule(readFileSync(path.join(root,'src/lib/generalGroupBuyCopy.ts'),'utf8'), {
        compilerOptions:{module:ts.ModuleKind.CommonJS},
      }).outputText)(translation,translation.exports);
      for (const locale of ['en','ht','fr','es','zh-CN']) {
        const appLocale = locale==='zh-CN' ? 'zh-Hans' : locale;
        const payload = Object.fromEntries(screen.fields.map(({id,fallback})=>{
          const value=translation.exports.groupBuyCopy(appLocale,fallback);
          assert.ok(value.trim()&&value.length<=300);
          if(locale!=='en')assert.notEqual(value,fallback);
          return [id,value];
        }));
        await actor(db,editor);
        const v1 = await draft(db,screenKey,locale,payload);
        await assert.rejects(publish(db,v1),{code:'42501'});
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[]);
        await actor(db,publisher);
        await publish(db,v1);
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[{locale,version:1,payload}]);
      }
      const before = await live(db,screenKey,'fr');
      const changed = {...before[0].payload,draft_saved:'Brouillon vérifié'};
      await actor(db,editor);
      const v2 = await draft(db,screenKey,'fr',changed);
      await actor(db,publisher);
      await db.exec('begin');
      try {
        await publish(db,v2);
        await actor(db);
        assert.deepEqual(await live(db,screenKey,'fr'),[{locale:'fr',version:2,payload:changed}]);
      } finally {
        await db.exec('rollback');
      }
      await actor(db);
      assert.deepEqual(await live(db,screenKey,'fr'),before);
    });

    await t.test('Stayz merchant booking labels publish in five locales and preserve the previous copy on rollback', {
      skip: process.env.WANTISS_CMS_STAYZ_BOOKINGS !== '1',
    }, async () => {
      const screenKey = 'dictionary.account.vendor.stayzmerchantbookings';
      const registry = filename => JSON.parse(readFileSync(filename, 'utf8')).find(screen => screen.key === screenKey);
      const screen = registry(path.join(root, 'src/content/accountSurfaceCopy.json'));
      assert.deepEqual(screen, registry(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')));
      assert.deepEqual(screen.fields.map(field => field.id), [
        'heading','listLoading','listUnavailable','timeZone','emptyPage','refresh','openDetail','closeDetail',
        'previous','next','detailLoading','detailUnavailable','detailHeading','property','guests','total',
      ]);
      const ts = createRequire(path.join(root, 'package.json'))('typescript');
      const messages = {exports:{}};
      new Function('module','exports',ts.transpileModule(readFileSync(path.join(root,'src/screens/businessSpace/stayzBookingCopy.ts'),'utf8'), {
        compilerOptions:{module:ts.ModuleKind.CommonJS},
      }).outputText)(messages,messages.exports);
      const copy = messages.exports.stayzBookingText;
      const published = [];
      for (const locale of ['en','ht','fr','es','zh-CN']) {
        const appLocale = locale==='zh-CN' ? 'zh-Hans' : locale;
        const payload = Object.fromEntries(screen.fields.map(({id,fallback})=>{
          assert.equal(copy('en',id),fallback);
          const value = copy(appLocale,id);
          assert(value.trim()&&value.length<=300);
          if(locale!=='en')assert.notEqual(value,fallback);
          // Keep the localized fixtures distinct from the built-in copy in the browser.
          return [id,locale==='fr'||locale==='zh-CN'?value+' · CMS':value];
        }));
        await actor(db,member);
        await assert.rejects(draft(db,screenKey,locale,payload),{code:'42501'});
        await actor(db,editor);
        const v1 = await draft(db,screenKey,locale,payload);
        await assert.rejects(publish(db,v1),{code:'42501'});
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[]);
        await actor(db,publisher);
        await publish(db,v1);
        await actor(db);
        const rows = await live(db,screenKey,locale);
        assert.deepEqual(rows,[{locale,version:1,payload}]);
        published.push({...rows[0],content_key:screenKey});
      }
      const before = await live(db,screenKey,'fr');
      const changed = {...before[0].payload,heading:'Réservations confirmées par la publication'};
      await actor(db,editor);
      const v2 = await draft(db,screenKey,'fr',changed);
      await actor(db,publisher);
      await db.exec('begin');
      try {
        await publish(db,v2);
        await actor(db);
        assert.deepEqual(await live(db,screenKey,'fr'),[{locale:'fr',version:2,payload:changed}]);
      } finally {
        await db.exec('rollback');
      }
      await actor(db);
      assert.deepEqual(await live(db,screenKey,'fr'),before);
      if(process.env.WANTISS_STAYZ_BOOKING_COPY_READBACK)writeFileSync(process.env.WANTISS_STAYZ_BOOKING_COPY_READBACK,JSON.stringify(published,null,2)+'\n');
    });

    await t.test('General merchant order presentation publishes in five locales and restores earlier live copy', {
      skip: process.env.WANTISS_CMS_GENERAL_ORDER_COPY !== '1',
    }, async () => {
      const screenKey = 'dictionary.account.vendor.generalmerchantorders';
      const registry = filename => JSON.parse(readFileSync(filename, 'utf8')).find(screen => screen.key === screenKey);
      const screen = registry(path.join(root,'src/content/accountSurfaceCopy.json'));
      assert.deepEqual(screen,registry(path.join(admin,'src/features/admin/screens/content/accountSurfaceCopy.json')));
      assert.deepEqual(screen.fields.map(field=>field.id), [
        'listLoading','listUnavailable','emptyPage','refresh','previous','next','updateUnconfirmed','updateConfirmed','waitingForReceipt',
      ]);
      const ts = createRequire(path.join(root,'package.json'))('typescript');
      const translations = {exports:{}};
      new Function('module','exports',ts.transpileModule(readFileSync(path.join(root,'src/lib/profileExtraText.ts'),'utf8'), {
        compilerOptions:{module:ts.ModuleKind.CommonJS},
      }).outputText)(translations,translations.exports);
      const copy = translations.exports.profileExtraText;
      const published = [];
      for (const locale of ['en','ht','fr','es','zh-CN']) {
        const appLocale = locale==='zh-CN' ? 'zh-Hans' : locale;
        const payload = Object.fromEntries(screen.fields.map(({id,fallback})=>{
          assert.equal(copy(screenKey,'en',fallback),fallback);
          const value = copy(screenKey,appLocale,fallback);
          assert(value.trim() && (value+' · CMS').length<=300);
          if(locale!=='en') {
            assert.notEqual(value,fallback);
            if (id !== 'previous' && id !== 'next') {
              assert.equal(copy('dictionary.account.vendor.other',appLocale,fallback),fallback);
            }
          }
          return [id,value+' · CMS'];
        }));
        await actor(db,member);
        await assert.rejects(draft(db,screenKey,locale,payload),{code:'42501'});
        await actor(db,editor);
        const version = await draft(db,screenKey,locale,payload);
        await assert.rejects(publish(db,version),{code:'42501'});
        await actor(db);
        assert.deepEqual(await live(db,screenKey,locale),[]);
        await actor(db,publisher);
        await publish(db,version);
        await actor(db);
        const rows = await live(db,screenKey,locale);
        assert.deepEqual(rows,[{locale,version:1,payload}]);
        published.push({...rows[0],content_key:screenKey});
      }
      const [before] = await live(db,screenKey,'fr');
      const changed = {...before.payload,listUnavailable:'La liste des commandes est temporairement indisponible.'};
      await actor(db,editor);
      const changedDraft=await draft(db,screenKey,'fr',changed);
      await actor(db);
      assert.deepEqual(await live(db,screenKey,'fr'),[before]);
      await actor(db,publisher);
      await publish(db,changedDraft);
      await actor(db);
      assert.deepEqual(await live(db,screenKey,'fr'),[{locale:'fr',version:2,payload:changed}]);
      await actor(db,editor);
      const restoredDraft=await draft(db,screenKey,'fr',before.payload);
      await actor(db,publisher);
      await publish(db,restoredDraft);
      await actor(db);
      const [restored] = await live(db,screenKey,'fr');
      assert.deepEqual(restored,{...before,version:3});
      published[published.findIndex(row=>row.locale==='fr')]={...restored,content_key:screenKey};
      if(process.env.WANTISS_GENERAL_ORDER_COPY_READBACK) {
        writeFileSync(process.env.WANTISS_GENERAL_ORDER_COPY_READBACK,JSON.stringify(published,null,2)+'\n');
      }
    });

    await t.test('Habita stores Simplified Chinese drafts as zh-CN and publishes the same copy', {
      skip: process.env.WANTISS_CMS_HABITA_LOCALE !== '1',
    }, async () => {
      const habitaKey = 'habita.home';
      const original = {v:1,copy:{Explore:'探索房源'},images:{}};
      const updated = {v:1,copy:{Explore:'探索新房源'},images:{}};
      await actor(db,editor);
      await assert.rejects(draft(db,habitaKey,'zh-Hans',original),/Invalid locale/);
      const initial = await draft(db,habitaKey,'zh-CN',original);
      await assert.rejects(publish(db,initial),{code:'42501'});
      await actor(db);
      assert.deepEqual(await live(db,habitaKey,'zh-CN'),[]);
      await actor(db,publisher);
      await publish(db,initial);
      await actor(db);
      assert.deepEqual(await live(db,habitaKey,'zh-CN'),[{locale:'zh-CN',version:1,payload:original}]);
      assert.deepEqual(await live(db,habitaKey,'zh-Hans'),[]);
      await actor(db,editor);
      const second = await draft(db,habitaKey,'zh-CN',updated);
      await actor(db);
      assert.deepEqual(await live(db,habitaKey,'zh-CN'),[{locale:'zh-CN',version:1,payload:original}]);
      await actor(db,publisher);
      await publish(db,second);
      await actor(db);
      assert.deepEqual(await live(db,habitaKey,'zh-CN'),[{locale:'zh-CN',version:2,payload:updated}]);
      await actor(db,editor);
      const restore = await draft(db,habitaKey,'zh-CN',original);
      await actor(db,publisher);
      await publish(db,restore);
      await actor(db);
      const [restored] = await live(db,habitaKey,'zh-CN');
      assert.deepEqual(restored,{locale:'zh-CN',version:3,payload:original});
      if(process.env.WANTISS_HABITA_CMS_READBACK) {
        writeFileSync(process.env.WANTISS_HABITA_CMS_READBACK,JSON.stringify({ids:{initial,second,restore},restored:{...restored,content_key:habitaKey}},null,2)+'\n');
      }
    });

    await t.test('Wallet Insights loading copy follows published locale and preserves the prior version on rollback', {
      skip: process.env.WANTISS_CMS_WALLET_INSIGHTS !== '1',
    }, async () => {
      const insightKey = 'dictionary.account.wallet.walletinsightsscreen';
      const field = 'copy_wallet_insights_loading';
      const registered = checkout => JSON.parse(readFileSync(checkout, 'utf8'))
        .find(screen => screen.key === insightKey)?.fields.find(item => item.id === field);
      const consumerField = registered(path.join(root, 'src/content/accountSurfaceCopy.json'));
      const adminField = registered(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'));
      assert.deepEqual(consumerField, {id: field, fallback: 'Loading Wallet insights'});
      assert.deepEqual(adminField, consumerField);
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const payload = {[field]: 'Synthetic Wallet Insights loading in ' + locale};
        await actor(db, editor);
        const staged = await draft(db, insightKey, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, insightKey, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db, member);
        assert.deepEqual(await live(db, insightKey, locale), [{locale, version: 1, payload}]);
      }
      const original = await live(db, insightKey, 'fr');
      await actor(db, editor);
      const replacement = await draft(db, insightKey, 'fr', {[field]: 'Synthetic replacement loading message'});
      await actor(db, publisher);
      await db.exec('begin');
      try {
        await publish(db, replacement);
        await actor(db, member);
        assert.deepEqual(await live(db, insightKey, 'fr'), [
          {locale: 'fr', version: 2, payload: {[field]: 'Synthetic replacement loading message'}},
        ]);
      } finally {
        await db.exec('rollback');
      }
      await actor(db, member);
      assert.deepEqual(await live(db, insightKey, 'fr'), original);
    });
    await t.test('Wallet Activity whole sentences stay private until published and read back in all five storage locales', async () => {
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const payload = { copy_wallet_activity_empty_history: `Synthetic empty history in ${locale}`,
          copy_wallet_activity_filter_rewards: `Synthetic rewards in ${locale}` };
        await actor(db, editor);
        const activityDraft = await draft(db, activityKey, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, activityKey, locale), []);
        await actor(db, publisher);
        await publish(db, activityDraft);
        await actor(db, member);
        assert.deepEqual(await live(db, activityKey, locale), [{ locale, version: 1, payload }]);
      }
    });
    await t.test('Creator Drafts presentation reads back only after publication in each approved locale', async () => {
      const draftKey = 'dictionary.account.social.workdrafts';
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const payload = { copy_f592e6a4db3c: `Synthetic heading in ${locale}`,
          copy_e908c794ff0d: `Synthetic empty copy in ${locale}` };
        await actor(db, editor);
        const copyDraft = await draft(db, draftKey, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, draftKey, locale), []);
        await actor(db, publisher);
        await publish(db, copyDraft);
        await actor(db, member);
        assert.deepEqual(await live(db, draftKey, locale), [{locale, version: 1, payload}]);
      }
    });
    await t.test('Wishlist address guidance publishes as presentation in all five storage locales', async () => {
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const entries = {
          'dictionary.account.social.wishlistaddresssettings': {
            copy_saved_address: `Synthetic caption in ${locale}`,
            copy_save_address_failed: `Synthetic recovery copy in ${locale}`,
          },
          'dictionary.account.social.profilewishesscreen': {
            copy_added_address_unselected: `Synthetic selection guidance in ${locale}`,
          },
        };
        for (const [key, payload] of Object.entries(entries)) {
          await actor(db, editor);
          const staged = await draft(db, key, locale, payload);
          await actor(db, member);
          assert.deepEqual(await live(db, key, locale), []);
          await actor(db, publisher);
          await publish(db, staged);
          await actor(db, member);
          assert.deepEqual(await live(db, key, locale), [{ locale, version: 1, payload }]);
        }
      }
    });
    await t.test('Published Works gallery labels read back only after authorized publication', async () => {
      const galleryKey = 'dictionary.account.social.profilepublishedworks';
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const payload = { copy_loading_works: `Synthetic loading label in ${locale}`,
          copy_gallery_open_work: `Synthetic open label in ${locale}` };
        await actor(db, editor);
        const staged = await draft(db, galleryKey, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, galleryKey, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db, member);
        assert.deepEqual(await live(db, galleryKey, locale), [{ locale, version: 1, payload }]);
      }
    });
    await t.test('General import job copy publishes by locale and a rolled-back publication preserves the current version', async () => {
      const jobKey = 'dictionary.account.vendor.generalimportjobs';
      const output=process.env.WANTISS_SUPPLIER_COPY;
      const published=[];
      let fields=[];
      if(output){
        const registry=file=>JSON.parse(readFileSync(file,'utf8')).filter(row=>row.key===jobKey);
        const rows=registry(path.join(root,'src/content/accountSurfaceCopy.json'));
        assert.equal(rows.length,1);
        assert.deepEqual(rows,registry(path.join(admin,'src/features/admin/screens/content/accountSurfaceCopy.json')));
        fields=rows[0].fields;
        assert.equal(new Set(fields.map(field=>field.id)).size,21);
        const source=readFileSync(path.join(root,'src/screens/businessSpace/GeneralProductsWorkspace.tsx'),'utf8');
        const refresh=[...source.matchAll(/copy\('(copy_refresh_\w+)','([^']+)'\)/g)].map(([,id,fallback])=>({id,fallback}));
        assert.equal(refresh.length,5);
        assert.deepEqual(fields.filter(field=>field.id.startsWith('copy_refresh_')),refresh);
      }
      for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
        const payload = { ...Object.fromEntries(fields.map(({id,fallback})=>[id,fallback+' · '+locale])),
          copy_import_job_reference: `Synthetic reference in ${locale}`,
          copy_import_job_cancel_requested: `Synthetic pending cancellation in ${locale}` };
        await actor(db, member);
        await assert.rejects(draft(db,jobKey,locale,payload),{code:'42501'});
        await actor(db, editor);
        const staged = await draft(db, jobKey, locale, payload);
        await assert.rejects(publish(db,staged),{code:'42501'});
        await actor(db, member);
        assert.deepEqual(await live(db, jobKey, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db, member);
        const current=await live(db,jobKey,locale);
        assert.deepEqual(current,[{locale,version:1,payload}]);
        published.push({...current[0],content_key:jobKey});
      }
      const first = await live(db, jobKey, 'fr');
      await actor(db, editor);
      const replacement = await draft(db, jobKey, 'fr', { copy_import_job_reference: 'Synthetic replacement' });
      await actor(db, publisher);
      await db.exec('begin');
      try {
        await publish(db, replacement);
        await actor(db, member);
        assert.equal((await live(db, jobKey, 'fr'))[0].payload.copy_import_job_reference, 'Synthetic replacement');
      } finally {
        await db.exec('rollback');
      }
      await actor(db, member);
      assert.deepEqual(await live(db, jobKey, 'fr'), first);
      if(output)writeFileSync(output,JSON.stringify(published,null,2)+'\n');
    });
    await t.test('Shopping Guide saves complete language copy and rolls back a version to the exact prior public payload', async () => {
      const ts = createRequire(path.join(admin,'package.json'))('typescript');
      const module = { exports: {} };
      const source = readFileSync(path.join(admin,'src/features/admin/lib/shoppingGuideContent.ts'),'utf8');
      const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
      new Function('module','exports',compiled)(module,module.exports);
      const { SHOPPING_GUIDE_KEY, GUIDE_DEFAULTS, GUIDE_LOCALES, guideCmsLocale } = module.exports;
      for (const language of GUIDE_LOCALES) {
        const locale = guideCmsLocale(language);
        const payload = { ...GUIDE_DEFAULTS[language], title: 'Synthetic Shopping Guide ' + locale };
        await actor(db, editor);
        const staged = await draft(db, SHOPPING_GUIDE_KEY, locale, payload);
        await actor(db, member);
        assert.deepEqual(await live(db, SHOPPING_GUIDE_KEY, locale), []);
        await actor(db, publisher);
        await publish(db, staged);
        await actor(db, member);
        assert.deepEqual(await live(db, SHOPPING_GUIDE_KEY, locale), [{ locale, version: 1, payload }]);
      }
      const first = await live(db, SHOPPING_GUIDE_KEY, 'zh-CN');
      await actor(db, editor);
      const revised = await draft(db, SHOPPING_GUIDE_KEY, 'zh-CN', { ...first[0].payload, title: 'Synthetic replacement Guide' });
      await actor(db, publisher);
      await db.exec('begin');
      try {
        await publish(db, revised);
        await actor(db, member);
        assert.equal((await live(db, SHOPPING_GUIDE_KEY, 'zh-CN'))[0].version, 2);
      } finally {
        await db.exec('rollback');
      }
      await actor(db, member);
      assert.deepEqual(await live(db, SHOPPING_GUIDE_KEY, 'zh-CN'), first);
    });
    const glowzFixture = process.env.WANTISS_GLOWZ_PUBLISHED_FIXTURE;
    if (glowzFixture) await t.test('Glowz Explore and Bookings publish exact presentation fields in all five locales and roll back cleanly', async () => {
      const screenRows = checkout => JSON.parse(readFileSync(checkout, 'utf8'))
        .filter(row => row.key.startsWith('dictionary.account.glowz.'));
      const screens = screenRows(path.join(root, 'src/content/accountSurfaceCopy.json'));
      assert.deepEqual(screens, screenRows(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')));
      assert.deepEqual(screens.map(row => row.key), ['dictionary.account.glowz.explore', 'dictionary.account.glowz.bookings']);
      const expected = new Map([
        ['dictionary.account.glowz.explore', { copy_empty_providers: 'Synthetic search empty', copy_provider_count: 'Results · {count}' }],
        ['dictionary.account.glowz.bookings', { copy_heading: 'Synthetic appointment history', copy_upcoming: 'Synthetic future visits' }],
      ]);
      const published = [];
      for (const { key, fields } of screens) {
        for (const locale of ['en', 'ht', 'fr', 'es', 'zh-CN']) {
          const payload = Object.fromEntries(Object.entries(expected.get(key)).map(([id, value]) => [id, `${value} (${locale})`]));
          assert(Object.keys(payload).every(id => fields.some(field => field.id === id)));
          await actor(db, editor);
          const staged = await draft(db, key, locale, payload);
          await assert.rejects(publish(db, staged), { code: '42501' });
          await actor(db, member);
          assert.deepEqual(await live(db, key, locale), []);
          await actor(db, publisher);
          await publish(db, staged);
          await actor(db);
          const rows = await live(db, key, locale);
          assert.deepEqual(rows, [{ locale, version: 1, payload }]);
          published.push({ content_key: key, ...rows[0] });
        }
        assert.deepEqual(await live(db, key, 'zh-Hans'), []);
        const first = await live(db, key, 'fr');
        await actor(db, editor);
        const replacement = await draft(db, key, 'fr', { ...first[0].payload, copy_back: 'Retour de vérification' });
        await actor(db, publisher);
        await db.exec('begin');
        try {
          await publish(db, replacement);
          await actor(db, member);
          assert.equal((await live(db, key, 'fr'))[0].payload.copy_back, 'Retour de vérification');
        } finally {
          await db.exec('rollback');
        }
        await actor(db, member);
        assert.deepEqual(await live(db, key, 'fr'), first);
      }
      writeFileSync(glowzFixture, JSON.stringify(published, null, 2) + '\n');
    });
    await t.test('Creator title publication requires its approved locale, nickname placeholder and Creole wording', async () => {
      await actor(db, editor);
      const wrongCreole = await draft(db, creator, 'ht', { friend_works_title: 'Travay {nickname}' });
      const wrongTemplate = await draft(db, creator, 'zh-CN', { friend_works_title: '作品' });
      firstCreator = await draft(db, creator, 'zh-CN', { friend_works_title: '{nickname}的示例作品' });
      const correctCreole = await draft(db, creator, 'ht', { friend_works_title: 'Kreyasyon {nickname}' });
      await actor(db, publisher);
      await assert.rejects(publish(db, wrongCreole), { code: '23514' });
      await assert.rejects(publish(db, wrongTemplate), { code: '23514' });
      await publish(db, firstCreator);
      await publish(db, correctCreole);
      await actor(db);
      assert.equal((await live(db, creator, 'zh-CN'))[0].payload.friend_works_title, '{nickname}的示例作品');
      assert.equal((await live(db, creator, 'ht'))[0].payload.friend_works_title, 'Kreyasyon {nickname}');
    });
    await t.test('draft, published, and archived versions read back on their exact locale', async () => {
      await actor(db, editor);
      secondCreator = await draft(db, creator, 'zh-CN', { friend_works_title: '{nickname}的其他示例作品' });
      await assert.rejects(archive(db, firstCreator), { code: '42501' });
      await actor(db, member);
      assert.equal((await live(db, creator, 'zh-CN'))[0].version, 2);
      await actor(db, publisher);
      await publish(db, secondCreator);
      await actor(db, member);
      assert.equal((await live(db, creator, 'zh-CN'))[0].version, 3);
      await actor(db, publisher);
      await archive(db, secondCreator);
      await actor(db);
      assert.deepEqual(await live(db, creator, 'zh-CN'), []);
      assert.equal((await live(db, creator, 'ht'))[0].locale, 'ht');
    });
    await t.test('revoked editorial permission prevents the next draft save', async () => {
      await db.exec('reset role');
      await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1', [editor]);
      await actor(db, editor);
      await assert.rejects(draft(db, key, 'zh-CN', { title: 'Revoked' }), { code: '42501' });
    });
  } finally {
    await db.close();
  }
});
