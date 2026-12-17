const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres, id } = require(process.env.WANTISS_NATIVE_TEST_HELPER || '../../delivery3/tests/native-postgres.cjs');

const repo = process.env.WANTISS_CONSUMER_ROOT;
const source = name => fs.readFileSync(path.join(repo, 'supabase/migrations', name), 'utf8');
const buyer = id(1), other = id(2), manager = id(3), wallet = id(4);
const currency = (db, code) => db.query('select public.set_my_currency_preference($1)', [code]);

test('current Wallet pricing, personal preferences, cash flow and receiving scopes on synthetic roles', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(`
      create schema auth; create schema private; create schema extensions;
      create extension pgcrypto schema extensions;
      create role anon; create role authenticated;
      create function auth.uid() returns uuid stable language sql as $$
         select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create table private.fixture_wallet_pricing_managers(id uuid primary key);
      create function public.wantiss_has_permission(p_key text,p_access text)
      returns boolean language sql stable as $$
        select p_key='wallet.policy.manage' and p_access='manage' and exists(
          select 1 from private.fixture_wallet_pricing_managers where id=auth.uid())
      $$;
      create table public.wantiss_admin_audit_log(
        actor_user_id uuid, action text, resource_type text, resource_id text, reason text, before_state jsonb, after_state jsonb);
      create table public.profiles(id uuid primary key,preferred_currency text constraint profiles_preferred_currency_check
        check(preferred_currency in ('USD','HTG','DOP')));
      create table public.user_settings(user_id uuid primary key,currency text constraint user_settings_currency_check
        check(currency in ('USD','HTG','DOP')),region text,updated_at timestamptz default now());
      create table public.wallet_transactions(user_id uuid,amount numeric,wallet_amount numeric,wallet_currency text,
        direction text,status text,created_at timestamptz);
      create table public.wallets(id uuid primary key,user_id uuid);
      create table public.qr_identity_records(id uuid primary key default gen_random_uuid(),qr_type text,owner_user_id uuid,
        wallet_id uuid,token_hash text,status text default 'active',created_at timestamptz default now(),updated_at timestamptz);
      create unique index fixture_unique_active_wallet_qr on public.qr_identity_records(wallet_id) where status='active';
      create table public.wallet_notifications(user_id uuid, notification_type text, metadata jsonb, read boolean, created_at timestamptz);
      grant select,update on public.profiles to authenticated;
      grant select,insert,update on public.user_settings to authenticated;
      grant select on public.wallet_transactions to authenticated;
      alter table public.profiles enable row level security;
      alter table public.user_settings enable row level security;
      alter table public.wallet_transactions enable row level security;
      create policy fixture_profile_owner on public.profiles to authenticated using(id=auth.uid()) with check(id=auth.uid());
      create policy fixture_settings_owner on public.user_settings to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
      create policy fixture_wallet_owner on public.wallet_transactions for select to authenticated using(user_id=auth.uid());
    `);
    for (const file of [
      '20261217033353_wallet_pricing_policy.sql',
      '20261217034709_wallet_cash_flow_insights.sql',
      '20261216091412_lock_wallet_nationality_for_120_days.sql',
      '20261216081355_add_php_and_cad_currency_preferences.sql',
    ]) await db.query(source(file));

    const receive = source('20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql');
    const helper = receive.indexOf('create function private.is_wallet_financial_notification');
    const notificationList = receive.indexOf('CREATE OR REPLACE FUNCTION public.get_my_wallet_notifications()');
    const badge = receive.indexOf('create function public.get_my_wallet_notification_badge()');
    assert.ok(helper > 0 && notificationList > helper && badge > notificationList);
    await db.query(receive.slice(0, notificationList) + receive.slice(badge));

    await db.query("insert into auth.users values($1),($2),($3)", [buyer,other,manager]);
    await db.query("insert into public.profiles values ($1,'USD'),($2,'HTG')", [buyer,other]);
    await db.query("insert into public.user_settings(user_id,currency,region) values ($1,'USD','fixture region'),($2,'HTG','other region')", [buyer,other]);
    await db.query("insert into private.fixture_wallet_pricing_managers values ($1)", [manager]);
    await db.query("insert into public.wallets values ($1,$2)", [wallet,buyer]);

    async function actor(user, role = 'authenticated') {
      const conn = await open();
      await conn.query('set role ' + role);
      await conn.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
      return conn;
    }
    const owner = await actor(buyer), ownerAgain = await actor(buyer), foreign = await actor(other);
    const staff = await actor(manager), staffAgain = await actor(manager), guest = await actor('', 'anon');
    const value = async (client, sql, args) => (await client.query(sql + ' as result', args)).rows[0].result;
    const pricing = client => value(client, 'select public.get_wallet_pricing_policy()');
    const updatePricing = (client, version, fee, enhanced=500000) => value(client,
      'select public.update_wallet_pricing_policy($1,50000,$2,$3,5000,5000,1000,1000,0,0,0,0,$4)',
      [version,enhanced,fee,'Synthetic authorized revision']);
    assert.equal((await pricing(owner)).version,1);
    await assert.rejects(pricing(guest), { code:'42501' });
    await assert.rejects(updatePricing(owner,1,250), { code:'42501' });
    const results = await Promise.allSettled([updatePricing(staff,1,250), updatePricing(staffAgain,1,275)]);
    const success = results.filter(x => x.status === 'fulfilled');
    const failure = results.filter(x => x.status === 'rejected');
    assert.equal(success.length,1);
    assert.equal(failure.length,1);
    assert.equal(failure[0].reason.code,'40001');
    assert.equal((await pricing(owner)).version,2);
    await assert.rejects(updatePricing(staff,2,250,49999), { code:'23514' });
    assert.equal((await db.query("select count(*)::int as n from public.wantiss_admin_audit_log")).rows[0].n,1);

    await db.query(`insert into public.wallet_transactions values
      ($1,100,9.93,'USD','credit','completed',now()-interval '1 hour'),
      ($1,-1.42,null,'USD','debit','completed',now()-interval '2 hours'),
      ($1,100,null,'HTG','credit','completed',now()-interval '3 hours'),
      ($1,55,null,'USD','credit','pending',now()-interval '3 hours'),
      ($2,500,null,'USD','credit','completed',now()-interval '1 hour')`,
      [buyer,other]);
    for (const [period,buckets] of [[7,7],[30,6],[90,9]]) {
      const flow = await value(owner,'select public.get_my_wallet_cash_flow($1)',[period]);
      assert.equal(flow.buckets.length,buckets);
      assert.equal(flow.incoming,9.93);
      assert.equal(flow.outgoing,1.42);
      assert.equal(flow.transactions,2);
    }
    await assert.rejects(value(owner,'select public.get_my_wallet_cash_flow($1)',[14]), {code:'22023'});
    assert.equal((await value(foreign,'select public.get_my_wallet_cash_flow($1)',[7])).incoming,500);
    await assert.rejects(value(guest,'select public.get_my_wallet_cash_flow($1)',[7]), {code:'42501'});

    const nationality = (client,code) => value(client,'select public.set_my_wallet_nationality($1,null)',[code]);
    const initial = await nationality(owner,'HT');
    assert.equal(initial.saved,true);
    assert.equal((await nationality(owner,'HT')).change_available_at,initial.change_available_at);
    assert.equal((await nationality(owner,'CA')).saved,false);
    assert.equal((await value(foreign,'select public.get_my_wallet_nationality()')).primary_code,null);
    await db.query("update private.wallet_nationality set changed_at=clock_timestamp()-interval '119 days' where user_id=$1",[buyer]);
    assert.equal((await nationality(owner,'CA')).saved,false);
    await db.query("update private.wallet_nationality set changed_at=clock_timestamp()-interval '120 days' where user_id=$1",[buyer]);
    assert.equal((await nationality(owner,'CA')).saved,true);
    await assert.rejects(value(guest,'select public.get_my_wallet_nationality()'), {code:'42501'});

    await currency(owner,'PHP');
    await currency(owner,'CAD');
    await db.query("alter table public.user_settings add constraint fixture_currency_failure check (currency<>'DOP')");
    await assert.rejects(currency(owner,'DOP'), { code:'23514' });
    const preferences = (await db.query(`select p.preferred_currency,s.currency,s.region from public.profiles p
      join public.user_settings s on s.user_id=p.id where p.id=$1`,[buyer])).rows[0];
    assert.deepEqual(preferences,{ preferred_currency:'CAD',currency:'CAD',region:'fixture region' });
    assert.equal((await db.query('select preferred_currency from public.profiles where id=$1',[other])).rows[0].preferred_currency,'HTG');

    const qr = client => value(client,'select public.get_my_wallet_receive_qr($1)',[wallet]);
    const [first, repeat] = await Promise.all([qr(owner),qr(ownerAgain)]);
    assert.ok(first.token === repeat.token && /^[a-f0-9]{64}$/.test(first.token), 'receiving credential was not stable');
    assert.equal(first.id,repeat.id);
    const compatibility = await value(owner,'select public.issue_wallet_receive_qr($1)',[wallet]);
    assert.ok(compatibility.token === first.token, 'legacy caller rotated the receiving credential');
    await assert.rejects(qr(foreign), {code:'42501'});
    await assert.rejects(owner.query('select token from private.wallet_receiving_qr_tokens'), {code:'42501'});
    await db.query("update public.qr_identity_records set status='revoked' where wallet_id=$1",[wallet]);
    await assert.rejects(qr(owner), {code:'55000'});

    await db.query(`insert into public.wallet_notifications values
      ($1,'money_received','{"feature_name":"wallet"}',false,now()),
      ($1,'payment_success','{"feature_name":"goodies"}',false,now()),
      ($1,'payment_success','{"feature_name":"wallet","activity_type":"points"}',false,now()),
      ($1,'withdrawal','{"feature_name":"wallet"}',true,now()),
      ($2,'money_received','{"feature_name":"wallet"}',false,now())`,
      [buyer,other]);
    assert.deepEqual(await value(owner,'select public.get_my_wallet_notification_badge()'),{count:2,origin:null});
    assert.deepEqual(await value(foreign,'select public.get_my_wallet_notification_badge()'),{count:1,origin:'wallet'});
    await assert.rejects(value(guest,'select public.get_my_wallet_notification_badge()'),{code:'42501'});
    console.log('PASS: Wallet pricing conflict and audit, cash flow ownership, 120-day lock, atomic currency, stable receiving QR and wallet-only notification badge.');
  });
});
