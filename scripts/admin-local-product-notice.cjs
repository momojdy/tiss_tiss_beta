const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dashboard = 'goodies_admin_dashboard';
const productId = '70000000-0000-4000-8000-000000000007';
const ownNoticeId = '70000000-0000-4000-8000-000000000008';
const productName = 'Census pending market basket';
const ownNotice = 'Census product submission';
const deniedNotice = 'Census restricted product submission';
const readMigration = file => fs.readFileSync(path.join(__dirname, '../supabase/migrations', file), 'utf8');

function installProductNoticeReads(pg) {
  const workflows = readMigration('20261031210000_goodies_admin_live_workflows_and_product_review.sql');
  const scopes = readMigration('20261118033451_goodies_scoped_staff_permissions.sql');
  const read = workflows.match(/create or replace function public\.goodies_admin_dashboard\(\)[\s\S]+?end \$\$;/)?.[0];
  const review = workflows.match(/create or replace function public\.goodies_admin_review_product\([\s\S]+?end \$\$;/)?.[0];
  const guard = scopes.match(/create or replace function public\.goodies_admin_assert\(\)[\s\S]+?end \$\$;/)?.[0];
  const readPermissions = scopes.match(/do \$read_permissions\$[\s\S]+?end \$read_permissions\$;/)?.[0];
  assert.ok(read && review && guard && readPermissions, 'Reconcile the tracked Goodies dashboard and review permission definitions.');
  const onlyDashboard = readPermissions.replace(/p\.proname=any\(array\[[\s\S]*?\]\)/, `p.proname='${dashboard}'`);
  assert.notEqual(onlyDashboard, readPermissions);
  pg(`${read}
    ${review}
    ${guard}
    ${onlyDashboard}
    revoke all on function public.goodies_admin_assert() from public, anon, authenticated;
    revoke all on function public.goodies_admin_dashboard() from public, anon;
    revoke all on function public.goodies_admin_review_product(uuid,text,text) from public, anon;
    grant execute on function public.goodies_admin_dashboard() to authenticated;
    grant execute on function public.goodies_admin_review_product(uuid,text,text) to authenticated;
  `);
}

async function verifyProductNotice({ actors, anonymous, pg, scenario, signIn, linkedBusiness }) {
  const { productViewer, requestViewer, superAdmin } = actors;
  pg(`
    insert into public.wantiss_admin_staff(user_id,display_name,role,status)
    values ('${productViewer.id}', 'Census Product Viewer', 'staff', 'active');
    insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
    values ('${productViewer.id}', 'ecosystem', 'view', '${superAdmin.id}', 'Local shell entry'),
      ('${productViewer.id}', 'goodies.ops', 'view', '${superAdmin.id}', 'Local product review read');
    insert into public.goodies_store_schedules(business_id,store_id,business_name,category,is_live)
    values ('${linkedBusiness}', 'census-market', 'Census private market', 'groceries', false);
    insert into public.goodies_products(id,business_id,name,description,price,stock,is_available,review_status)
    values ('${productId}', '${linkedBusiness}', '${productName}', 'Synthetic submission', 12, 5, false, 'pending');
    insert into public.wantiss_cms_content(content_key,locale,version,status,payload,created_by,updated_by)
    values ('goodies.content', 'en', 1, 'published', '{"fees":{"svc":1,"tips":"0","pay":{"Wallet":true,"Card":true,"Cash":true}}}', '${superAdmin.id}', '${superAdmin.id}');
    insert into public.notifications(id,user_id,title,body,notification_type,read,destination,metadata)
    values ('${ownNoticeId}', '${productViewer.id}', '${ownNotice}', 'Isolated product submission', 'goodies_admin_product_submission', false, 'goodiesProducts', '{}'),
      ('70000000-0000-4000-8000-000000000009', '${requestViewer.id}', '${deniedNotice}', 'Isolated role gate check', 'goodies_admin_product_submission', false, 'goodiesProducts', '{}');
  `);

  await scenario('Goodies product viewer uses the tracked read and cannot publish the pending product', async () => {
    const response = await productViewer.sdk.rpc(dashboard);
    assert.equal(response.error, null, response.error?.message);
    assert.deepEqual(response.data.products.map(({ id, review_status }) => [id, review_status]), [[productId, 'pending']]);
    assert.equal((await requestViewer.sdk.rpc(dashboard)).error?.code, '42501');
    const review = await productViewer.sdk.rpc('goodies_admin_review_product', { p_product_id: productId, p_status: 'approved' });
    assert.equal(review.error?.code, '42501');
    const publicRows = await anonymous.from('goodies_products').select('id').eq('id', productId);
    assert.equal(publicRows.error, null, publicRows.error?.message);
    assert.deepEqual(publicRows.data, []);
  });

  await scenario('Product submission notification opens the pending record and returns to Ecosystem', () =>
    signIn(productViewer, 'product-notification-ecosystem-return', async (page, requests, capture) => {
      await page.getByText('Ecosystem Services', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Notifications', exact: true }).tap();
      assert.equal(await page.getByText(deniedNotice, { exact: true }).count(), 0);
      await page.getByText(ownNotice, { exact: true }).tap();
      await page.getByText(productName, { exact: true }).waitFor();
      for (const label of ['Approve', 'Reject']) {
        const control = page.getByText(label, { exact: true });
        assert.equal(await control.evaluate(element => Boolean(element.closest('[aria-disabled="true"]'))), true);
      }
      assert.equal(pg(`select read from public.notifications where id='${ownNoticeId}'`), 'true');
      assert.ok(requests.some(request => request.path === `/rest/v1/rpc/${dashboard}` && request.status === 200));
      await capture('product-notification-pending-read');
      await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      await page.getByText('Ecosystem Services', { exact: true }).waitFor();
    }));

  await scenario('A staff notification cannot confer the Product review shell grant', () =>
    signIn(requestViewer, 'product-notification-analytics-return', async (page, requests, capture) => {
      await page.getByText('Platform & Analytics', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Notifications', exact: true }).tap();
      await page.getByText(deniedNotice, { exact: true }).tap();
      await page.getByText('No access', { exact: true }).waitFor();
      assert.equal(await page.getByText(productName, { exact: true }).count(), 0);
      assert.ok(!requests.some(request => request.path === `/rest/v1/rpc/${dashboard}`));
      await capture('product-notification-no-access');
      await page.getByRole('button', { name: 'Go to Analytics', exact: true }).tap();
      await page.getByText('Platform & Analytics', { exact: true }).waitFor();
    }));

  await scenario('Goodies Hub restores the same Product review and opens the Categories and Settings aliases', () =>
    signIn(productViewer, 'goodies-hub-module-returns', async (page, requests, capture) => {
      const text = label => page.getByText(label, { exact: true });
      const button = label => page.getByRole('button', { name: label, exact: true });
      const ecosystem = page.getByRole('tab', { name: 'Ecosystem', exact: true });
      const openFromHub = async module => {
        await text('Ecosystem Services').waitFor();
        await text('Goodies').tap();
        await text('Ecosystem / Goodies').waitFor();
        await button(module).tap();
        await text('Goodies Admin').waitFor();
      };

      await openFromHub('Product review');
      await text(productName).waitFor();
      await capture('goodies-hub-product-review');
      await ecosystem.tap();

      await openFromHub('Categories');
      await button('Open Goodies Content Editor').waitFor();
      assert.equal(await page.getByTestId('goodies-overview-summary').count(), 0);
      await capture('goodies-hub-categories-editor');
      await button('Open Goodies Content Editor').tap();
      await text('No access').waitFor();
      await button('Go to Ecosystem').tap();

      await openFromHub('Settings');
      await text('Service fee (USD)').waitFor();
      assert.equal(await text('Save live fee and payment policy').evaluate(element => Boolean(element.closest('[aria-disabled="true"]'))), true);
      await capture('goodies-hub-settings-fees');
      await ecosystem.tap();
      await text('Ecosystem Services').waitFor();
      assert.ok(!requests.some(request => request.path.endsWith('goodies_admin_update_fee_policy')));
    }));
}

module.exports = { installProductNoticeReads, verifyProductNotice };
