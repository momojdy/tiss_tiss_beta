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
