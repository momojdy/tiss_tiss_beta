const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const rpc = 'wantiss_admin_money_request_reviews';
const requestPath = '/rest/v1/rpc/' + rpc;
const payment = '00000000-0000-4000-8000-000000000011';
const request = '00000000-0000-4000-8000-000000000111';

module.exports = async ({ actors, anonymous, pg, scenario, signIn, proof }) => {
  const { superAdmin, financeStaff, restrictedStaff } = actors;
  for (const actor of [superAdmin, financeStaff, restrictedStaff]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const fixture = read('handover/agent-1/next/money-request/fixture.sql');
  const start = fixture.indexOf('create table public.money_requests');
  const end = fixture.indexOf('create table public.wallet_transactions');
  assert.ok(start > 0 && end > start);
  pg(fixture.slice(start, end).replaceAll('create table public.', 'create table if not exists public.'));
  const quote = read('supabase/migrations/20261217134401_wp05_money_request_quote_lock.sql');
  const from = quote.indexOf('create table private.money_request_quotes');
  const to = quote.indexOf('create function private.money_request_payer');
  assert.ok(from > 0 && to > from);
  pg(quote.slice(from, to));
  pg(read('supabase/migrations/20261217134402_wp05_money_request_finance_review.sql'));
  pg(`insert into public.money_requests(id,requester_id,payer_id,amount,currency)
         values ('${request}','${restrictedStaff.id}','${financeStaff.id}',10,'USD');
      insert into public.wallet_payments(id,user_id,money_request_id,amount,currency,payment_method,status)
         values ('${payment}','${financeStaff.id}','${request}',10,'USD','card','processing');
      insert into private.money_request_card_captures(payment_id,intent,amount_minor,currency,disposition,refunded_minor)
         values ('${payment}','synthetic-intent-local-only',1000,'USD','refund_required',200);
      notify pgrst,'reload schema';`);

  const query = actor => actor.rpc(rpc, { p_after:null,p_limit:50 });
  await scenario('Only authorized Admin Finance readers receive the exact scoped payment reference', async () => {
    let allowed;
    for (let attempt = 0; attempt < 40; attempt++) {
      allowed = await query(superAdmin.sdk);
      if (!allowed.error) break;
      await new Promise(resolve => setTimeout(resolve,100));
    }
    assert.equal(allowed.error,null);
    assert.deepEqual(allowed.data, [{ payment_id:payment, request_id:request, review_state:'uncredited_refund', currency:'USD', captured_minor:1000, refund_remaining_minor:800, refunded_after_credit_minor:0 }]);
    assert.equal((await query(financeStaff.sdk)).status,403);
    assert.ok(!(await query(anonymous)).data);
  });

  const openRefunds = async page => {
    await page.getByRole('tab',{name:'Finance',exact:true}).tap();
    const menu = page.getByRole('button', { name: 'Financial area', exact: true });
    await menu.tap();
    await menu.locator('..').getByRole('button', { name: 'Refunds', exact: true }).tap();
    await page.getByText('Refund requests and outcomes',{exact:true}).waitFor();
  };
  await scenario('Admin Finance mounts the authorized read-only exception and hides it from standard Finance staff', async () => {
    await signIn(superAdmin, 'money-request-review', async (page, requests, capture) => {
      await openRefunds(page);
      await page.getByText('Money request exceptions',{exact:true}).waitFor();
      await page.getByText(payment,{exact:true}).waitFor();
      await page.getByText(request,{exact:true}).waitFor();
      assert.ok(await page.getByText('USD 8.00',{exact:true}).isVisible());
      assert.equal(await page.getByText('synthetic-intent-local-only',{exact:true}).count(),0);
      assert.ok(requests.some(row => row.path===requestPath && row.status===200));
      assert.ok(!requests.some(row => /record_money_request_capture|request_refund|review_financial_action/.test(row.path)));
      await capture('admin-money-request-review');
    });
    await signIn(financeStaff, 'money-request-review-denied', async (page, requests) => {
      await openRefunds(page);
      assert.equal(await page.getByText('Money request exceptions',{exact:true}).count(),0);
      assert.ok(!requests.some(row => row.path===requestPath));
    });
    proof.cases.push({ name:'admin-money-request-review', exactReferences:true, approvedReadScope:true, limitedStaffHidden:true, providerIdExcluded:true, mutations:0 });
  });
};
