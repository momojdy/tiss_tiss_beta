const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const api={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/frenzies/rps/practice.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:api});
test('virtual stake accepts localized decimals without rounding invalid amounts',()=>{
  for(const s of ['','0','-1','0.001','1e2','1,2.3','Infinity','9999999999999999'])assert.equal(api.practiceStake(s),0);
  assert.equal(api.practiceStake('2,50'),250);
  assert.equal(api.practiceStake('0.1'),10);
  assert.equal(api.practiceStake('1.15'),115);
});
test('practice uses equal stakes and no fee',()=>{
  for(const [result,change] of Object.entries({win:250,loss:-250,tie:0,forfeit:-250}))assert.equal(api.practiceChange(result,250),change);
});
