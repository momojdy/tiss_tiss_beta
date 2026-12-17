const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root,'package.json'))('typescript');
const file = path.join(root,'src/features/admin/screens/people/PermissionsPanels.tsx');
const source = ts.createSourceFile(file, fs.readFileSync(file,'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const body = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'RequestsBody');
assert(body);
const transpiled = ts.transpileModule(body.getText() + '\nmodule.exports = RequestsBody;', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const render = (userId, requests, opened) => {
  const module = { exports: {} };
  const jsx = (type, props) => ({type, props});
  const names = {
    module, exports: module.exports, require: () => ({jsx, jsxs:jsx}), session:{userId},
    REQUESTS: requests, useOpen: () => (...args) => opened.push(args),
    ui:{pq:'', rqf:'Pending'}, Section:'Section', Txt:'Txt', View:'View', Chips:'Chips',
    ListRows:'ListRows', StatusPill:'StatusPill', Chev:'Chev', REQUEST_FILTERS:[], REQ_TONE:{},
    requestLabel: () => 'permission review',
  };
  new Function(...Object.keys(names), transpiled)(...Object.values(names));
  return module.exports();
};

test('signed-in staff see explicit unavailable state without reading or opening prototype requests', () => {
  const opened = [];
  const requests = { filter() { throw Error('Signed-in prototype read'); } };
  const result = render('synthetic-staff', requests, opened);
  assert.equal(result.type,'Section');
  assert.match(result.props.children.props.children,/staff request queue is unavailable/);
  assert.deepEqual(opened,[]);
});

test('signed-out prototype keeps the existing request drawer entry and ID', () => {
  const opened = [];
  const result = render(null, [{ id:'synthetic-preview-request',st:'Pending', by:'Preview actor' }], opened);
  const rows = result.props.children[1].props.rows;
  assert.equal(rows.length,1);
  rows[0].onPress();
  assert.deepEqual(opened,[['req','synthetic-preview-request']]);
});
