const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const { outputText } = ts.transpileModule(readFileSync(path.join(root,
  'src/features/admin/screens/finance/WalletPolicyEditor.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const initial = { version: 1, standard_withdrawal_htg: 50000, enhanced_withdrawal_htg: 500000, withdrawal_fee_bps: 200,
  mobile_min_cents: 5000, mobile_fee_bps: 0, digital_min_cents: 5000, digital_fee_bps: 0,
  bank_min_cents: 1000, bank_fee_bps: 0, card_min_cents: 1000, card_fee_bps: 0 };
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const button = (tree, title) => nodes(tree).find(node => node.type === 'OutlineBtn' && node.props.children === title);
const display = tree => nodes(tree).filter(node => node.type === 'Txt').map(node => node.props.children).flat().join(' ').replace(/\s+/g, ' ');
const values = form => ({ ...Object.fromEntries(form.fields.map(field => [field.id, field.value])), reason: 'Synthetic policy revision' });

function fixture({ allowEdit = true, read, write } = {}) {
  let panel, form;
  const shell = { hooks: [] };
  const session = { userId: 'synthetic-policy-staff' };
  const requests = [], toasts = [];
  const hooks = hookFixture();
  const supabase = { rpc(name, args) {
    if (name === 'get_wallet_pricing_policy') {
      return { abortSignal: () => read ? read(session.userId) : Promise.resolve({ data: initial }) };
    }
    assert.equal(name, 'update_wallet_pricing_policy');
    requests.push(args);
    return write ? write(args) : Promise.resolve({ data: { ...initial, version: args.p_version + 1 } });
  } };
  const modules = {
    'react': hooks.react, 'react/jsx-runtime': hooks.jsxRuntime, 'react-native': { View: 'View' },
    '../../lib/supabase': { supabase }, '../../state/db': { useDb() {} },
    '../../state/access': { session, hasServerPermission: (key, level) => allowEdit && key === 'wallet.policy.manage' && level === 'manage' },
    '../../ui/Card': { Card: 'Card', Section: 'Section' }, '../../ui/Controls': { OutlineBtn: 'OutlineBtn' },
    '../../ui/Txt': { Txt: 'Txt' }, '../../ui/FormSheet': { useForm: () => config => { form = config; } },
    '../../ui/Toast': { useToast: () => message => toasts.push(message) },
  };
  const module = { exports: {} };
  new Function('require', 'exports', outputText)(name => modules[name], module.exports);
  const render = () => {
    const outer = hooks.render(shell, module.exports.WalletPolicyEditor);
    if (panel && panel.key !== outer.key) {
      hooks.unmount(panel);
      panel = null;
    }
    if (typeof outer.type !== 'function') return outer;
    panel ??= { key: outer.key, hooks: [] };
    return hooks.render(panel, outer.type, outer.props);
  };
  async function loaded() { render(); await flush(); return render(); }
  async function edit() { button(await loaded(), 'Edit Wallet policy').props.onPress(); return form; }
  return { render, loaded, edit, requests, toasts, session, grant(value) { allowEdit = value; } };
}

test('a signed-in viewer can read policy and only granted staff may open the editor', async () => {
  const app = fixture({ allowEdit: false });
  const readonly = await app.loaded();
  assert.match(display(readonly), /Version 1/);
  assert.equal(button(readonly, 'Edit Wallet policy'), undefined);
  app.grant(true);
  assert(button(app.render(), 'Edit Wallet policy'));
  app.session.userId = null;
  assert.match(display(app.render()), /Sign in to view/);
  assert.equal(button(app.render(), 'Edit Wallet policy'), undefined);
});

test('malformed policy hides values and recovers only after a valid retry', async () => {
  let policy = { ...initial, enhanced_withdrawal_htg: 1 };
  const app = fixture({ read: async () => ({ data: policy }) });
  const failed = await app.loaded();
  assert.doesNotMatch(display(failed), /Version/);
  button(failed, 'Retry loading Wallet policy').props.onPress();
  policy = initial;
  assert.match(display(app.render()), /Loading Wallet policy/);
  assert.match(display(await app.loaded()), /Version 1/);
});

test('a pre-opened form cannot submit after grant revocation or an account switch', async () => {
  for (const change of [app => app.grant(false), app => { app.session.userId = 'next-synthetic-staff'; }]) {
    const app = fixture();
    const form = await app.edit();
    change(app);
    assert.match(await form.onSubmit('save', values(form)), /Policy or access changed/);
    assert.deepEqual(app.requests, []);
  }
});

test('save preserves units and expected version and serializes duplicate taps', async () => {
  let release;
  const app = fixture({ write: () => new Promise(resolve => { release = resolve; }) });
  const form = await app.edit();
  assert.match(await form.onSubmit('save', { ...values(form), enhanced_withdrawal_htg: '1' }), /at least the standard/);
  assert.match(await form.onSubmit('save', { ...values(form), withdrawal_fee_bps: '100.01' }), /valid amount/);
  const saving = form.onSubmit('save', { ...values(form), mobile_min_cents: '51.25', withdrawal_fee_bps: '2.25' });
  assert.match(await form.onSubmit('save', values(form)), /already being submitted/);
  assert.equal(app.requests.length, 1);
  assert.deepEqual([app.requests[0].p_version, app.requests[0].p_mobile_min_cents, app.requests[0].p_withdrawal_fee_bps], [1, 5125, 225]);
  release({ data: { ...initial, version: 2, mobile_min_cents: 5125, withdrawal_fee_bps: 225 } });
  assert.equal(await saving, undefined);
  assert.match(display(app.render()), /Version 2/);
  assert.deepEqual(app.toasts, ['Wallet policy saved.']);
  assert.match(await form.onSubmit('save', values(form)), /Policy or access changed/);
});

test('version conflicts, malformed acknowledgments and network uncertainty reload without false success', async () => {
  for (const reply of [{ error: { code: '40001' } }, { data: { version: 2 } }, Error('Synthetic network interruption')]) {
    let latest = initial;
    const app = fixture({ read: async () => ({ data: latest }), write: async () => {
      latest = { ...initial, version: 2, enhanced_withdrawal_htg: 550000 };
      if (reply instanceof Error) throw reply;
      return reply;
    } });
    const form = await app.edit();
    assert.match(await form.onSubmit('save', values(form)), /reopen/i);
    assert.match(display(app.render()), /Loading Wallet policy/);
    assert.match(await form.onSubmit('save', values(form)), /Policy or access changed/);
    assert.equal(app.requests.length, 1);
    assert.match(display(await app.loaded()), /Version 2/);
    assert.deepEqual(app.toasts, []);
  }
});

test('a late write confirmation never replaces the next staff session’s policy', async () => {
  let release;
  const app = fixture({ read: async owner => ({ data: owner === 'next-synthetic-staff' ? { ...initial, version: 6 } : initial }),
    write: () => new Promise(resolve => { release = resolve; }) });
  const form = await app.edit();
  const pending = form.onSubmit('save', values(form));
  app.session.userId = 'next-synthetic-staff';
  assert.match(display(await app.loaded()), /Version 6/);
  release({ data: { ...initial, version: 2 } });
  assert.match(await pending, /could not be confirmed/);
  assert.match(display(app.render()), /Version 6/);
  assert.deepEqual(app.toasts, []);
});
