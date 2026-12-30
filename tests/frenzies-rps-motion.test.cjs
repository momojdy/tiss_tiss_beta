'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const folder = require('node:path').resolve(__dirname, '../src/features/frenzies/rps');
const api = {};
require('node:vm').runInNewContext(ts.transpileModule(fs.readFileSync(folder+'/motion.ts','utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, {exports:api});
const {beats, frameFor, steps} = api;
const moves = ['rock','paper','scissors'];

test('three progressively stronger shakes start from fists', () => {
  assert.deepEqual(Array.from(beats,b=>b.count), ['3','2','1']);
  let previous=0;
  for (const {peak} of beats) {
    assert.ok(peak > previous);
    previous=peak;
  }
  for (const move of moves) assert.equal(frameFor(move,0),0);
});

test('rock stays closed while paper and scissors unfold and close again', () => {
  assert.equal(steps,12);
  for (const [i,move] of moves.entries()) {
    for(let step=0;step<=steps;step++) {
      assert.equal(frameFor(move,step),i===0 || !step ? 0 : 12*(i-1)+step);
      assert.equal(frameFor(null,step),0);
    }
  }
});

test('all nine pairs can reveal independently on the same clock', () => {
  const pairs = new Set();
  for(const player of moves) for(const cpu of moves){
    pairs.add(frameFor(player,steps)+','+frameFor(cpu,steps));
  }
  assert.equal(pairs.size,9);
});
