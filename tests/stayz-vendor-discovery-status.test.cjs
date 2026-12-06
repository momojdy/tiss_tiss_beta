const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');

const file = join(__dirname, '../src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx');
const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
const feature = ast.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === 'FeaturePage');
const tags = new Set();
function visit(node) {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
  ts.forEachChild(node, visit);
}
visit(feature);
const compiled = ts.transpileModule('module.exports = ' + feature.getText(ast).replace(/^export /, ''), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;

function renderFeature({ payload, businessId = 'business', userId = 'vendor' }) {
  const calls = [], loaders = [], module = { exports: {} };
  const app = { biz: { id: businessId }, userId, meta: { feats: [{ feature: 'stayz' }] }, tick: 0 };
  vm.runInNewContext(compiled, {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])),
    module, React,
    canManageStayzProperty: () => true,
    useApp: () => app, useS: () => ({}), useTheme: () => ({}), useArg: () => ({ k: 'stayz' }), useAct: () => ({}),
    useState: initial => [initial, () => {}],
    useQ: load => {
      const i = loaders.push(load);
      return { d: i === 3 ? payload : [] };
    },
    FX: { FM: { stayz: { name: 'Stayz', flow: ['Requested', 'Completed'] } } },
    rpc: async (name, args) => { calls.push([name, args.p_business]); return payload.properties; },
  });
  const view = module.exports();
  return { view, calls, load: loaders[2] };
}

function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  return element && typeof element === 'object' ? [element, ...nodes(element.props?.children)] : [];
}

const properties = [{ id: 'property', title: 'Fixture stay', status: 'published', country_code: 'HT', source_eligible: true }];
const payload = { businessId: 'business', userId: 'vendor', properties };
const rows = view => nodes(view).filter(element => element.type === 'StayzDiscoveryRow');

test('the Stayz feature page reads merchant status through the scoped RPC and renders the real listing', async () => {
  const feature = renderFeature({ payload });
  await feature.load();
  assert.deepEqual(feature.calls, [['wantiss_stayz_merchant_discovery_status_v1', 'business']]);
  assert.equal(rows(feature.view)[0]?.props.listing.country_code, 'HT');
  assert.equal(nodes(feature.view).some(element => element.type === 'ListingRow'), false);
});

test('previous Stayz rows cannot render under another user or business', () => {
  assert.equal(rows(renderFeature({ payload, userId: 'different vendor' }).view).length, 0);
  assert.equal(rows(renderFeature({ payload, businessId: 'another business' }).view).length, 0);
});

test('the real wizard writes drafts and review submissions to the same Stayz record', async () => {
  const file = join(__dirname, '../src/screens/businessSpace/BusinessSpaceShared.tsx');
  const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const wizard = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'ListingWizard');
  const declaration = wizard.body.statements.flatMap(node =>
    ts.isVariableStatement(node) ? Array.from(node.declarationList.declarations) : []
  ).find(node => node.name.getText(ast) === 'saveStayz');
  const compiled = ts.transpileModule('module.exports = ' + declaration.initializer.getText(ast), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const module = { exports: {} }, calls = [], fields = { title: 'Property', ptype: 'House' };
  const stayzRef = { current: null };
  let failFirst = true;
  const rpc = async (name, args) => {
    calls.push({ name, args });
    if (failFirst) {
      failFirst = false;
      throw new Error('Reply lost');
    }
    return { id: 'listing', version: 'v' + calls.length, status: args.p_submit ? 'in_review' : 'draft' };
  };
  vm.runInNewContext(compiled, {
    module, stayzRef, v: fields, FX: { titleOf: (_feature, value) => value.title }, fe: {},
    firstStayzDraft: {}, biz: { id: 'business' }, key: { current: 'request' },
    setId() {}, setStatus() {}, rpc,
  });
  const save = module.exports;
  await assert.rejects(save(), /Reply lost/);
  fields.title = 'Edited after reply was lost';
  assert.equal(await save(), 'listing');
  await save(true);
  assert.ok(calls.every(call => call.name === 'wantiss_stayz_vendor_save_v1'));
  assert.equal(calls[0].args.p_listing, null);
  assert.equal(calls[1].args.p_listing, null);
  assert.equal(calls[0].args.p_request, calls[1].args.p_request);
  assert.equal(calls[2].args.p_listing, 'listing');
  assert.equal(calls[2].args.p_fields.title, 'Edited after reply was lost');
  assert.equal(calls[3].args.p_listing, 'listing');
  assert.equal(calls[3].args.p_version, 'v3');
  assert.equal(calls[3].args.p_submit, true);
});
