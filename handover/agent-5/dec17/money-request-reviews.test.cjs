const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const finance = path.join(root, 'src/features/admin/screens/finance');
const { outputText } = ts.transpileModule(readFileSync(path.join(finance, 'MoneyRequestReviews.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const id = number => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');
const refund = number => ({ payment_id: id(number), request_id: id(number + 100), review_state: 'uncredited_refund',
  currency: 'USD', captured_minor: '1000', refund_remaining_minor: '800', refunded_after_credit_minor: '0' });
const credit = { ...refund(12), review_state: 'credited_refund_review', refund_remaining_minor: 0, refunded_after_credit_minor: 300 };
const checkout = { ...refund(14), review_state: 'unattached_checkout', captured_minor: null,
  refund_remaining_minor: null, refunded_after_credit_minor: null };
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const strings = tree => nodes(tree).filter(node => node.type === 'Txt').map(node => node.props.children).flat().join(' ');
const button = (tree, label) => [tree?.props?.right, ...nodes(tree)].find(node => node?.type === 'OutlineBtn' && node.props.children === label);
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture({ permitted = true, response = async () => ({ data: [refund(11), credit, checkout] }) } = {}) {
  const session = { userId: id(1) };
  const hooks = hookFixture();
  const shell = { hooks: [] };
  let panel;
  const reads = [];
  const module = { exports: {} };
  const imports = {
    'react': hooks.react, 'react/jsx-runtime': hooks.jsxRuntime,
    '../../state/access': { session, hasServerPermission: (name, level) => permitted && session.userId && name === 'finance.view' && level === 'view' },
    '../../state/db': { useDb() {} },
    '../../lib/supabase': { supabase: { rpc(name, args) {
      assert.equal(name, 'wantiss_admin_money_request_reviews');
      return { abortSignal(signal) { reads.push({ args, signal }); return response(args); } };
    } } },
    '../../ui/Card': { Card: 'Card', Section: 'Section' }, '../../ui/Controls': { OutlineBtn: 'OutlineBtn' },
    '../../ui/Lists': { KeyValue: 'KeyValue' }, '../../ui/Txt': { Txt: 'Txt' },
  };
  new Function('require', 'exports', outputText)(name => imports[name], module.exports);
  const render = () => {
    const outer = hooks.render(shell, module.exports.MoneyRequestReviews);
    if (panel && panel.key !== outer?.key) { hooks.unmount(panel); panel = null; }
    if (!outer) return null;
    panel ??= { key: outer.key, hooks: [] };
    return hooks.render(panel, outer.type, outer.props);
  };
  const ready = async () => { render(); await flush(); return render(); };
  return { render, ready, reads, session, grant(value) { permitted = value; } };
}

test('the read-only section is reached through the existing Refunds area', () => {
  const source = readFileSync(path.join(finance, 'FinanceScreen.tsx'), 'utf8');
  const branch = source.split("ui.fv === 'Refunds'")[1].split("ui.fv === 'Settlements'")[0];
  assert.match(branch, /Refund requests and outcomes/);
  assert.match(branch, /<MoneyRequestReviews\s*\/>/);
});

test('the existing live Finance grant is required before any request', async () => {
  const noGrant = fixture({ permitted: false });
  assert.equal(await noGrant.ready(), null);
  const signedOut = fixture();
  signedOut.session.userId = null;
  assert.equal(await signedOut.ready(), null);
  assert.deepEqual([...noGrant.reads, ...signedOut.reads], []);
});

test('unavailable, denied, failed, malformed and confirmed empty reads remain distinct', async () => {
  for (const [result, label] of [
    [{ error: { code: '42501' } }, /Finance access is required/],
    [{ error: { code: 'PGRST202' } }, /awaiting backend rollout/],
    [{ error: { code: '42883' } }, /awaiting backend rollout/],
    [{ error: { code: '500' } }, /could not be loaded/],
    [{ data: null }, /could not be loaded/],
    [{ data: [{ ...refund(11), captured_minor: '9007199254740995' }] }, /could not be loaded/],
    [{ data: [] }, /No unresolved money request exceptions/],
  ]) {
    const stored = fixture({ response: async () => result });
    assert.match(strings(stored.render()), /Loading money request exceptions/);
    assert.match(strings(await stored.ready()), label);
  }
});

test('all three supported states show exact references and financial facts only', async () => {
  const records = [{ ...refund(11), currency: 'HTG', payer_id: 'omitted-private-id', intent: 'omitted-private-reference' }, credit, checkout];
  const app = fixture({ response: async () => ({ data: records }) });
  const tree = await app.ready();
  assert.match(strings(tree), /Refund required.+Refund after credit.+Checkout reference unavailable/);
  assert.doesNotMatch(JSON.stringify(tree), /omitted-private|Approve|Resolve|Charge/);
  const details = nodes(tree).filter(node => node.type === 'KeyValue').map(node => node.props.rows);
  assert.deepEqual(details[0], [['Payment reference', id(11)], ['Request reference', id(111)],
    ['Captured amount', 'HTG 10.00'], ['Refund remaining', 'HTG 8.00']]);
  assert.deepEqual(details[1].at(-1), ['Refunded after credit', 'USD 3.00']);
  assert.equal(details[2].length, 2);
});

test('continuation retries the same cursor while preserving already confirmed rows', async () => {
  const first = Array.from({ length: 50 }, (_, index) => refund(index + 1));
  let reply = [refund(50)];
  const app = fixture({ response: async ({ p_after }) => ({ data: p_after === null ? first : reply }) });
  button(await app.ready(), 'Load more').props.onPress();
  await flush();
  const failed = app.render();
  assert.equal(nodes(failed).filter(node => node.type === 'Card').length, 50);
  assert.match(strings(failed), /next page could not be loaded/);
  reply = [refund(51)];
  button(failed, 'Retry next page').props.onPress();
  await flush();
  const ready = app.render();
  assert.equal(nodes(ready).filter(node => node.type === 'Card').length, 51);
  assert.equal(button(ready, 'Load more'), undefined);
  assert.deepEqual(app.reads.map(call => call.args), [
    { p_after: null, p_limit: 50 }, { p_after: id(50), p_limit: 50 }, { p_after: id(50), p_limit: 50 },
  ]);
});

test('a changed staff session aborts its request and cannot inherit earlier rows', async () => {
  let release;
  let calls = 0;
  const app = fixture({ response: () => ++calls === 1
    ? new Promise(resolve => { release = resolve; }) : Promise.resolve({ data: [] }) });
  app.render();
  app.session.userId = id(2);
  await app.ready();
  assert.equal(app.reads[0].signal.aborted, true);
  release({ data: [refund(11)] });
  await flush();
  assert.match(strings(app.render()), /No unresolved money request exceptions/);
  assert.equal(nodes(app.render()).filter(node => node.type === 'Card').length, 0);
});
