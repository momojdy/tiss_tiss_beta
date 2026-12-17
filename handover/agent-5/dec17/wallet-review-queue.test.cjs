const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const { outputText } = ts.transpileModule(readFileSync(path.join(root,
  'src/features/admin/screens/people/WalletReviews.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const id = number => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');
const member = id(401), reviewer = id(404), reviewId = id(460);
const withdrawal = { review_id: reviewId, member_id: member,
  submitted_at: '2026-12-17T12:00:00Z', document_path: `${member}/${reviewId}/source-of-funds` };
const identity = { case_id: id(461), member_id: member, legal_name: 'Synthetic member',
  submitted_at: withdrawal.submitted_at, files: [`${member}/${id(461)}/government-id-front`] };
const flush = () => new Promise(resolve => setImmediate(resolve));
const jsx = (type, props, key) => ({ type, props, key });
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const button = (tree, title) => nodes(tree).find(node => node.type === 'OutlineBtn' && node.props.children === title);
const display = tree => nodes(tree).filter(node => node.type === 'Txt').map(node => node.props.children).flat().join(' ');

function fixture({ owner = reviewer, allowed = true, aal = 'aal2', result, getUrl, decision } = {}) {
  let active, queue, form;
  const shell = { hooks: [] };
  const session = { userId: owner };
  const calls = [], urls = [], toasts = [], lists = [];
  const hook = () => {
    const part = active, index = part.cursor++;
    return part.hooks[index] ??= {};
  };
  const effect = (run, dependencies) => {
    const cell = hook();
    if (cell.dependencies?.every((prior, index) => prior === dependencies[index])) return;
    cell.dependencies = dependencies;
    active.effects.push(() => { cell.cleanup?.(); cell.cleanup = run(); });
  };
  const useState = initial => {
    const cell = hook();
    if (!Object.hasOwn(cell, 'value')) cell.value = initial;
    return [cell.value, next => { cell.value = typeof next === 'function' ? next(cell.value) : next; }];
  };
  const renderPart = (part, render, props) => {
    active = part;
    part.cursor = 0;
    part.effects = [];
    const tree = render(props);
    for (const run of part.effects) run();
    return tree;
  };
  const supabase = {
    auth: { mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: aal } }) } },
    rpc(name, args) {
      if (name.startsWith('list_')) {
        lists.push(name);
        return { abortSignal: () => result ? result(name) : Promise.resolve({ data: [name.includes('identity') ? identity : withdrawal] }) };
      }
      calls.push({ name, args });
      return decision ? decision() : Promise.resolve({ error: null });
    },
    storage: { from(bucket) { return { createSignedUrl(object, seconds) {
      urls.push({ bucket, object, seconds });
      return getUrl ? getUrl() : Promise.resolve({ data: { signedUrl: 'https://example.test/synthetic' } });
    } }; } },
  };
  const permission = (name, level) => Boolean(session.userId && allowed && name === 'wallet.kyc.review' && level === 'manage');
  const imports = {
    'react': { useState, useEffect: effect, useLayoutEffect: effect, useRef: initial => { const cell = hook(); return cell.ref ??= { current: initial }; } },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': { Linking: { openURL: async url => calls.push(url) }, TextInput: 'TextInput', View: 'View' },
    'react-native-qrcode-svg': 'QRCode', '../../lib/supabase': { supabase },
    '../../state/access': { session, hasServerPermission: permission }, '../../state/db': { useDb() {} },
    '../../ui/Card': { Card: 'Card', Section: 'Section' }, '../../ui/Controls': { OutlineBtn: 'OutlineBtn', SelectMenu: 'SelectMenu' },
    '../../ui/FormSheet': { useForm: () => config => { form = config; } }, '../../ui/Toast': { useToast: () => value => toasts.push(value) },
    '../../ui/Txt': { Txt: 'Txt' },
  };
  const module = { exports: {} };
  new Function('require', 'exports', outputText)(name => imports[name], module.exports);
  const views = () => {
    const outer = renderPart(shell, module.exports.WalletReviews);
    const inner = nodes(outer).find(node => typeof node.type === 'function');
    if (queue && queue.key !== inner?.key) {
      queue.hooks.forEach(cell => cell.cleanup?.());
      queue = null;
    }
    if (!inner) return outer;
    queue ??= { key: inner.key, hooks: [] };
    return [outer, renderPart(queue, inner.type, inner.props)];
  };
  const load = async () => { views(); await flush(); return views(); };
  return { views, load, session, calls, urls, toasts, lists, get form() { return form; },
    grant(value) { allowed = value; }, switchKind(value) { nodes(views()).find(node => node.type === 'SelectMenu').props.onChange(value); } };
}

test('the queue requires the current reviewer grant and an AAL2 session', async () => {
  const denied = fixture({ allowed: false });
  assert.equal(await denied.load(), null);
  assert.deepEqual(denied.lists, []);
  const aal1 = fixture({ aal: 'aal1' });
  assert.match(display(await aal1.load()), /Use your authenticator/);
  assert.deepEqual(aal1.lists, []);
});

test('empty, unavailable, and malformed data give distinct results without review actions', async () => {
  for (const [reply, message] of [
    [{ data: [] }, /No submitted reviews/],
    [{ error: { code: 'PGRST202' } }, /awaiting backend rollout/],
    [{ error: { code: '42883' } }, /awaiting backend rollout/],
    [{ data: [{ ...withdrawal, document_path: `${id(402)}/${reviewId}/source-of-funds` }] }, /Retry loading reviews/],
    [{ data: null }, /Retry loading reviews/],
  ]) {
    const app = fixture({ result: async () => reply });
    const rendered = await app.load();
    const retry = button(rendered, 'Retry loading reviews');
    assert.match(display(rendered) + (retry?.props.children ?? ''), message);
    assert.equal(button(rendered, 'Approve'), undefined);
  }
});

test('withdrawal approval names the policy-backed tier and sends only the exact reviewed record', async () => {
  let complete;
  const app = fixture({ decision: () => new Promise(resolve => { complete = resolve; }) });
  const rendered = await app.load();
  button(rendered, 'Approve').props.onPress();
  assert.match(app.form.sub, /current Wallet policy determines the limit/);
  assert.doesNotMatch(app.form.sub, /500,000/);
  const submitted = app.form.onSubmit('confirm', { reference: 'Synthetic review reference' });
  assert.match(await app.form.onSubmit('confirm', { reference: 'Duplicate review' }), /already being submitted/);
  assert.deepEqual(app.calls, [{ name: 'decide_wallet_withdrawal_review', args: { p_review: reviewId,
    p_decision: 'approved', p_reference: 'Synthetic review reference' } }]);
  complete({});
  await submitted;
  assert.deepEqual(app.toasts, ['Review approved.']);
});

test('selecting another queue clears the old rows and invalidates their forms and signed URLs', async () => {
  let release;
  const app = fixture({ getUrl: () => new Promise(resolve => { release = resolve; }) });
  const withdrawalQueue = await app.load();
  button(withdrawalQueue, 'Open proof of source of funds').props.onPress();
  button(withdrawalQueue, 'Approve').props.onPress();
  app.switchKind('Identity');
  assert(!button(app.views(), 'Open proof of source of funds'));
  release({ data: { signedUrl: 'https://example.test/old-queue' } });
  const result = await app.form.onSubmit('confirm', { reference: 'Synthetic stale form' });
  assert.match(result, /Review access changed/);
  assert.deepEqual(app.calls, []);
  const identityQueue = await app.load();
  const openId = button(identityQueue, 'Open government-id-front');
  assert(openId);
  openId.props.onPress();
  release({ data: { signedUrl: 'https://example.test/new-queue' } });
  await flush();
  assert.deepEqual(app.urls.map(record => record.bucket), ['wallet-source-of-funds', 'wallet-identity-documents']);
  assert.deepEqual(app.calls, ['https://example.test/new-queue']);
});

test('revocation, reviewer changes and uncertain decisions cannot produce a false review success', async () => {
  for (const update of [app => app.grant(false), app => { app.session.userId = id(405); }]) {
    const app = fixture();
    button(await app.load(), 'Reject').props.onPress();
    update(app);
    assert.match(await app.form.onSubmit('confirm', { reference: 'Synthetic stale reviewer' }), /Review access changed/);
    assert.deepEqual(app.calls, []);
  }
  const app = fixture({ decision: async () => { throw Error('Synthetic transport failure'); } });
  button(await app.load(), 'Reject').props.onPress();
  assert.match(await app.form.onSubmit('confirm', { reference: 'Synthetic rejected response' }), /Reopen the request/);
  assert.deepEqual(app.toasts, []);
  assert.match(await app.form.onSubmit('confirm', { reference: 'Same form' }), /Review access changed/);
  assert(!button(app.views(), 'Reject'));
  await app.load();
  assert.equal(app.lists.length, 2);
});
