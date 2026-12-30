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
const {sampleMotion, frameFor, revealDuration, returnDuration} = api;
const moves = ['rock','paper','scissors'];

test('three distinct pumps keep both hands in fists until reveal', () => {
  let previous = 0;
  for (let beat = 0; beat < 3; beat++) {
    let peak = 0;
    for (let i = 0; i < 390; i++) {
      const pose = sampleMotion(beat*390+i);
      assert.equal(pose.count, String(3-beat));
      peak = Math.max(peak, pose.travel);
      for (const move of moves) assert.equal(frameFor(move,pose.step),0);
    }
    assert.ok(peak > previous);
    previous = peak;
  }
});

test('rock stays closed while paper and scissors unfold and close again', () => {
  for (const [i,move] of moves.entries()) {
    const frames = (duration, back) => [...new Set(Array.from({length:duration+1},(_,ms) =>
      frameFor(move, sampleMotion(ms,back).step)))];
    const expected = i === 0 ? [0] : [0,...Array.from({length:12},(_,j)=>12*(i-1)+j+1)];
    assert.deepEqual(frames(revealDuration,false),expected);
    assert.deepEqual(frames(returnDuration,true),expected.reverse());
  }
  assert.equal(sampleMotion(revealDuration).travel,0);
  assert.equal(frameFor(null,12),0);
});

test('all nine pairs can reveal independently on the same clock', () => {
  const pairs = new Set();
  for(const player of moves) for(const cpu of moves){
    const {step}=sampleMotion(revealDuration);
    pairs.add(frameFor(player,step)+','+frameFor(cpu,step));
  }
  assert.equal(pairs.size,9);
});
