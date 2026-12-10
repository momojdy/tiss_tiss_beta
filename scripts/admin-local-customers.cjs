const assert = require('node:assert/strict');

async function verifyAdminCustomers({ actors, anonymous, pg, scenario, signIn }) {
  const customerId = actors.requestViewer.id;
  const vendorId = actors.productViewer.id;
  const name = 'Local Customers directory account';
  for (const id of [customerId, vendorId]) assert.match(id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.profiles(id,full_name,role) values ('${customerId}','${name}','buyer'), ('${vendorId}','${name}','vendor')`);

  await scenario('The existing People snapshot permits the People viewer and denies staff without the grant and anonymous access', async () => {
    const read = client => client.rpc('wantiss_admin_dashboard_snapshot', { p_domain: 'people' });
    const result = await read(actors.peopleViewer.sdk);
    assert.equal(result.error, null);
    assert.deepEqual(result.data.items.filter(row => row.full_name === name).map(row => [row.id, row.role]).sort(), [[customerId, 'buyer'], [vendorId, 'vendor']].sort());
    assert.equal((await read(actors.restrictedStaff.sdk)).error?.code, '42501');
    assert.ok((await read(anonymous)).error);
  });

  await scenario('People Customers opens only the exact customer account from a duplicate-name pair', () => signIn(actors.peopleViewer, 'people-customers-canonical-account', async (page, requests, capture) => {
    const button = label => page.getByRole('button', { name: label, exact: true });
    const text = label => page.getByText(label, { exact: true });
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    await button('People section').tap();
    await button('Customers').tap();
    await page.getByLabel(/^Search (customers|this list)$/).fill(name);
    const listed = text(name);
    await listed.waitFor();
    assert.equal(await listed.count(), 1);
    await capture('people-customers-scoped-search');
    await listed.tap();
    await text(`Customer · ${customerId}`).waitFor();
    assert.equal(await text(`Vendor · ${vendorId}`).count(), 0);
    for (const action of ['Pause account', 'Ban account', 'Suspend Goodies access']) assert.equal(await button(action).count(), 0);
    assert.equal(await text('Wallet balance').count(), 0);
    await capture('people-customers-exact-account');
    await button('Close').tap();
    await listed.waitFor();
    await page.getByLabel(/^Search (customers|this list)$/).fill('No matching synthetic customer');
    await text('No customers match.').waitFor();
    assert.ok(requests.some(row => row.path === '/rest/v1/rpc/wantiss_admin_dashboard_snapshot' && row.domain === 'people' && row.status === 200));
    assert.ok(!requests.some(row => /account_restriction/.test(row.path) && ['PATCH', 'POST', 'DELETE'].includes(row.method)));
  }));

  await scenario('People-only staff can read the customer identity without seeing restriction status or actions', async () => {
    const viewer = actors.peopleViewer.id;
    assert.match(viewer, /^[a-f0-9-]{36}$/i);
    const grant = `where staff_user_id = '${viewer}' and permission_key = 'accounts.restrict'`;
    pg(`update public.wantiss_admin_permission_grants set revoked_at = now() ${grant}`);
    try {
      await signIn(actors.peopleViewer, 'people-customers-without-restriction-access', async (page, _requests, capture) => {
        await page.getByRole('button', { name: 'People section', exact: true }).tap();
        await page.getByRole('button', { name: 'Customers', exact: true }).tap();
        await page.getByLabel('Search customers').fill(name);
        await page.getByText(name, { exact: true }).tap();
        await page.getByText(`Customer · ${customerId}`, { exact: true }).waitFor();
        assert.equal(await page.getByText('Restrictions in force', { exact: true }).count(), 0);
        assert.equal(await page.getByText('Active', { exact: true }).count(), 0);
        assert.equal(await page.getByRole('button', { name: 'Pause account', exact: true }).count(), 0);
        await capture('people-customers-without-restriction-access');
      });
    } finally {
      pg(`update public.wantiss_admin_permission_grants set revoked_at = null ${grant}`);
    }
  });
}

module.exports = verifyAdminCustomers;
