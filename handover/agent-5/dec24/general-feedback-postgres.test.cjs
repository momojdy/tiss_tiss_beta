const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const {id, isolatedPostgres} = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const read = file => fs.readFileSync('supabase/migrations/' + file, 'utf8');
function between(sql, start, end, includeEnd = false) {
  const first = sql.indexOf(start), last = sql.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, start);
  return sql.slice(first, last + (includeEnd ? end.length : 0));
}

async function setup(db) {
  await db.query(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema wantiss_import_private;
    set search_path=public;
    create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table public.wantiss_admin_staff(user_id uuid primary key, status text, role text, invited_at timestamptz, invitation_expires_at timestamptz);
    create table public.wantiss_admin_permission_grants(staff_user_id uuid, permission_key text, access_level text, expires_at timestamptz, revoked_at timestamptz);
    create table public.wantiss_admin_account_restrictions(target_user_id uuid, status text, scope text, starts_at timestamptz, ends_at timestamptz);
    create table public.businesses(id uuid primary key, verification text);
    create table public.business_members(business_id uuid, user_id uuid, role text);
    create table public.business_features(business_id uuid, feature text, status text);
    create table public.wantiss_shopping_markets(market_id uuid primary key);
    create table wantiss_import_private.general_catalogue(id uuid primary key, business_id uuid, market_id uuid, status text);
    create table wantiss_import_private.general_catalogue_skus(id uuid primary key, product_id uuid, unique(product_id,id));
    create table wantiss_import_private.general_catalogue_media(product_id uuid,media_id uuid,primary key(product_id,media_id));
    create table wantiss_import_private.general_orders(id uuid primary key, customer_id uuid, business_id uuid, market_id uuid, state text, payment_state text, delivered_at timestamptz);
    create table wantiss_import_private.general_order_lines(order_id uuid, sku_id uuid, sku_name text, primary key(order_id,sku_id));
    create function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid) returns boolean
      language sql stable set search_path='' as $$
        select exists(select 1 from wantiss_import_private.general_catalogue
          where id=p_product and market_id=p_market and status='published')
      $$;
  `);
  await db.query(between(read('20261117155800_goodies_admin_invitation_accepted_server_side.sql'),
    'create or replace function public.wantiss_has_permission(', '$body$;', true));
  await db.query(between(read('20261217101239_wantiss_product_import_phase1_foundation.sql'),
    'create function wantiss_import_private.account_allowed(', '-- Merchant capability/status'));
  await db.query(between(read('20261217110401_wantiss_general_phase4_drafts.sql'),
    'create function wantiss_import_private.general_member(', 'create function wantiss_import_private.array_or_empty('));
  await db.query(between(read('20261217103003_wantiss_general_import_phase2_admin.sql'),
    'create function wantiss_import_private.require_admin(', '-- Existing notifications feed'));
  const feedback = read('20261218063854_wantiss_general_community_and_preferences.sql');
  await db.query(feedback.slice(0, feedback.indexOf('create function public.wantiss_general_preferences(')));
  await db.query(between(feedback, 'revoke all on function public.wantiss_general_community(', 'revoke all on function public.wantiss_general_preferences('));
}

async function rpc(conn, name, ...args) {
  const parameters = args.map((_, n) => '$' + (n + 1)).join(',');
  return (await conn.query('select public.wantiss_general_' + name + '(' + parameters + ') as result', args)).rows[0].result;
}

test('General feedback follows the same product and order across shopper, merchant, moderation and readback', async () => {
  await isolatedPostgres(async (db, open) => {
    await setup(db);
    const [buyer, other, owner, moderator, viewer, shop, market, product, sku, order, foreignShop, secondModerator] =
      [1, 2, 3, 4, 5, 10, 11, 21, 31, 41, 12, 6].map(id);
    await db.query('insert into auth.users select unnest($1::uuid[]), now()', [[buyer, other, owner, moderator, viewer, secondModerator]]);
    await db.query("insert into public.wantiss_admin_staff select unnest($1::uuid[]),'active','staff',null,null", [[owner, moderator, viewer, secondModerator]]);
    await db.query(`insert into public.wantiss_admin_permission_grants
      select unnest($1::uuid[]),'general.customer_feedback.manage','manage',null::timestamptz,null::timestamptz
      union all select $2,'general.customer_feedback.manage','view',null::timestamptz,null::timestamptz`, [[owner, moderator, secondModerator], viewer]);
    await db.query("insert into public.businesses values($1,'verified'),($2,'verified')", [shop, foreignShop]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [shop, owner, foreignShop, other]);
    await db.query("insert into public.business_features select unnest($1::uuid[]),'general','active'", [[shop, foreignShop]]);
    await db.query('insert into public.wantiss_shopping_markets values($1)', [market]);
    await db.query("insert into wantiss_import_private.general_catalogue values($1,$2,$3,'published')", [product, shop, market]);
    await db.query('insert into wantiss_import_private.general_catalogue_skus values($1,$2)', [sku, product]);
    await db.query("insert into wantiss_import_private.general_orders values($1,$2,$3,$4,'delivered','paid',now())", [order, buyer, shop, market]);
    await db.query("insert into wantiss_import_private.general_order_lines values($1,$2,'Synthetic SKU')", [order, sku]);

    async function as(user, role = 'authenticated') {
      const client = await open();
      await client.query('set role ' + role);
      await client.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? '']);
      return client;
    }
    const [customer, merchant, bystander, admin, view, second, anon] = await Promise.all([
      as(buyer), as(owner), as(other), as(moderator), as(viewer), as(secondModerator), as(null, 'anon'),
    ]);
    const community = actor => rpc(actor, 'community', market, product, 0);
    const queue = (actor, offset = 0) => rpc(actor, 'feedback_queue', offset);
    const decide = (actor, kind, ref, allow, reason = 'Synthetic moderation review') => rpc(actor, 'feedback_decide', kind, ref, allow, reason);
    const question = await rpc(customer, 'ask_question', market, product, id(50), 'Synthetic question about the same product');
    const answer = actor => rpc(actor, 'answer_question', question, id(51), 'Synthetic seller response');
    const review = await rpc(customer, 'submit_customer_review', order, sku, 4, 'Synthetic review for the delivered order', 5);
    const initial = await queue(admin);
    assert.deepEqual(new Set(initial.map(r => r.id)), new Set([question, review]));
    assert(initial.every(row => row.product_id === product && !('buyer_id' in row) && !('author_id' in row) && !('order_id' in row)));
    assert.equal((await community(customer)).questions[0].state, 'pending');
    assert.deepEqual((await community(bystander)).questions, []);
    assert.deepEqual((await community(bystander)).reviews, []);
    await assert.rejects(answer(merchant), {code: '42501'});
    await assert.rejects(queue(anon), {code: '42501'});
    await assert.rejects(queue(view), {code: '42501'});
    await assert.rejects(decide(view, 'question', question, true), {code: '42501'});
    await assert.rejects(decide(merchant, 'question', question, true), /IMPORT_SELF_MANAGEMENT_FORBIDDEN/);
    await assert.rejects(decide(admin, 'question', question, true, 'hi'), {code: '22023'});
    await assert.rejects(rpc(bystander, 'submit_customer_review', order, sku, 5, 'Foreign review', null), {code: '42501'});

    assert.equal(await decide(admin, 'question', question, true), true);
    assert.equal(await decide(second, 'question', question, false), false);
    const publishedQuestion = (await community(bystander)).questions[0];
    assert.equal(publishedQuestion.id, question);
    await assert.rejects(answer(bystander), {code: '42501'});
    const answerId = await answer(merchant);
    assert.equal(await answer(merchant), answerId);
    assert.equal((await community(merchant)).questions[0].answers[0].author_kind, 'seller');
    assert.deepEqual((await community(customer)).questions[0].answers, []);
    assert((await queue(admin)).some(row => row.kind === 'answer' && row.id === answerId));
    assert.equal(await decide(admin, 'answer', answerId, false), true);
    assert.deepEqual((await community(customer)).questions[0].answers, []);
    assert.equal((await community(merchant)).questions[0].answers[0].state, 'rejected');
    const publishedAnswerId = await rpc(merchant, 'answer_question', question, id(52), 'Synthetic seller follow-up');
    const pendingAnswer = (await community(merchant)).questions[0].answers.find(row => row.id === publishedAnswerId);
    assert.equal(pendingAnswer.author_kind, 'seller');
    assert.equal(pendingAnswer.state, 'pending');
    assert.deepEqual((await community(customer)).questions[0].answers, []);
    assert.equal(await decide(second, 'answer', publishedAnswerId, true), true);
    const approvedAnswer = (await community(customer)).questions[0].answers[0];
    assert.equal(approvedAnswer.id, publishedAnswerId);
    assert.equal(approvedAnswer.author_kind, 'seller');
    const decisions = await Promise.all([decide(admin, 'review', review, true), decide(second, 'review', review, true)]);
    assert.deepEqual(decisions.sort(), [false, true]);
    assert.equal((await community(bystander)).reviews[0].id, review);
    assert.equal((await community(bystander)).review_count, 1);
    const audit = (await db.query(`select state,moderated_by,moderation_reason,moderated_at
      from wantiss_import_private.general_product_questions where id=$1`, [question])).rows[0];
    assert.equal(audit.state, 'approved');
    assert.equal(audit.moderated_by, moderator);
    assert.equal(audit.moderation_reason, 'Synthetic moderation review');
    assert(audit.moderated_at instanceof Date);
    assert.deepEqual(await queue(admin), []);
    console.log('PASS same question, seller answer, verified review and owning order through private intake, moderation and public readback');
    console.log('PASS anonymous, foreign merchant, view only and self-review gates, reason validation, exact audit and duplicate false receipt');

    await db.query(`insert into wantiss_import_private.general_product_questions(product_id,market_id,buyer_id,operation_key,body,created_at)
      select $1,$2,$3,gen_random_uuid(),'Synthetic paging row '||i,'2026-12-23'::timestamptz+i*interval '1 second'
      from generate_series(1,51)i`, [product, market, buyer]);
    const firstPage = await queue(admin), secondPage = await queue(admin, 50);
    assert.equal(firstPage.length, 50);
    assert.equal(secondPage.length, 1);
    assert.equal(new Set(firstPage.concat(secondPage).map(row => row.id)).size, 51);
    await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1', [moderator]);
    await assert.rejects(queue(admin), {code: '42501'});
    await assert.rejects(decide(admin, 'question', secondPage[0].id, true), {code: '42501'});
    assert.equal((await queue(second, 50))[0].id, secondPage[0].id);
    console.log('PASS stable two-page queue, same-record alternate staff read and revoked staff read/write denial');

    if (process.env.WANTISS_FEEDBACK_RECORDS) {
      fs.writeFileSync(process.env.WANTISS_FEEDBACK_RECORDS, JSON.stringify({initial, firstPage, secondPage, merchantFixture: {shop, owner, market, product, publishedQuestion, pendingAnswer, approvedAnswer}}, null, 2) + '\n');
    }
  });
});
