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
    '20261217110401','20261217110442',...(process.env.WANTISS_REFRESH_RESULTS ? ['20261217110535'] : []),'20261217110825','20261217111018','20261217111200','20261217111353',
    ...(process.env.WANTISS_GENERAL_LIFECYCLE_FIXTURE ? ['20261217111556'] : []),
    ...(process.env.WANTISS_REFRESH_RESULTS ? ['20261217113511'] : []),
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
    const mounted = process.env.WANTISS_COMMUNITY_WEB ? require('../dec25/community-mounted.cjs') : null;
    if (mounted) await mounted.pin(db);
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
    const lifecycleOutput = process.env.WANTISS_GENERAL_LIFECYCLE_FIXTURE;
    const readLifecycleDraft = async () => ({
      ...await rpc(merchant,'get_draft',business,draft.id),
      listing_markets:await rpc(merchant,'listing_markets',business,draft.id),
    });
    const editableDraft = lifecycleOutput ? await readLifecycleDraft() : null;
    const submitted = await rpc(merchant,'submit_product',business,draft.id,saved.revision);
    const submittedDraft = lifecycleOutput ? await readLifecycleDraft() : null;
    assert.equal(submitted.status,'submitted');
    const reviewId = await scalar(db,'(select id from wantiss_import_private.general_reviews where draft_id=$1)',[draft.id]);
    await assert.rejects(rpc(merchant,'admin_decide',reviewId,'approved','Synthetic review'), {code:'42501'});
    const queuedReview = (await rpc(admin,'admin_review_queue',0,25)).find(row=>row.id===reviewId);
    assert.deepEqual([queuedReview.draft_id,queuedReview.business_id,queuedReview.status],[draft.id,business,'submitted']);
    if(process.env.WANTISS_GENERAL_REVIEW_REHEARSAL === '1') {
      await db.query('alter table public.wantiss_admin_permission_grants add column revoked_at timestamptz, add column expires_at timestamptz');
      const photos = await rpc(db,'review_media',staff,reviewId);
      assert.deepEqual(photos.map(row=>row.id),[media]);
      await assert.rejects(rpc(db,'review_media',owner,reviewId),{code:'42501'});
      await admin.query('begin');
      try {
        assert.deepEqual(await rpc(admin,'admin_decide',reviewId,'rejected','Synthetic rejection audit'),{status:'rejected'});
        assert.deepEqual(await rpc(admin,'admin_review_queue',0,25),[]);
        await admin.query("select set_config('request.jwt.claim.sub',$1,true)",[owner]);
        const rejected = await rpc(admin,'get_draft',business,draft.id);
        assert.deepEqual([rejected.id,rejected.status,rejected.review_reason],[draft.id,'rejected','Synthetic rejection audit']);
      } finally {
        await admin.query('rollback');
      }
      assert.deepEqual(await rpc(admin,'admin_review_queue',0,25),[queuedReview]);
      console.log('PASS private photos by exact review and authorized staff, rolled-back rejection and merchant draft readback');
    }
    const reviewReceipt = await rpc(admin,'admin_decide',reviewId,'approved','Synthetic review');
    assert.deepEqual(reviewReceipt,{status:'approved'});
    assert.deepEqual(await rpc(admin,'admin_review_queue',0,25),[]);
    assert.deepEqual(await rpc(admin,'admin_decide',reviewId,'approved','Synthetic review'),reviewReceipt);
    const approvedDraft = await rpc(merchant,'get_draft',business,draft.id);
    assert.deepEqual([approvedDraft.id,approvedDraft.status,approvedDraft.review_reason],[draft.id,'approved','Synthetic review']);
    if(process.env.WANTISS_GENERAL_REVIEW_FIXTURE) fs.writeFileSync(process.env.WANTISS_GENERAL_REVIEW_FIXTURE,
      JSON.stringify({queuedReview,reviewReceipt,media,approval:{draft:draft.id,revision:approvedDraft.revision,status:approvedDraft.status}},null,2)+'\n');
    const revision = await scalar(db,'(select revision from wantiss_import_private.general_drafts where id=$1)',[draft.id]);
    await assert.rejects(rpc(merchant,'publish',business,draft.id,revision), {code:'55000'});
    await db.query('update wantiss_import_private.settings set catalogue_enabled=true where singleton');
    if (process.env.WANTISS_GENERAL_BATCH_RECEIPT_FIXTURE) {
      await db.query(sql('20261218154533'));
      const extra = id(1790);
      await db.query("insert into public.wantiss_shopping_markets values($1,'Dominican Republic','DO',true,2)",[extra]);
      const countries = [market,extra];
      const readBatchDraft = async () => ({
        ...await rpc(merchant,'get_draft',business,draft.id),
        listing_markets:await rpc(merchant,'listing_markets',business,draft.id),
      });
      const beforeBatch = await readBatchDraft();
      await assert.rejects(rpc(outsider,'publish_to_markets',business,draft.id,revision,countries),{code:'42501'});
      await assert.rejects(rpc(merchant,'publish_to_markets',business,draft.id,revision,[extra]),{code:'22023'});
      await merchant.query('begin');
      try {
        const published = await rpc(merchant,'publish_to_markets',business,draft.id,revision,countries);
        const afterBatch = await readBatchDraft();
        assert.deepEqual([afterBatch.id,afterBatch.status,afterBatch.product_id,afterBatch.market_id],
          [draft.id,'published',published,market]);
        assert.deepEqual(afterBatch.listing_markets.filter(row=>row.selected).map(row=>row.id).sort(),countries.slice().sort());
        assert([Number(revision)+1,Number(revision)+2].includes(afterBatch.revision));
        assert.equal(await rpc(merchant,'publish_to_markets',business,draft.id,revision,countries),published);
        fs.writeFileSync(process.env.WANTISS_GENERAL_BATCH_RECEIPT_FIXTURE,
          JSON.stringify({before:beforeBatch,after:afterBatch,business,market,extra,receipt:published},null,2)+'\n');
      } finally {
        await merchant.query('rollback');
      }
      assert.deepEqual(await readBatchDraft(),beforeBatch);
      console.log('PASS exact batch publication receipt and countries, same replay UUID, foreign and primary-market denial, rollback');
    }
    if (lifecycleOutput) {
      const actingAs = user => merchant.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
      const visible = async item => {
        await actingAs(buyer);
        const listings = await rpc(merchant,'browse',market,0,30);
        await actingAs(owner);
        return listings.find(row=>row.id===item);
      };
      async function submitAndApprove(current) {
        const receipt = await rpc(merchant,'submit_product',business,draft.id,current.revision);
        assert.deepEqual([receipt.id,receipt.revision,receipt.status],[draft.id,current.revision,'submitted']);
        const pending = await readLifecycleDraft();
        await actingAs(staff);
        const review = (await rpc(merchant,'admin_review_queue',0,25)).find(row=>row.draft_id===draft.id);
        await rpc(merchant,'admin_decide',review.id,'approved','Synthetic lifecycle review');
        await actingAs(owner);
        return [pending,await readLifecycleDraft()];
      }

      assert.deepEqual([submitted.id,submitted.revision,submitted.status],[draft.id,editableDraft.revision,'submitted']);
      await assert.rejects(rpc(outsider,'reopen_approved',business,draft.id,revision),{code:'42501'});
      const approved = await readLifecycleDraft();
      await merchant.query('begin');
      try {
        const returnedRevision = Number(await rpc(merchant,'reopen_approved',business,draft.id,revision));
        const returned = await readLifecycleDraft();
        assert.deepEqual([returned.id,returned.status,returned.revision],[draft.id,'draft',approved.revision+1]);
        assert.equal(returned.revision,returnedRevision);
        const [resubmitted,secondApproval] = await submitAndApprove(returned);
        const listingId = await rpc(merchant,'publish',business,draft.id,secondApproval.revision);
        const published = await readLifecycleDraft();
        assert.deepEqual([published.status,published.product_id,published.revision],
          ['published',listingId,secondApproval.revision+1]);
        assert.equal((await visible(listingId)).id,listingId);
        assert.equal(await rpc(merchant,'withdraw',business,listingId),true);
        assert.equal(await rpc(merchant,'withdraw',business,listingId),false);
        const withdrawn = await readLifecycleDraft();
        assert.deepEqual([withdrawn.status,withdrawn.product_id,withdrawn.revision],
          ['withdrawn',listingId,published.revision+1]);
        assert.equal(await visible(listingId),undefined);
        const reopenedRevision = Number(await rpc(merchant,'reopen_published',business,draft.id,withdrawn.revision));
        const reopened = await readLifecycleDraft();
        assert.deepEqual([reopened.status,reopened.product_id,reopened.revision],
          ['draft',listingId,withdrawn.revision+1]);
        assert.equal(reopened.revision,reopenedRevision);
        assert(reopened.sku_rows.every(row=>row.stock===null));
        await rpc(merchant,'save_draft',business,draft.id,reopened.revision,reopened.title,reopened.description,
          reopened.currency,reopened.price_minor,reopened.compare_at_minor,reopened.stock,
          JSON.stringify(editableDraft.sku_rows),reopened.category,market,reopened.weight_grams,reopened.rights_confirmed);
        const [,republishApproval] = await submitAndApprove(await readLifecycleDraft());
        assert.equal(await rpc(merchant,'publish',business,draft.id,republishApproval.revision),listingId);
        const republished = await readLifecycleDraft();
        assert.equal((await visible(listingId)).id,listingId);
        fs.writeFileSync(lifecycleOutput,JSON.stringify({
          editableDraft,submitted:submittedDraft,approved,returned,resubmitted,secondApproval,published,withdrawn,reopened,republished,
          business,market,media,listingId,
        },null,2)+'\n');
      } finally {
        await merchant.query('rollback');
      }
      assert.deepEqual(await readLifecycleDraft(),approved);
      console.log('PASS exact submit, approve, publish, withdrawal, reopen and same-listing republication on disposable PostgreSQL');
    }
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
    const buyerReplay=process.env.WANTISS_BUYER_MODE ? require('../dec25/buyer-checkout.cjs') : null;
    const buyerContext={db,customer,other,outsider,rpc,buyer,market,product,sku:blue.id,address,business,voucher,groups,choices};
    if(buyerReplay)assert(mounted,'Use the existing mounted community fixture');
    if(process.env.WANTISS_BUYER_MODE==='pickup'){
      await customer.query('begin');
      try{
        const {result}=await buyerReplay.checkout(buyerContext);
        assert.deepEqual([result.payment_state,result.total_minor,result.currency],['paid',5400,'USD']);
        await customer.query('reset role'); // Disposable runner inspects the uncommitted fixture after all app RPCs.
        assert.equal(await scalar(customer,"(select count(*)::int from public.wallet_transactions where reference_id=$1)",[result.id]),1);
      }finally{await customer.query('rollback');}
      assert.equal(await scalar(db,'(select count(*)::int from wantiss_import_private.general_orders)'),0);
      assert.equal(await scalar(db,'(select count(*)::int from public.wallet_transactions)'),0);
      assert.equal(await scalar(db,'(select balance=100 from public.wallets where user_id=$1)',[buyer]),true);
      console.log('PASS plain pickup transaction rolled back, no remaining orders or ledger rows');
      return;
    }
    const browserCheckout=buyerReplay ? await buyerReplay.checkout(buyerContext) : null;
    if(browserCheckout?.control)return;
    const actualKey=browserCheckout?.operation??operation;
    const result = browserCheckout?.result??await rpc(customer,'begin_voucher_checkout',market,groups,'wallet',actualKey,5525,'USD',choices);
    assert.equal(result.payment_state,'paid');
    assert.equal((await rpc(customer,'begin_voucher_checkout',market,groups,'wallet',actualKey,5525,'USD',choices)).id,result.id);
    assert.equal(await scalar(db,"(select count(*)::int from public.wallet_transactions where activity_type='general_order_payment' and reference_id=$1)",[result.id]),1);
    const order = (await rpc(merchant,'orders',business,0,30)).find(row=>row.parent_id===result.id);
    assert.equal(order.items[0].sku_id,blue.id);
    assert.equal(order.total_minor,5525);
    async function crossRoleOrder(state) {
      const merchantView = (await rpc(merchant,'orders',business,0,30)).find(row=>row.id===order.id);
      const buyerView = (await rpc(customer,'orders',null,0,30)).find(row=>row.id===order.id);
      const adminView = (await rpc(admin,'admin_orders',0,30)).find(row=>row.id===order.id);
      for (const row of [merchantView,buyerView,adminView]) {
        assert.deepEqual([row.id,row.parent_id,row.business_id,row.state,row.payment_state,row.total_minor,row.currency,row.items[0].sku_id],
          [order.id,result.id,business,state,'paid',5525,'USD',blue.id]);
      }
      assert.equal('merchant_net_minor' in buyerView,false);
      assert.equal(adminView.merchant_net_minor,merchantView.merchant_net_minor);
      return merchantView;
    }
    await crossRoleOrder('awaiting_acceptance');
    assert.deepEqual(await rpc(outsider,'orders',otherBusiness,0,30),[]);
    await assert.rejects(rpc(outsider,'orders',business,0,30),{code:'42501'});
    await assert.rejects(rpc(outsider,'order_action',order.id,'accept',null,null),{code:'42501'});
    await assert.rejects(rpc(customer,'order_action',order.id,'accept',null,null),{code:'55000'});
    const actions = mounted ? await mounted.dispatch({merchant,rpc,order,business,crossRoleOrder}) : null;
    const accepted = actions ? actions.accepted : await rpc(merchant,'order_action',order.id,'accept',null,null);
    if(!actions) assert.deepEqual(accepted,await crossRoleOrder('accepted'));
    await assert.rejects(rpc(merchant,'order_action',order.id,'accept',null,null),{code:'55000'});
    const shipped = actions ? actions.shipped : await rpc(merchant,'order_action',order.id,'ship',null,'Synthetic delivery reference');
    assert.equal(shipped.fulfillment_reference,'Synthetic delivery reference');
    assert.deepEqual(shipped,await crossRoleOrder('shipped'));
    if(process.env.WANTISS_GENERAL_ADMIN_ORDER_REHEARSAL === '1') {
      const auditReason = 'Synthetic order decision audit';
      const identity = id => admin.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
      const adminOrder = async () => (await rpc(admin,'admin_orders',0,30)).find(row=>row.id===order.id);
      const action = command => rpc(admin,'order_action',order.id,command,auditReason,null);
      await assert.rejects(rpc(merchant,'order_action',order.id,'admin_confirm_delivery',auditReason,null),{code:'42501'});
      await admin.query('begin');
      try {
        const verified = await action('admin_confirm_delivery');
        assert.deepEqual([verified.id,verified.business_id,verified.items[0].sku_id,verified.total_minor,verified.state],
          [order.id,business,blue.id,5525,'delivered']);
        assert.deepEqual(verified,await adminOrder());
        await identity(buyer);
        await action('request_return');
        await identity(staff);
        const rejected = await action('admin_reject_return');
        assert.deepEqual([rejected.id,rejected.state,rejected.payment_state,rejected.decision_reason],
          [order.id,'delivered','paid',auditReason]);
        await identity(buyer);
        await action('request_return');
        await identity(staff);
        const returned = await action('admin_accept_return');
        assert.deepEqual([returned.id,returned.total_minor,returned.state,returned.payment_state,returned.decision_reason],
          [order.id,5525,'returned','refunded',auditReason]);
        assert.deepEqual(returned,await adminOrder());
      } finally {
        await admin.query('rollback');
      }
      assert.deepEqual(shipped,await crossRoleOrder('shipped'));
      assert.equal(await scalar(db,"(select count(*)::int from public.wallet_transactions where activity_type='general_order_refund' and reference_id=$1)",[order.id]),0);
      console.log('PASS staff delivery, return denial and isolated Wallet refund receipts, foreign merchant denial and transaction rollback');
    }
    if(buyerReplay)await buyerReplay.receive(buyerContext,shipped);
    else await rpc(customer,'order_action',order.id,'confirm_receipt',null,null);
    const delivered = await crossRoleOrder('delivered');
    if(lifecycleOutput) {
      const current = await readLifecycleDraft();
      await assert.rejects(rpc(merchant,'reopen_published',business,draft.id,current.revision),
        {code:'55000',message:'GENERAL_ACTIVE_ORDERS'});
      assert.deepEqual(await readLifecycleDraft(),current);
      console.log('PASS active-order reopen denied with saved publication unchanged');
    }
    if(process.env.WANTISS_GENERAL_ORDER_FIXTURE)fs.writeFileSync(process.env.WANTISS_GENERAL_ORDER_FIXTURE,
      JSON.stringify({order,accepted,shipped,delivered,business,otherBusiness,owner,other,product,sku:blue.id,media,voucher},null,2)+'\n');
    console.log('PASS merchant order receipts and scoped Buyer, merchant and staff readback across four states');
    let feedback,question,answer;
    if (mounted) {
      ({feedback,question,answer}=await mounted.community({db,actor,rpc,merchant,customer,outsider,product,market,owner,business,
        order:delivered,sku:blue.id,address,media,voucher}));
    } else {
      feedback = await rpc(customer,'submit_customer_review',order.id,blue.id,5,'Synthetic review of published SKU',null);
      assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===feedback&&row.product_id===product));
      assert.equal(await rpc(admin,'feedback_decide','review',feedback,true,'Synthetic approval'),true);
      assert((await rpc(outsider,'community',market,product,0)).reviews.some(row=>row.id===feedback));
      question = await rpc(customer,'ask_question',market,product,id(1760),'Synthetic question for the published product');
      assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===question&&row.product_id===product));
      assert.equal(await rpc(admin,'feedback_decide','question',question,true,'Synthetic approval'),true);
      answer = await rpc(merchant,'answer_question',question,id(1761),'Synthetic answer for the same product');
      assert((await rpc(admin,'feedback_queue',0)).some(row=>row.id===answer&&row.product_id===product));
      const questionForBuyer = async () => (await rpc(customer,'community',market,product,0)).questions.find(row=>row.id===question);
      assert.deepEqual((await questionForBuyer()).answers,[]);
      assert.equal(await rpc(admin,'feedback_decide','answer',answer,true,'Synthetic approval'),true);
      assert((await questionForBuyer()).answers.some(row=>row.id===answer&&row.author_kind==='seller'));
    }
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
    if (process.env.WANTISS_GENERAL_MARKET_SAVE_FIXTURE) {
      for(const version of ['20261217172722','20261218073752','20261218134430','20261224184044']){
        await db.query(sql(version));
      }
      const before = await rpc(merchant,'get_draft',business,draft.id);
      const marketIds = value => value.listing_markets.filter(row=>row.selected).map(row=>row.id).sort();
      assert.deepEqual([before.id,before.product_id,before.status,marketIds(before)],[draft.id,product,'published',[market]]);
      await assert.rejects(rpc(outsider,'set_listing_markets',business,draft.id,before.revision,[alternateMarket]),{code:'42501'});
      await assert.rejects(rpc(merchant,'set_listing_markets',business,draft.id,before.revision,[market]),{code:'22023'});
      const receipt = Number(await rpc(merchant,'set_listing_markets',business,draft.id,before.revision,[alternateMarket]));
      assert.equal(receipt,before.revision+1);
      const after = await rpc(merchant,'get_draft',business,draft.id);
      assert.deepEqual([after.id,after.product_id,after.market_id,after.revision,marketIds(after)],
        [draft.id,product,market,receipt,[market,alternateMarket].sort()]);
      assert.equal(Number(await rpc(merchant,'set_listing_markets',business,draft.id,after.revision,[alternateMarket])),receipt);
      await assert.rejects(rpc(merchant,'set_listing_markets',business,draft.id,before.revision,[]),{code:'40001'});
      const [sameProduct] = await marketRows(alternateMarket);
      assert.equal(sameProduct.id,product);
      assert.deepEqual(sameProduct.skus.map(sku=>[sku.id,sku.price_minor,sku.stock]).sort(),
        (await marketRows(market))[0].skus.map(sku=>[sku.id,sku.price_minor,sku.stock]).sort());
      assert.equal(await scalar(db,'(select media_id from wantiss_import_private.general_catalogue_media where product_id=$1)',[product]),media);
      const removal = Number(await rpc(merchant,'set_listing_markets',business,draft.id,receipt,[]));
      const removed = await rpc(merchant,'get_draft',business,draft.id);
      assert.deepEqual([removed.id,removed.product_id,removed.revision,marketIds(removed)],[draft.id,product,removal,[market]]);
      assert.equal(removal,receipt+1);
      assert.deepEqual(await marketRows(alternateMarket),[]);
      assert.deepEqual((await marketRows(market)).map(row=>row.id),[product]);
      fs.writeFileSync(process.env.WANTISS_GENERAL_MARKET_SAVE_FIXTURE,
        JSON.stringify({before,after,removed,business,otherBusiness,market,alternateMarket,sku:blue.id,media},null,2)+'\n');
      console.log('PASS exact published draft and add/remove market readback, idempotent receipt, stale and foreign denial, same Buyer SKU, stock and media');
    }
    if (process.env.WANTISS_GENERAL_PAIRED_RESULT) fs.writeFileSync(process.env.WANTISS_GENERAL_PAIRED_RESULT,
      JSON.stringify({product,sku:blue.id,media,voucher,order:order.id,feedback,question,answer,alternateMarket,totalMinor:5525,chargedRail:'isolated-wallet',currency:'USD'},null,2)+'\n');
  });
});

test('refreshed General publication, media and browse-only Group Buy use the same SKU', {
  skip: process.env.WANTISS_GENERAL_DEC25 !== '1',
}, async () => {
  await isolatedPostgres(async (db,open) => {
    await setup(db);
    const [owner,buyer,foreign,business,otherBusiness,market,revokedMarket] =
      [1801,1802,1803,1810,1811,1812,1813].map(id);
    const reviewer = '10100000-0000-4000-8000-000000000001';
    await db.query(`
      create function auth.jwt() returns jsonb language sql stable
        as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}')$$;
      alter table public.wantiss_admin_permission_grants add column revoked_at timestamptz, add column expires_at timestamptz;
    `);
    await db.query('insert into auth.users(id) select unnest($1::uuid[])',[[owner,buyer,foreign]]);
    await db.query('insert into public.profiles select unnest($1::uuid[])',[[owner,buyer,foreign]]);
    await db.query(`insert into public.businesses(id,name,verification) values
      ($1,'Fixture tool merchant','verified'),($2,'Fixture unrelated merchant','verified')`,[business,otherBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')",[business,owner,otherBusiness,foreign]);
    await db.query("insert into public.business_features(business_id,feature,status) values($1,'general','active'),($2,'general','active')",[business,otherBusiness]);
    await db.query(`insert into public.wantiss_shopping_markets values
      ($1,'Haiti','HT',true,1),($2,'Canada','CA',true,2)`,[market,revokedMarket]);
    await db.query(`insert into wantiss_import_private.general_catalogue_pilot_grants
      (business_id,market_id,user_id,capability,expires_at,revoked_at,reason)
      values($1,$2,$3,'publish',now()+interval '1 hour',null,'Fixture active publisher'),
      ($1,$4,$3,'publish',now()+interval '1 hour',now(),'Fixture revoked publisher'),
      ($1,$2,$5,'browse',now()+interval '1 hour',null,'Fixture Buyer grant')`,[business,market,owner,revokedMarket,buyer]);
    for(const version of [
      '20261217110535','20261217172722','20261218041236','20261218072556','20261218073752','20261218095141',
      '20261218134430','20261218141132','20261224145933','20261224154215','20261224184044',
    ]){
      try{ await db.query(sql(version)); }
      catch(error){ throw new Error(version+': '+error.message,{cause:error}); }
    }
    if(process.env.WANTISS_GENERAL_DEC25_TAOBAO==='1'){
      await db.query(sql('20261225003928'));
      console.log('PASS tracked source-verified Taobao size and color checks');
    }
    await db.query(fs.readFileSync(path.join(source,'supabase/tests/general_supplier_media_aliases.sql'),'utf8'));
    if(process.env.WANTISS_GENERAL_AGENT1_GUARDS==='1'){
      const agent1=path.join(__dirname,'../../agent-1');
      for(const file of ['dec21/manager-lock.unversioned.sql','dec25/general.unversioned.sql','dec25/publication.unversioned.sql']){
        await db.query(fs.readFileSync(path.join(agent1,file),'utf8'));
      }
      console.log('PASS rebased Agent 1 workspace, draft and publication guards installed on the disposable schema');
    }
    const grants=(await db.query(`select capability,revoked_at is not null as revoked,expires_at='infinity'::timestamptz as permanent
      from wantiss_import_private.general_catalogue_pilot_grants order by capability,revoked_at nulls first`)).rows;
    assert.deepEqual(grants,[
      {capability:'browse',revoked:false,permanent:false},
      {capability:'publish',revoked:false,permanent:true},
      {capability:'publish',revoked:true,permanent:false},
    ]);
    assert.equal(await scalar(db,'wantiss_import_private.catalogue_pilot_can_publish($1,$2,$3)',[business,revokedMarket,owner]),false);
    assert.equal(await scalar(db,'wantiss_import_private.catalogue_publication_allowed($1,$2,null,$3)',[business,market,foreign]),false);
    async function actor(identity){
      const session=await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[identity]);
      return session;
    }
    const [merchant,customer,admin,outsider]=await Promise.all([owner,buyer,reviewer,foreign].map(actor));
    if(process.env.WANTISS_INVENTORY_TEST==='1')await require('../dec25/inventory-native.cjs')({db,merchant,outsider,sql,rpc,business,market,id,source});
    const draft=await rpc(merchant,'create_manual',business,id(1820));
    const first='https://supplier.example.invalid/first.jpg', alias='https://supplier.example.invalid/alias.jpg';
    const facts={
      gallery:[first,alias],skus:[
        {source_sku_id:'S2',options:['source kit 2'],option_values:null,image_url:alias},
        {source_sku_id:'S1',options:['source kit 1'],option_values:null,image_url:first},
      ],
    };
    await db.query(`insert into wantiss_import_private.merchant_manager_sources
      (draft_id,business_id,platform,product_id,apify_snapshot) values($1,$2,'1688','12345',$3)`,
    [draft.id,business,JSON.stringify(facts)]);
    await db.query('update wantiss_import_private.general_drafts set source_facts=$2 where id=$1',[draft.id,JSON.stringify(facts)]);
    await db.query(`insert into wantiss_import_private.merchant_manager_grants(user_id,business_id,expires_at,reason)
      values($1,$2,now()+interval '15 minutes','Fixture connector grant')`,[owner,business]);
    const variants=[
      {id:id(1831),source_sku_id:'S1',name:'Design: Type I; Kit: Bare tool',price_minor:2300,stock:6},
      {id:id(1832),source_sku_id:'S2',name:'Design: Type T; Kit: 1 battery + 1 charger',price_minor:2900,stock:5},
    ];
    function save(revision,rights){
      return rpc(merchant,'save_draft',business,draft.id,revision,'Fixture tool kits','Synthetic variant and image replay',
        'USD',2300,null,null,JSON.stringify(variants),'Tools',market,300,rights);
    }
    const staging=await save(draft.revision,false);
    const admit=(actorId,key,url,hash='1'.repeat(64))=>rpc(db,'media_admit',actorId,business,draft.id,key,url,100,hash,100,100);
    await assert.rejects(admit(owner,id(1840),first),{code:'42501'});
    await save(staging.revision,true);
    await assert.rejects(admit(foreign,id(1840),first),{code:'42501'});
    await assert.rejects(admit(owner,id(1840),'https://supplier.example.invalid/unlisted.jpg'),{code:'22023'});
    const reserved=await admit(owner,id(1840),first);
    assert.equal(reserved.state,'reserved');
    await assert.rejects(rpc(db,'media_finish',owner,business,draft.id,reserved.id,true),{code:'42501'});
    await db.query(`insert into storage.objects(bucket_id,name,metadata)
      values('wantiss-general-draft-media',$1,'{"mimetype":"image/jpeg","size":100}')`,[reserved.object_path]);
    assert.equal((await rpc(db,'media_finish',owner,business,draft.id,reserved.id,true)).state,'ready');
    assert.equal((await admit(owner,id(1841),alias)).id,reserved.id);
    assert.equal((await admit(owner,id(1841),alias)).id,reserved.id);
    await assert.rejects(admit(owner,id(1841),alias,'2'.repeat(64)),{code:'22023'});
    const tenantDraft=await rpc(merchant,'get_draft',business,draft.id);
    assert.deepEqual(tenantDraft.stored_sources,{[first]:reserved.id,[alias]:reserved.id});
    await assert.rejects(rpc(outsider,'get_draft',business,draft.id),{code:'42501'});
    assert.equal(await scalar(db,'(select count(*)::int from storage.objects where name=$1)',[reserved.object_path]),1);
    assert.deepEqual(await scalar(db,'(select apify_snapshot from wantiss_import_private.merchant_manager_sources where draft_id=$1)',[draft.id]),facts);
    console.log('PASS permanent merchant eligibility, rights and storage confirmation, scoped media alias replay and unmodified supplier facts');

    await assert.rejects(rpc(merchant,'publish',business,draft.id,tenantDraft.revision),{code:'42501'});
    await rpc(merchant,'submit_product',business,draft.id,tenantDraft.revision);
    const review=(await rpc(admin,'admin_review_queue',0,25)).find(row=>row.draft_id===draft.id);
    assert.equal(review.business_id,business);
    assert.equal(review.sku_count,2);
    assert.equal(review.rights_confirmed,true);
    assert.deepEqual((await rpc(db,'review_media',reviewer,review.id)).map(row=>row.id),[reserved.id]);
    await assert.rejects(rpc(outsider,'admin_review_queue',0,25),{code:'42501'});
    assert.deepEqual(await rpc(customer,'browse',market,0,30),[]);
    await rpc(admin,'admin_decide',review.id,'approved','Synthetic tool kit review');
    const approved=await rpc(merchant,'get_draft',business,draft.id);
    const product=await rpc(merchant,'publish',business,draft.id,approved.revision);
    const merchantProduct=await rpc(merchant,'get_draft',business,draft.id);
    assert.equal(merchantProduct.product_id,product);
    assert((await rpc(customer,'browse',market,0,30)).some(row=>row.id===product));
    const [card]=await rpc(customer,'product_cards',market,[product]);
    const kit=card.skus.find(row=>row.option_values?.design==='Type T');
    assert(kit,'Published product detail keeps the merchant-authored kit option');
    assert.deepEqual(kit.option_values,{design:'Type T',kit:'1 battery + 1 charger'});
    assert(merchantProduct.published_skus.some(row=>row.id===kit.id&&row.stock===5));
    assert.equal(await scalar(db,'(select media_id from wantiss_import_private.general_variant_media where sku_id=$1)',[kit.id]),reserved.id);
    assert.equal(await scalar(db,'(select approved_review_id from wantiss_import_private.general_catalogue where id=$1)',[product]),review.id);
    const ends=new Date(Date.now()+6*3600000);
    const receipt=await rpc(merchant,'save_group_buy_draft',product,kit.id,2500,2,60,ends,4,null);
    assert.equal(receipt.status,'draft');
    const report=(await rpc(merchant,'group_buy_drafts',product)).find(row=>row.sku_id===kit.id);
    assert.equal(report.updated_at,receipt.updated_at);
    assert.equal(report.group_price_minor,2500);
    assert.deepEqual(await rpc(customer,'group_browse',market,product),[]);
    await assert.rejects(rpc(outsider,'group_campaign_markets',product,kit.id),{code:'42501'});
    const campaign=await rpc(merchant,'publish_group_campaign',product,kit.id,market);
    assert((await rpc(merchant,'group_campaign_markets',product,kit.id)).some(row=>row.market_id===market&&row.active_campaign_id===campaign));
    assert.deepEqual((await rpc(customer,'group_browse',market,product)).map(row=>[row.campaign_id,row.sku_id,row.group_price_minor]),
      [[campaign,kit.id,2500]]);
    await assert.rejects(rpc(customer,'join_group',campaign,null,'delivery',null,2500,id(1847)),/GENERAL_GROUP_CHECKOUT_DISABLED/);
    assert.equal(await scalar(db,'(select count(*)::int from wantiss_import_private.general_group_members)'),0);
    assert.equal(await scalar(db,'(select count(*)::int from public.wallet_transactions)'),0);
    assert.equal(await rpc(merchant,'end_group_campaign',campaign),true);
    assert.deepEqual(await rpc(customer,'group_browse',market,product),[]);
    console.log('PASS same reviewed product, exact kit SKU and media, merchant draft and Buyer campaign with checkout closed');
  });
});

test('General translation review and Buyer product read share a product without writing catalogue facts', {
  skip: process.env.WANTISS_GENERAL_TRANSLATION_REVIEW !== '1',
}, async () => {
  await isolatedPostgres(async (db,open) => {
    await setup(db);
    function before(version, marker) {
      const file=sql(version),offset=file.indexOf(marker);
      assert(offset>0,marker);
      return file.slice(0,offset);
    }
    const invite=sql('20261117155800');
    const permissionStart=invite.indexOf('create or replace function public.wantiss_has_permission(');
    const permissionEnd=invite.indexOf('$body$;',invite.indexOf('as $body$',permissionStart)+'as $body$'.length);
    assert(permissionStart>=0&&permissionEnd>permissionStart);
    await db.query(`
      create table public.user_settings(user_id uuid primary key,language text);
      alter table public.wantiss_admin_permission_grants add column revoked_at timestamptz, add column expires_at timestamptz;
    `);
    await db.query('drop function public.wantiss_has_permission(text,text)');
    await db.query(invite.slice(permissionStart,permissionEnd+'$body$;'.length));
    await db.query(sql('20261218073752'));
    await db.query(before('20261218123416','create function wantiss_import_private.general_active_categories('));
    await db.query('alter table wantiss_import_private.general_categories add column name_es text, add column name_zh_hans text');
    await db.query(before('20261218201843','create or replace function wantiss_import_private.general_favs_sources('));
    await db.query(before('20261219065911','CREATE OR REPLACE FUNCTION public.wantiss_general_product_cards('));
    await db.query(before('20261219130911','CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_discover('));
    await db.query(sql('20261219131123'));
    await db.query(sql('20261219175644'));

    const [owner,buyer,viewer,business,market,draft,product,sku] = [1961,1962,1963,1970,1971,1972,1973,1974].map(id);
    const author='10000000-0000-4000-8000-000000000051';
    const title='Fixture jacket',description='Supplier garment measurements (cm; length/chest): M 70/110; L 72/114.';
    const translated={title:'Reviewed fixture jacket',description:'Test sizing translation. Supplier measurements remain in the source panel.',
      terms:['reviewed jacket','fixture chart']};
    await db.query('insert into auth.users(id) select unnest($1::uuid[])',[[owner,buyer,viewer,author]]);
    await db.query('insert into public.profiles select unnest($1::uuid[])',[[owner,buyer,viewer,author]]);
    await db.query("insert into public.wantiss_admin_staff(user_id,status,role) values($1,'active','staff'),($2,'active','staff')",[author,viewer]);
    await db.query(`insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level)
      values($1,'importer.moderation.review','manage'),($2,'importer.moderation.review','view')`,[author,viewer]);
    await db.query("insert into public.businesses(id,name,verification) values($1,'Fixture merchant','verified')",[business]);
    await db.query("insert into public.business_members values($1,$2,'owner')",[business,owner]);
    await db.query("insert into public.business_features(business_id,feature,status) values($1,'general','active')",[business]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'Haiti','HT',true,1)",[market]);
    await db.query("insert into public.user_settings values($1,'English')",[buyer]);
    await db.query(`insert into wantiss_import_private.general_categories(id,name_en,name_fr,name_ht,name_es,name_zh_hans,sort_order)
      values('fixture-jacket-category','Fixture jackets','Vestes fictives','Jakèt tès','Chaquetas de prueba','测试夹克',1)`);
    await db.query(`insert into wantiss_import_private.general_drafts(id,business_id,created_by,operation_key,status,market_id)
      values($1,$2,$3,$1,'published',$4)`,[draft,business,owner,market]);
    await db.query(`insert into wantiss_import_private.general_catalogue(id,business_id,draft_id,market_id,title,description,
      category,taxonomy_category_id,currency,price_minor) values($1,$2,$3,$4,$5,$6,'Jackets','fixture-jacket-category','USD',2900)`,
    [product,business,draft,market,title,description]);
    await db.query(`insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
      values($1,$2,'Fixture M',2900,8)`,[sku,product]);
    await db.query('update wantiss_import_private.settings set catalogue_enabled=true where singleton');

    async function actor(identity) {
      const session=await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[identity]);
      return session;
    }
    const [manager,observer,customer,merchant]=await Promise.all([author,viewer,buyer,owner].map(actor));
    const work=(staff,query=null)=>rpc(staff,'admin_translation_work',0,20,query);
    const save=(staff,expected=null)=>rpc(staff,'admin_save_translation',product,title,description,'en',
      translated.title,translated.description,translated.terms,expected,'Synthetic translation review');
    const card=async()=> (await rpc(customer,'product_cards',market,[product]))[0];
    const [first]=await work(manager);
    assert.equal(first.id,product);
    assert.equal(first.coverage,0);
    assert.equal(first.category_names.name_en,'Fixture jackets');
    assert.deepEqual(await work(observer),[first]);
    await assert.rejects(work(merchant),{code:'42501'});
    await assert.rejects(save(observer),{code:'42501'});
    const original=await card();
    assert.equal(original.source_description,description);

    const receipt=await save(manager);
    assert.deepEqual(
      [receipt.product_id,receipt.locale,receipt.source_title,receipt.source_description,receipt.title,receipt.description,receipt.search_terms,receipt.origin],
      [product,'en',title,description,translated.title,translated.description,translated.terms,'manual'],
    );
    const [second]=await work(manager,'reviewed jacket');
    assert.equal(second.id,product);
    assert.equal(second.translations.en.updated_at,receipt.updated_at);
    const localized=await card();
    assert.deepEqual([localized.id,localized.title,localized.description,localized.display_locale],
      [product,translated.title,translated.description,'en']);
    assert.equal(localized.source_description,original.source_description);
    assert.equal(localized.merchant_name,original.merchant_name);
    assert.deepEqual(localized.skus,original.skus);
    assert.equal(localized.skus[0].id,sku);
    assert.equal(localized.skus[0].price_minor,2900);
    assert.equal(localized.skus[0].stock,8);
    await assert.rejects(save(manager),{code:'40001'});
    assert.equal(await scalar(db,'(select count(*)::int from wantiss_import_private.general_product_localization_events where product_id=$1 and actor=$2)',[product,author]),1);

    await db.query("update wantiss_import_private.general_catalogue set description='Updated supplier source' where id=$1",[product]);
    await assert.rejects(save(manager,receipt.updated_at),{code:'40001'});
    const fallback=await card();
    assert.deepEqual([fallback.title,fallback.source_description,fallback.display_locale],[title,'Updated supplier source',null]);
    await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1',[author]);
    await assert.rejects(work(manager),{code:'42501'});
    await assert.rejects(save(manager,receipt.updated_at),{code:'42501'});
    if(process.env.WANTISS_GENERAL_TRANSLATION_FIXTURE)fs.writeFileSync(process.env.WANTISS_GENERAL_TRANSLATION_FIXTURE,
      JSON.stringify({first,second,receipt,author,sku},null,2)+'\n');
    console.log('PASS scoped review, exact receipt, same Buyer product and SKU, source fallback, stale revision and revoked grant denied');
  });
});

test('General merchant stock reads the exact saved SKU and Buyer availability from the same inventory pool', {
  skip: process.env.WANTISS_GENERAL_STOCK_READBACK !== '1',
}, async () => {
  await isolatedPostgres(async (db,open)=>{
    await setup(db);
    for(const version of ['20261217172722','20261218073752','20261218134430','20261224184044']){
      try{ await db.query(sql(version)); }
      catch(error){ throw new Error(version+': '+error.message,{cause:error}); }
    }
    const [owner,buyer,outsider,business,foreignBusiness,market,draft,product,blue,pool,red] =
      [1961,1962,1963,1970,1975,1971,1972,1973,1974,1976,1977].map(id);
    await db.query('insert into auth.users(id) select unnest($1::uuid[])',[[owner,buyer,outsider]]);
    await db.query('insert into public.profiles select unnest($1::uuid[])',[[owner,buyer,outsider]]);
    await db.query(`insert into public.businesses(id,name,verification)
      values($1,'Fixture merchant','verified'),($2,'Foreign merchant','verified')`,[business,foreignBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')",[business,owner,foreignBusiness,outsider]);
    await db.query("insert into public.business_features(business_id,feature,status) values($1,'general','active'),($2,'general','active')",[business,foreignBusiness]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'Haiti','HT',true,1)",[market]);
    await db.query(`insert into wantiss_import_private.general_catalogue_pilot_grants
      (business_id,market_id,user_id,capability,expires_at,reason) values
      ($1,$2,$3,'publish',now()+interval '1 hour','Synthetic inventory test'),
      ($1,$2,$4,'browse',now()+interval '1 hour','Synthetic inventory test')`,[business,market,owner,buyer]);
    await db.query(`insert into wantiss_import_private.general_drafts
      (id,business_id,created_by,operation_key,status,market_id,stock)
      values($1,$2,$3,$1,'published',$4,8)`,[draft,business,owner,market]);
    await db.query(`insert into wantiss_import_private.general_catalogue
      (id,business_id,draft_id,market_id,title,description,category,currency,price_minor,pilot_only)
      values($1,$2,$3,$4,'Fixture jacket','Synthetic inventory replay','Jackets','USD',2900,true)`,[product,business,draft,market]);
    await db.query(`insert into wantiss_import_private.general_catalogue_skus
      (id,product_id,name,price_minor,inventory,reserved,active)
      values($1,$2,'Fixture pool',2900,8,2,false)`,[pool,product]);
    await db.query(`insert into wantiss_import_private.general_catalogue_skus
      (id,product_id,name,price_minor,inventory,inventory_pool_id,option_values)
      values($1,$2,'Fixture blue',2900,0,$3,'{"color":"Blue"}'),
      ($4,$2,'Fixture red',3400,0,$3,'{"color":"Red"}')`,[blue,product,pool,red]);
    async function actor(identity){
      const session=await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[identity]);
      return session;
    }
    const [merchant,customer,foreign]=await Promise.all([owner,buyer,outsider].map(actor));
    const snapshot=()=>rpc(merchant,'get_draft',business,draft);
    const cards=async()=>(await rpc(customer,'product_cards',market,[product]))[0];
    const brief=({id,product_id,status,revision,published_skus})=>({id,product_id,status,revision,published_skus});
    const byId=(rows,key)=>rows.find(row=>row.id===key);
    const initial=brief(await snapshot());
    assert.equal(initial.product_id,product);
    assert.deepEqual([byId(initial.published_skus,blue).stock,byId(initial.published_skus,red).stock],[8,8]);
    assert.deepEqual((await cards()).skus.map(row=>row.stock),[6,6]);
    await assert.rejects(rpc(foreign,'get_draft',business,draft),{code:'42501'});
    await assert.rejects(rpc(foreign,'update_inventory',product,blue,6),{code:'42501'});
    await assert.rejects(rpc(merchant,'update_inventory',product,blue,1),{code:'22023'});
    await assert.rejects(rpc(merchant,'update_inventory',product,pool,6),{code:'22023'});
    await rpc(merchant,'update_inventory',product,blue,6);
    const confirmed=brief(await snapshot());
    assert.equal(confirmed.revision,initial.revision+1);
    assert.deepEqual([byId(confirmed.published_skus,blue).stock,byId(confirmed.published_skus,red).stock],[6,6]);
    const item=await cards();
    assert.equal(item.id,product);
    assert.equal(byId(item.skus,blue).price_minor,2900);
    assert.equal(byId(item.skus,red).price_minor,3400);
    assert.deepEqual(item.skus.map(row=>row.stock),[4,4]);
    assert.equal(await scalar(db,'(select reserved from wantiss_import_private.general_catalogue_skus where id=$1)',[pool]),2);
    await rpc(merchant,'update_inventory',product,red,6);
    assert.equal((await snapshot()).revision,confirmed.revision);
    assert.equal(await scalar(db,'(select checkout_enabled from wantiss_import_private.settings where singleton)'),false);
    if(process.env.WANTISS_GENERAL_STOCK_FIXTURE)fs.writeFileSync(process.env.WANTISS_GENERAL_STOCK_FIXTURE,
      JSON.stringify({initial,confirmed,business,foreignBusiness,draft,product,blue,red,owner,outsider},null,2)+'\n');
    console.log('PASS exact merchant stock and Buyer SKU availability, protected reserved units, stable repeat and denied foreign access');
  });
});

if (process.env.WANTISS_REFRESH_RESULTS) {
  test('scoped supplier refresh keeps the original job identity, quota and merchant draft', async () => {
    await isolatedPostgres((db,open)=>require('../dec25/supplier-refresh.cjs')({db,open,setup,scalar,rpc}));
  });
}
