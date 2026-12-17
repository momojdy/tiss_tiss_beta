const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const filename = path.join(process.env.WANTISS_ADMIN_ROOT,'tests/backend/feature-palettes.cjs');
const patch = readFileSync(path.resolve(__dirname,'..','palette-publication-conflict.unversioned.sql'),'utf8');
let source = readFileSync(filename,'utf8');
for (const [oldText,newText] of [
  ['await db.exec(candidate);','await db.exec(candidate);\n    await db.exec(patch);'],
  ["error.code === '40001'","error.code === 'PT409'"],
]) {
  assert.equal(source.split(oldText).length,2,'Expected exact fixture context');
  source = source.replace(oldText,newText);
}
// Keep the fixture and PGlite in one JS realm for its strict row comparisons.
const execute = new Function('require', '__dirname', 'patch', source);
execute(name => {
  if (name === '@electric-sql/pglite') return require(process.env.WANTISS_PGLITE);
  return require(name);
}, path.dirname(filename), patch);
