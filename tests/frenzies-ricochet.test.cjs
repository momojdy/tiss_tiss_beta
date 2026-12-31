const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const api={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/frenzies/ricochet/physics.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:api});
test('each legacy placement remains readable and mirrors across both axes',()=>{
 for(let n=0;n<15;n++){
  const [x,y]=api.spot(n);
  assert.equal(api.closest(x,y,[n]),0);
  assert.deepEqual([...api.opposite(n)],[300-x,400-y]);
 }
});
test('aim and power are bounded and the guide reaches the far rail',()=>{
 assert.equal(api.aim(150,0).angle,0);
 assert.equal(api.aim(300,389).angle,77);
 assert.equal(api.aim(0,389).angle,-77);
 assert.equal(api.aim(150,0).power,100);
 assert.equal(api.guide(0,15,0).line,'M150 390L150 6');
 assert.equal(api.guide(40,80,0).line,'M150 390L295 218L117 5');
});

test('free placement mirrors arbitrary points and protects the launcher and other diamonds',()=>{
 const point=api.placement(121,307,[0,4],0);
 assert.deepEqual([...api.spot(point)],[121,307]);
 assert.deepEqual([...api.opposite(point)],[179,93]);
 assert.equal(api.placement(122,307,[point,4],1),null);
 assert.equal(api.placement(150,381,[point],0),null);
 assert.equal(api.closest(70,300,[point]),-1);
 assert.deepEqual([...api.spot(api.placement(-5,500,[],0))],[16,382]);
});

test('steady aiming, cancel zone, and single hit replay',()=>{
 const last=[150,211];
 assert.equal(api.preview(151,211,last),last);
 assert.equal(api.preview(150,380,last),null);
 assert.deepEqual([...api.hitPoint(307122,[])],[178,93]);
 assert.equal(api.hitPoint(null,[]),null);
 assert.deepEqual([...api.hitPoint(-1,[[140,92,300]])],[140,92]);
});
