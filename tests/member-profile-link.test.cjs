const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = readFileSync(join(__dirname, '../src/lib/memberProfileLink.ts'), 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;

function profileLinkFixture() {
  let activeToken;
  let issued = 0;
  const visibility = { discover_qr: true };
  const storage = new Map();
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) },
    from: table => {
      assert.equal(table, 'user_profile_visibility');
      return { select: field => {
        assert.equal(field, 'discover_qr');
        return { eq: (column, value) => {
          assert.equal(column, 'user_id');
          assert.equal(value, 'owner');
          return { maybeSingle: async () => ({ data: visibility }) };
        } };
      } };
    },
    async rpc(name, parameters) {
      if (name === 'resolve_qr_identity') return {
        data: { valid: parameters.p_token === activeToken, qr_type: 'buyer_identity', is_self: true },
      };
      assert.equal(name, 'issue_qr_identity');
      assert.deepEqual(parameters, { p_qr_type: 'buyer_identity', p_business_id: null });
      activeToken = (++issued).toString(16).padStart(64, '0');
      return { data: { token: activeToken } };
    },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === './supabase') return { supabase: client };
    assert.equal(name, '@react-native-async-storage/async-storage');
    return {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
    };
  }, module, module.exports);
  return { ...module.exports, visibility, issued: () => issued };
}

test('Creator Center and the personal QR reuse the same active buyer link', async () => {
  const fixture = profileLinkFixture();
  const link = await fixture.prepareMemberProfileLink('owner');
  assert.match(link, /^wantiss:\/\/qr\?token=[a-f0-9]{64}$/);
  assert.equal(await fixture.prepareMemberProfileLink('owner'), link);
  assert.equal(fixture.memberProfileLink((await fixture.getBuyerProfileQr()).token), link);
  assert.equal(fixture.issued(), 1);

  const refreshed = await fixture.getBuyerProfileQr('owner', true);
  assert.notEqual(fixture.memberProfileLink(refreshed.token), link);
  assert.equal(await fixture.prepareMemberProfileLink('owner'), fixture.memberProfileLink(refreshed.token));
  assert.equal(fixture.issued(), 2);
});

test('Creator Center respects QR discovery and cannot issue a code for another member', async () => {
  const fixture = profileLinkFixture();
  fixture.visibility.discover_qr = false;
  assert.equal(await fixture.prepareMemberProfileLink('owner'), null);
  await assert.rejects(fixture.getBuyerProfileQr('other'), /profile is unavailable/);
  assert.equal(fixture.issued(), 0);
});
