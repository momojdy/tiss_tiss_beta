'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const source = read('src/features/frenzies/copy.ts');
const api = {};
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
require('node:vm').runInNewContext(js + '\nexports.rows = copy;', {exports: api});
const locales = ['fr', 'ht', 'es', 'zh-Hans'];
const placeholders = text => (text.match(/\{\w+\}/g) ?? []).sort();

test('every Frenzies message has four translations with identical placeholders', () => {
  for (const [key, row] of Object.entries(api.rows)) {
    assert.equal(row.length, locales.length);
    assert.equal(api.getFrenziesCopy('en').tr(key), key);
    for (const [i, locale] of locales.entries()) {
      assert.ok(row[i].trim(), key);
      assert.deepEqual(placeholders(row[i]), placeholders(key), locale + ' ' + key);
      assert.equal(api.getFrenziesCopy(locale).tr(key), row[i]);
    }
  }
});

test('active screens use the feature preference and all literal translation keys exist', () => {
  const {screens} = JSON.parse(read('docs/frenzies/ORIGINAL_DESIGN_RESTORED.json'));
  const files = screens.map(name => 'src/screens/Frenzies/' + name + '.tsx');
  files.push('src/features/frenzies/rps/RpsLobby.tsx', 'src/components/frenzies/HeroBanner.tsx', 'src/components/frenzies/FrenziesHeader.tsx');
  for (const file of files) {
    const code = read(file);
    assert.match(code, /useFrenziesCopy\(\)/);
    if (!file.endsWith('HeroBanner.tsx')) assert.match(code, /useFrenziesTheme\(\)/);
    const walk = node => {
      if (ts.isCallExpression(node) && node.expression.text === 'tr' && ts.isStringLiteral(node.arguments[0])) {
        const key = node.arguments[0].text;
        assert.ok(Object.hasOwn(api.rows, key), file + ' ' + key);
      }
      if (ts.isJsxText(node) && node.text.trim()) {
        assert.match(node.text.trim(), /^(?:VS|5|MC|NC||G|P)$/, file + ' untranslated text');
      }
      ts.forEachChild(node, walk);
    };
    walk(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true));
  }
});

test('preserve player input, monetary precision, singulars and all three moves', () => {
  const {tr, usd, shields} = api.getFrenziesCopy('fr');
  assert.equal(tr('{name} challenged you', {name:'Rock $& {name}'}), 'Rock $& {name} vous défie');
  assert.equal(usd(3.99), '3,99 $');
  assert.equal(usd(1, 2), '1,00 $');
  assert.equal(shields(1), '1 bouclier');
  assert.equal(shields(5), '5 boucliers');
  for (const locale of locales) {
    const copy = api.getFrenziesCopy(locale);
    const moves = ['Rock', 'Paper', 'Scissors'];
    const translated = moves.map(move => copy.tr(move));
    assert.equal(new Set(translated).size, 3);
    assert.ok(translated.every(word => !moves.includes(word)));
    assert.equal(copy.tr('Koridò'), 'Koridò');
    assert.equal(copy.tr('Load Lock Ship'), 'Load Lock Ship');
    assert.match(copy.tr('32 players'), /32/);
  }
});
