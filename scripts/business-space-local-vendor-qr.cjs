const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const installLocalQrIdentity = require('./local-qr-test-schema.cjs');

module.exports = async function verifyVendorQr({ actors, businesses, base, anonKey, pg, scenario, signIn, withPage, evidence }) {
  const {owner, foreignOwner} = actors;
  const {ownerBusiness, foreignBusiness, ownerName, foreignName} = businesses;
  for (const id of [owner.id, foreignOwner.id, ownerBusiness, foreignBusiness]) assert.match(id, /^[a-f0-9-]{36}$/i);
  const backend = new URL(base);
  assert.equal(backend.hostname, '127.0.0.1');
  installLocalQrIdentity(pg);
  pg(`update public.businesses set is_live=true,verification='verified',vendor_id='CENSUS-VENDOR-LIVE' where id='${ownerBusiness}';
      update public.businesses set is_live=false,verification='verified',vendor_id='CENSUS-VENDOR-OFFLINE' where id='${foreignBusiness}';`);
  const issuePath = '/rest/v1/rpc/issue_qr_identity';
  const issueArgs = {p_qr_type: 'vendor_shop', p_business_id: ownerBusiness};
  const resolve = async token => {
    const response = await fetch(new URL('/rest/v1/rpc/resolve_qr_identity', backend), {
      method: 'POST', headers: {apikey: anonKey, authorization: `Bearer ${anonKey}`, 'content-type': 'application/json'},
      body: JSON.stringify({p_token: token}), redirect: 'error',
    });
    assert.equal(response.status, 200);
    return response.json();
  };

  async function openProfile(ui, actor, workspace) {
    const initials = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
      from auth.users u left join public.profiles p on p.id=u.id where u.id='${actor.id}'`)
      .trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
    await signIn(ui, actor);
    await ui.text(workspace).waitFor();
    await ui.button(initials).tap();
    await ui.text('Profile').waitFor();
  }

  async function openQr(ui) {
    const issued = ui.page.waitForResponse(response => new URL(response.url()).pathname === issuePath && response.request().method() === 'POST');
    await ui.text('Business information').tap();
    const response = await issued;
    assert.equal(response.status(), 200);
    assert.deepEqual(response.request().postDataJSON(), issueArgs);
    const {id, token} = await response.json();
    assert.match(id, /^[a-f0-9-]{36}$/i);
    assert.match(token, /^[a-f0-9]{64}$/i);
    await ui.text('Your shop QR is ready.').waitFor();
    await ui.text('CENSUS-VENDOR-LIVE').waitFor();
    await ui.text('Shop QR and Vendor ID').locator('xpath=..').locator('svg[width="88"][height="88"]').waitFor();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    assert.equal(pg(`select count(*) from public.qr_identity_records where id='${id}' and business_id='${ownerBusiness}' and token_hash='${tokenHash}' and owner_user_id is null`), '1');
    await ui.text('Back').tap();
    await ui.text('Profile').waitFor();
    return token;
  }

  let active;
  await scenario('Vendor QR issues and rotates for the owned live workspace and returns to Profile', () =>
    withPage({}, async ui => {
      await openProfile(ui, owner, ownerName);
      const first = await openQr(ui);
      const projection = {valid: true, qr_type: 'vendor_shop', destination: 'vendor-shop', vendor_id: 'CENSUS-VENDOR-LIVE', shop_name: ownerName};
      assert.deepEqual(await resolve(first), projection);
      active = await openQr(ui);
      assert.notEqual(first, active);
      assert.deepEqual(await resolve(first), {valid: false});
      assert.deepEqual(await resolve(active), projection);
      const foreign = await foreignOwner.sdk.rpc('issue_qr_identity', issueArgs);
      assert.match(foreign.error?.message ?? '', /Business access required/);
      evidence.cases.push({name: 'business-vendor-qr-rotation', hashOnly: true, publicProjection: true, previousRevoked: true, foreignIssuanceDenied: true, returnTarget: 'Profile'});
    }));

  await scenario('Restricted and unpublished workspaces suppress Vendor QR issuance from the browser', async () => {
    pg(`update public.businesses set verification='restricted' where id='${ownerBusiness}'`);
    assert.deepEqual(await resolve(active), {valid: false});
    for (const [actor, workspace, message] of [
      [owner, ownerName, 'Shop QR is loading or unavailable.'],
      [foreignOwner, foreignName, 'Publish your shop to activate its QR.'],
    ]) {
      await withPage({}, async ui => {
        await openProfile(ui, actor, workspace);
        await ui.text('Business information').tap();
        await ui.text(message).waitFor();
        assert.equal(await ui.text('Your shop QR is ready.').count(), 0);
        await ui.text('Back').tap();
        await ui.text('Profile').waitFor();
        assert.equal(ui.requests.filter(request => request.path === issuePath).length, 0);
      });
    }
    evidence.cases.push({name: 'business-vendor-qr-workspace-guards', publicResolutionInvalidWhenRestricted: true, restrictedIssuanceRequests: 0, unpublishedIssuanceRequests: 0, returnTarget: 'Profile'});
  });
};
