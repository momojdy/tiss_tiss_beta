const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const api={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/frenzies/ricochet/physics.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:api});
test('each placement snaps to a distinct slot and mirrors across both axes',()=>{
 for(let n=0;n<15;n++){
  const [x,y]=api.spot(n);
  assert.equal(api.nearest(x,y),n);
  assert.deepEqual([...api.opposite(n)],[300-x,400-y]);
 }
});
test('aim and power are bounded and the public guide stops short of a direct target',()=>{
 assert.equal(api.aim(150,0).angle,0);
 assert.equal(api.aim(300,389).angle,77);
 assert.equal(api.aim(0,389).angle,-77);
 assert.equal(api.aim(150,0).power,100);
 assert.equal(api.guide(0,15,0),'M150 390L150 230');
 assert.match(api.guide(40,80,0),/L294/);
});
