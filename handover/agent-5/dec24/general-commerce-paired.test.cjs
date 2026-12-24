const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {id, isolatedPostgres} = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const source = process.env.HOME_CONSUMER_ROOT || path.resolve(__dirname, '../../..');
const sql = prefix => {
  const dir = path.join(source, 'supabase/migrations');
  const files = fs.readdirSync(dir).filter(file => file.startsWith(prefix + '_'));
  assert.equal(files.length, 1, prefix);
  return fs.readFileSync(path.join(dir, files[0]), 'utf8');
};
async function scalar(db, statement, args = []) {
  return (await db.query('select ' + statement + ' as result', args)).rows[0].result;
}
const rpc = (db, name, ...args) => scalar(db,
  'public.wantiss_general_' + name + '(' + args.map((_, index) => '$' + (index + 1)).join(',') + ')', args);
const setup = async db => {
  await db.query(fs.readFileSync(path.join(__dirname, '../../agent-4/fixtures/general-import-boundary.sql'), 'utf8'));
  await db.query(`
    create schema private;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
    create table public.wantiss_shopping_markets(market_id uuid primary key,display_name text,country_code text,is_listed boolean,sort_order integer);
    alter table public.businesses add column address text, add column city text, add column country text;
    create table public.user_addresses(id uuid primary key,user_id uuid,country text,department text,city text,
      recipient_name text,phone_number text,street_address text);
    create table public.wallets(user_id uuid primary key,balance numeric not null,updated_at timestamptz not null default now());
    create table public.wallet_transactions(id uuid primary key default gen_random_uuid(),user_id uuid,amount numeric,
      wallet_amount numeric,wallet_currency text,status text,description text,feature_name text,activity_type text,
      direction text,reference_id text,metadata jsonb);
    create function private.lock_wallet_account_access(uuid) returns void language sql as $$select pg_catalog.pg_advisory_xact_lock(92152)$$;
    create function private.wallet_account_access(uuid) returns text language sql stable as $$select 'active'::text$$;
  `);
  for (const version of [
    '20261102120000','20261217101239','20261217101409','20261217103003','20261217103351','20261217104743',
    '20261217110401','20261217110442','20261217110825','20261217111018','20261217111200','20261217111353',
    '20261217122204','20261217152642','20261217152848','20261217161745','20261217171719','20261217172230','20261217174120',
    '20261217194112','20261217194504','20261217213830','20261217215236','20261218050941','20261218055242','20261218063854','20261218064551',
    '20261218072103','20261218072547','20261218085753','20261224152528',
  ]) {
    try {
      await db.query(sql(version));
    } catch (error) {
      throw new Error(version + ': ' + error.message, {cause:error});
    }
  }
};

test('General follows one published SKU through merchant voucher, delivery, gated payment, order and feedback', async () => {
  await isolatedPostgres(async (db, open) => {
    await setup(db);
    const [owner,buyer,other,business,otherBusiness,market,address,foreignAddress,media,operation] = [1701,1702,1703,1710,1711,1712,1720,1721,1730,1740].map(id);
    const staff = '10100000-0000-4000-8000-000000000001';
    await db.query('insert into auth.users(id) select unnest($1::uuid[])', [[owner,buyer,other]]);
    await db.query('insert into public.profiles select unnest($1::uuid[])', [[owner,buyer,other]]);
    await db.query("insert into public.businesses(id,name,verification,address,city,country) values($1,'Fixture merchant','verified','Fixture street','Delmas','Haiti'),($2,'Other fixture merchant','verified','Other street','Delmas','Haiti')", [business,otherBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [business,owner,otherBusiness,other]);
    await db.query("insert into public.business_features(business_id,feature,status) values($1,'general','active'),($2,'general','active')", [business,otherBusiness]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'Haiti','HT',true,1)", [market]);
    await db.query("insert into public.user_addresses(id,user_id,country,department,city,recipient_name,phone_number,street_address) values($1,$2,'Haiti','Ouest','Delmas','Fixture Buyer','0000000000','Fixture street'),($3,$4,'Haiti','Ouest','Delmas','Other Buyer','0000000000','Other street')", [address,buyer,foreignAddress,other]);
    await db.query('insert into public.wallets(user_id,balance) values($1,100),($2,0)', [buyer,owner]);
    async function actor(identity) {
      const session = await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)", [identity]);
      return session;
    }
    const [merchant,customer,admin,outsider] = await Promise.all([actor(owner),actor(buyer),actor(staff),actor(other)]);
    const draft = await rpc(merchant,'create_manual',business,id(1741));
    const saved = await rpc(merchant,'save_draft',business,draft.id,draft.revision,'Fixture jacket','Synthetic listing for exact SKU replay',
      'USD',2000,null,null,JSON.stringify([{id:id(1750),name:'Red',price_minor:2000,stock:5},{id:id(1751),name:'Blue',price_minor:2700,stock:3}]),'Clothes',market,300,true);
    await db.query(`insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,object_path,bytes,sha256,width,height,state)
      values($1,$2,$3,$4,'fixture/media.png',100,repeat('a',64),100,100,'ready')`, [media,draft.id,id(1742),owner]);
    const submitted = await rpc(merchant,'submit_product',business,draft.id,saved.revision);
    assert.equal(submitted.status,'submitted');
    const reviewId = await scalar(db,'(select id from wantiss_import_private.general_reviews where draft_id=$1)',[draft.id]);
    await assert.rejects(rpc(merchant,'admin_decide',reviewId,'approved','Synthetic review'), {code:'42501'});
    await rpc(admin,'admin_decide',reviewId,'approved','Synthetic review');
    const revision = await scalar(db,'(select revision from wantiss_import_private.general_drafts where id=$1)',[draft.id]);
    await assert.rejects(rpc(merchant,'publish',business,draft.id,revision), {code:'55000'});
    await db.query('update wantiss_import_private.settings set catalogue_enabled=true where singleton');
    const product = await rpc(merchant,'publish',business,draft.id,revision);
    const skus = (await db.query('select id,name,price_minor::int,inventory from wantiss_import_private.general_catalogue_skus where product_id=$1 order by name',[product])).rows;
    assert.deepEqual(skus.map(row=>[row.name,row.price_minor,row.inventory]),[['Blue',2700,3],['Red',2000,5]]);
    const [blue,red] = skus;
    const listing = (await rpc(customer,'browse',market,0,30)).find(row=>row.id===product);
    assert(listing && listing.business_id===business);
    assert.deepEqual(listing.skus.map(row=>row.id).sort(),[blue.id,red.id].sort());
    assert.equal(await scalar(db,'(select media_id from wantiss_import_private.general_catalogue_media where product_id=$1)',[product]),media);
    await assert.rejects(rpc(outsider,'update_inventory',product,blue.id,4), {code:'42501'});
    await rpc(merchant,'update_inventory',product,blue.id,4);
    assert.equal(await scalar(db,'(select inventory from wantiss_import_private.general_catalogue_skus where id=$1)',[blue.id]),4);
    assert.equal(await scalar(db,'(select inventory from wantiss_import_private.general_catalogue_skus where id=$1)',[red.id]),5);
    console.log('PASS merchant review and publication, exact product, distinct SKU prices and retained media identity');

    assert.equal(await rpc(merchant,'set_delivery_area',business,market,'USD','Ouest','Delmas',300,false),false);
    assert.equal(await rpc(merchant,'set_delivery_area',business,market,'USD','Ouest','Delmas',425,false),false);
    assert.deepEqual((await rpc(merchant,'fulfillment_settings',business)).areas.map(row=>[row.fee_minor,row.enabled]),[[425,false]]);
    assert.equal((await rpc(customer,'fulfillment_preview',market,product,address)).delivery_state,'unavailable');
    assert.equal(await rpc(merchant,'set_delivery_area',business,market,'USD','Ouest','Delmas',425,true),true);
    assert.equal((await rpc(customer,'fulfillment_preview',market,product,address)).fee_minor,425);
    assert.equal((await rpc(customer,'fulfillment_preview',market,product,foreignAddress)).delivery_state,'invalid_address');
    assert.equal(await rpc(merchant,'set_store_pickup',business,market,true),true);
    assert.equal((await rpc(customer,'fulfillment_preview',market,product,address)).pickup.city,'Delmas');
    await rpc(admin,'admin_market_policy',market,0,'products',7,60,true,'Synthetic market readiness');
    const openTime = new Date(Date.now()-60_000), closeTime = new Date(Date.now()+86400_000);
    const voucher = await rpc(merchant,'create_voucher_draft',business,market,'USD','EVENINGFIXTURE','fixed',300,1000,null,10,1,openTime,closeTime,null);
    const platform = await rpc(admin,'create_voucher_draft',null,market,'USD','PLATFORMFIXTURE','fixed',100,1000,null,10,1,openTime,closeTime,'Synthetic platform draft');
    await assert.rejects(rpc(merchant,'activate_voucher',platform,null), {code:'42501'});
    assert.equal(await rpc(merchant,'activate_voucher',voucher,null),true);
    assert.deepEqual(await rpc(customer,'available_vouchers',market,business,'USD'),[]);
    const cart = await rpc(customer,'cart_set',market,blue.id,2,true);
    assert(cart.some(row=>row.sku_id===blue.id&&row.quantity===2&&row.price_minor===2700));
    assert(!cart.some(row=>row.sku_id===red.id));
    const groups = JSON.stringify([{business_id:business,items:[{sku_id:blue.id,quantity:2}],fulfillment_method:'delivery',address_id:address}]);
    const choices = JSON.stringify({merchant:{[business]:'EVENINGFIXTURE'}});
    await assert.rejects(rpc(customer,'begin_voucher_checkout',market,groups,'wallet',operation,5525,'USD',choices), {code:'55000'});
    assert.equal(await scalar(db,'(select count(*)::int from wantiss_import_private.general_orders)'),0);
    await db.query('update wantiss_import_private.settings set checkout_enabled=true,general_voucher_checkout_enabled=true where singleton');
    assert.deepEqual((await rpc(customer,'available_vouchers',market,business,'USD')).map(row=>row.id),[voucher]);
    const quoted = await rpc(customer,'quote_vouchers',market,groups,choices);
    assert.equal(quoted.total_minor,5525);
    assert.equal(quoted.merchant_coupon_minor,300);
    assert.equal(quoted.platform_coupon_minor,0);
    await assert.rejects(rpc(customer,'begin_voucher_checkout',market,groups,'wallet',operation,5525,'USD',choices), {code:'55000'});
    console.log('PASS disabled fee preserved, address and pickup scope, exact cart and voucher quote, separate platform draft, payment gates closed');

    await db.query('update wantiss_import_private.settings set general_wallet_enabled=true where singleton');
    const result = await rpc(customer,'begin_voucher_checkout',market,groups,'wallet',operation,5525,'USD',choices);
    assert.equal(result.payment_state,'paid');
    assert.equal((await rpc(customer,'begin_voucher_checkout',market,groups,'wallet',operation,5525,'USD',choices)).id,result.id);
    assert.equal(await scalar(db,"(select count(*)::int from public.wallet_transactions where activity_type='general_order_payment' and reference_id=$1)",[result.id]),1);
    const order = (await rpc(merchant,'orders',business,0,30)).find(row=>row.parent_id===result.id);
    assert.equal(order.items[0].sku_id,blue.id);
    assert.equal(order.total_minor,5525);
    assert.equal((await rpc(customer,'orders',null,0,30)).find(row=>row.id===order.id).id,order.id);
    assert.equal((await rpc(admin,'admin_orders',0,30)).find(row=>row.id===order.id).id,order.id);
    assert.deepEqual(await rpc(outsider,'orders',otherBusiness,0,30),[]);
    await rpc(merchant,'order_action',order.id,'accept',null,null);
    await rpc(merchant,'order_action',order.id,'ship',null,'Synthetic delivery reference');
    await rpc(customer,'order_action',order.id,'confirm_receipt',null,null);
    const feedback = await rpc(customer,'submit_customer_review',order.id,blue.id,5,'Synthetic review of published SKU',null);
    assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===feedback&&row.product_id===product));
    assert.equal(await rpc(admin,'feedback_decide','review',feedback,true,'Synthetic approval'),true);
    assert((await rpc(outsider,'community',market,product,0)).reviews.some(row=>row.id===feedback));
    const question = await rpc(customer,'ask_question',market,product,id(1760),'Synthetic question for the published product');
    assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===question&&row.product_id===product));
    assert.equal(await rpc(admin,'feedback_decide','question',question,true,'Synthetic approval'),true);
    const answer = await rpc(merchant,'answer_question',question,id(1761),'Synthetic answer for the same product');
    assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===answer&&row.product_id===product));
    const questionForBuyer = async () => (await rpc(customer,'community',market,product,0)).questions.find(row=>row.id===question);
    assert.deepEqual((await questionForBuyer()).answers,[]);
    assert.equal(await rpc(admin,'feedback_decide','answer',answer,true,'Synthetic approval'),true);
    assert((await questionForBuyer()).answers.some(row=>row.id===answer&&row.author_kind==='seller'));
    assert.deepEqual((await rpc(outsider,'available_vouchers',market,business,'USD')).map(row=>row.id),[voucher]);
    assert.equal(await rpc(merchant,'archive_voucher_draft',voucher,null),true);
    assert.deepEqual(await rpc(outsider,'available_vouchers',market,business,'USD'),[]);
    assert.equal(await scalar(db,'(select balance=44.75 from public.wallets where user_id=$1)',[buyer]),true);
    assert.equal(await scalar(db,'(select inventory from wantiss_import_private.general_catalogue_skus where id=$1)',[blue.id]),2);
    assert.equal(await scalar(db,'(select inventory from wantiss_import_private.general_catalogue_skus where id=$1)',[red.id]),5);
    console.log('PASS one isolated Wallet debit, exact order, verified-purchase review, seller Q&A approval, active and archived voucher readback');
    const alternateMarket = id(1713);
    const access = 'synthetic-session-record';
    const audience = 'https://merchant.example.invalid/test';
    const marketOperation = id(1770);
    await db.query("insert into public.wantiss_shopping_markets values($1,'Canada','CA',true,2)", [alternateMarket]);
    await db.query(`insert into wantiss_import_private.merchant_manager_grants(user_id,business_id,expires_at,reason)
      values($1,$2,now()+interval '10 minutes','Synthetic General market verification')`, [owner,business]);
    await db.query(`insert into wantiss_import_private.merchant_manager_sessions
      (user_id,client_id,resource,access_hash,refresh_hash,access_expires_at,expires_at)
      values($1,'synthetic-client',$2,$3,'synthetic-refresh-record',now()+interval '5 minutes',now()+interval '10 minutes')`, [owner,audience,access]);
    const publishedRevision = Number(await scalar(db,'(select revision from wantiss_import_private.general_drafts where id=$1)',[draft.id]));
    const selection = {draft_id:draft.id,revision:publishedRevision,additional_market_ids:[alternateMarket]};
    const selectMarkets = (session,workspace,key,payload) => scalar(session,
      'public.wantiss_merchant_manager_tool($1,$2,$3,$4,$5,$6)',
      [access,audience,'update_product_draft',workspace,key,JSON.stringify(payload)]);
    await assert.rejects(selectMarkets(customer,business,marketOperation,selection), {code:'42501'});
    await assert.rejects(selectMarkets(db,otherBusiness,marketOperation,selection), {code:'42501'});
    await assert.rejects(selectMarkets(db,business,marketOperation,{...selection,title:'Forbidden mixed edit'}), {code:'22023'});
    const selected = await selectMarkets(db,business,marketOperation,selection);
    assert.deepEqual(selected,{draft_id:draft.id,status:'published',revision:publishedRevision+1});
    assert.deepEqual(await selectMarkets(db,business,marketOperation,selection),selected);
    await assert.rejects(selectMarkets(db,business,id(1771),selection), {code:'40001'});
    const marketRows = async marketId => (await rpc(customer,'browse',marketId,0,30)).filter(row=>row.id===product);
    assert.deepEqual(await marketRows(alternateMarket),[]);
    await rpc(merchant,'set_delivery_area',business,alternateMarket,'USD','Ontario','Toronto',425,true);
    const [newMarketProduct] = await marketRows(alternateMarket);
    assert.equal(newMarketProduct?.id,product);
    assert.deepEqual(newMarketProduct.skus.map(row=>row.id).sort(),[blue.id,red.id].sort());
    assert.equal(await scalar(db,'(select media_id from wantiss_import_private.general_catalogue_media where product_id=$1)',[product]),media);
    assert.equal(await scalar(db,'(select title from wantiss_import_private.general_catalogue where id=$1)',[product]),'Fixture jacket');
    assert.equal(await scalar(db,'wantiss_import_private.catalogue_visible($1,$2)',[product,alternateMarket]),false);
    assert.deepEqual(await selectMarkets(db,business,id(1772),{...selection,revision:selected.revision,additional_market_ids:[]}),
      {draft_id:draft.id,status:'published',revision:selected.revision+1});
    assert.deepEqual(await marketRows(alternateMarket),[]);
    assert.equal((await marketRows(market)).length,1);
    await db.query('update wantiss_import_private.merchant_manager_grants set revoked_at=now() where user_id=$1 and business_id=$2',[owner,business]);
    await assert.rejects(selectMarkets(db,business,marketOperation,selection), {code:'42501'});
    console.log('PASS connector market-only edit, exact replay, denied mixed and foreign edits, original identity and alternate market visibility');
    if (process.env.WANTISS_GENERAL_PAIRED_RESULT) fs.writeFileSync(process.env.WANTISS_GENERAL_PAIRED_RESULT,
      JSON.stringify({product,sku:blue.id,media,voucher,order:order.id,feedback,question,answer,alternateMarket,totalMinor:5525,chargedRail:'isolated-wallet',currency:'USD'},null,2)+'\n');
  });
});
