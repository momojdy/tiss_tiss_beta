const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { test } = require('node:test');
const { isolatedPostgres, id } = require(process.env.WANTISS_NATIVE_TEST_HELPER || '../../delivery3/tests/native-postgres.cjs');
const operation = path.join(process.env.WANTISS_CONSUMER_ROOT,'supabase/operations/wallet_account_controls_candidate.sql');

test('Wallet holds serialize with real synthetic spend and preserve credits and audited blocks', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema private;
      grant usage on schema private to authenticated;
      create function auth.uid() returns uuid stable language sql as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create table public.wallets(id uuid primary key,user_id uuid not null,balance numeric(12,2) not null);
      create table public.wantiss_admin_staff(user_id uuid primary key,role text,status text);
      create table public.wantiss_admin_account_restrictions(
        id uuid primary key default gen_random_uuid(),target_user_id uuid,kind text,scope text,status text,
        starts_at timestamptz,ends_at timestamptz);
      create table private.fixture_restriction_audit (restriction_id uuid, action text);
      create function public.wantiss_has_permission(p_key text,p_access text)
      returns boolean language sql stable as $$
        select p_key='accounts.restrict' and p_access='manage' and exists (
          select 1 from public.wantiss_admin_staff s where s.user_id=auth.uid() and s.status='active')
      $$;
      -- The shared staff authority is represented by a small audited local fixture.
      create function public.wantiss_admin_apply_account_restriction(
        p_user uuid,p_kind text,p_scope text,p_reason text,p_notes text,p_starts timestamptz,p_ends timestamptz,p_notify boolean
      ) returns uuid language plpgsql as $$
      declare saved uuid;
      begin
        if not public.wantiss_has_permission('accounts.restrict','manage') then
          raise exception 'Not authorized' using errcode='42501';
        end if;
        insert into public.wantiss_admin_account_restrictions(target_user_id,kind,scope,status,starts_at,ends_at)
          values(p_user,p_kind,p_scope,'active',p_starts,p_ends) returning id into saved;
        insert into private.fixture_restriction_audit values(saved,'apply');
        return saved;
      end;
      $$;
      create function public.wantiss_admin_lift_account_restriction(p_id uuid,p_reason text)
      returns void language plpgsql as $$
      begin
        if not public.wantiss_has_permission('accounts.restrict','manage') then
          raise exception 'Not authorized' using errcode='42501';
        end if;
        update public.wantiss_admin_account_restrictions set status='inactive' where id=p_id;
        insert into private.fixture_restriction_audit values(p_id,'lift');
      end;
      $$;
    `);
    await db.query(fs.readFileSync(operation,'utf8'));
    const [first, second, firstWallet, secondWallet, reviewer, superAdmin, foreign] = [1,2,3,4,5,6,7].map(id);
    await db.query('insert into public.wallets values ($1,$2,100),($3,$4,100)',[firstWallet,first,secondWallet,second]);
    await db.query("insert into public.wantiss_admin_staff values ($1,'staff','active'),($2,'super_admin','active')",[reviewer,superAdmin]);

    async function actor(account, role='authenticated') {
      const pg = await open();
      await pg.query('set role '+role);
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[account]);
      return pg;
    }
    const firstOwner=await actor(first), stranger=await actor(foreign), admin=await actor(reviewer);
    const superUser=await actor(superAdmin), writer=await actor('', 'postgres'), anon=await actor('','anon');
    const access=async client=>(await client.query('select public.get_my_wallet_access_status() as status')).rows[0].status;
    const restrict=async (client,user,kind='Suspension',notes='')=>(await client.query(
      "select public.wantiss_admin_apply_wallet_restriction($1,$2,'Synthetic review',$3,null) as id",[user,kind,notes])).rows[0].id;
    const funds=(client,wallet,delta)=>client.query('update public.wallets set balance=balance+$2 where id=$1',[wallet,delta]);
    const balance=async wallet=>Number((await db.query('select balance from public.wallets where id=$1',[wallet])).rows[0].balance);
    const pid=async client=>(await client.query('select pg_backend_pid() as pid')).rows[0].pid;

    async function assertWaits(blocker, waiting) {
      const block=await pid(blocker);
      // Query the waiter's identity using an independent connection before it is blocked.
      for(let attempt=0;attempt<100;attempt++){
        const result=await db.query('select $1=any(pg_blocking_pids($2)) as waiting',[block,waiting]);
        if(result.rows[0].waiting) return;
        await delay(25);
      }
      assert.fail('The concurrent operation did not wait on the scope lock');
    }

    const writerPid=await pid(writer), adminPid=await pid(admin);
    assert.equal(await access(firstOwner),'active');
    await assert.rejects(access(anon),{code:'42501'});
    await assert.rejects(restrict(stranger,first),{code:'42501'});
    await assert.rejects(restrict(admin,reviewer),{code:'42501'});
    await assert.rejects(restrict(admin,first,'Ban','synthetic evidence'),{code:'42501'});
    await admin.query('begin');
    const hold=await restrict(admin,first);
    const blockedSpend=funds(writer,firstWallet,-10).then(result=>({result}),error=>({error}));
    try { await assertWaits(admin,writerPid); }
    finally { await admin.query('commit'); }
    assert.equal((await blockedSpend).error?.code,'42501');
    assert.equal(await balance(firstWallet),100);
    assert.equal(await access(firstOwner),'under_review');
    assert.equal(await access(stranger),'active');
    await funds(writer,firstWallet,5);
    assert.equal(await balance(firstWallet),105);
    await assert.rejects(restrict(admin,first),{code:'23505'});

    await writer.query('begin');
    await funds(writer,secondWallet,-10);
    const queuedHold=restrict(admin,second).then(result=>({result}),error=>({error}));
    try { await assertWaits(writer,adminPid); }
    finally { await writer.query('commit'); }
    assert.ok((await queuedHold).result);
    assert.equal(await balance(secondWallet),90);
    await assert.rejects(funds(writer,secondWallet,-1),{code:'42501'});

    await assert.rejects(restrict(superUser,first,'Ban'),{code:'22023'});
    await superUser.query('begin');
    try {
      await restrict(superUser,first,'Ban','Synthetic review evidence');
    } finally {
      await superUser.query('rollback');
    }
    assert.equal(await access(firstOwner),'under_review');
    assert.deepEqual((await db.query("select action from private.fixture_restriction_audit where restriction_id=$1",[hold])).rows,[{action:'apply'}]);

    const ban=await restrict(superUser,first,'Ban','Synthetic review evidence');
    assert.equal(await access(firstOwner),'blocked');
    assert.deepEqual((await db.query("select action from private.fixture_restriction_audit where restriction_id=$1",[ban])).rows,[{action:'apply'}]);
    assert.deepEqual((await db.query("select action from private.fixture_restriction_audit where restriction_id=$1 order by action",[hold])).rows,[{action:'apply'},{action:'lift'}]);
    await assert.rejects(funds(writer,firstWallet,-1),{code:'42501'});
    assert.equal(await balance(firstWallet),105);
    console.log('PASS: Wallet hold and debit serialize both ways; credits remain available and a block rolls back and writes audit history atomically.');
  });
});
