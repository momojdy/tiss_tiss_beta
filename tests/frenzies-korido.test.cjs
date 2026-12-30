const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const api={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/frenzies/korido/walls.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:api});
const {snap,orient,rotate,legalWall}=api;
test('all 64 junctions snap, rotate and mirror for either player',()=>{
  for(const grid of [248,342.9,452]){
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      const code=100+y*9+x;
      assert.equal(snap((x+1.3)*grid/9,(y+.7)*grid/9,grid,false),code);
      assert.equal(snap((x+1)*grid/9,(y+1)*grid/9,grid,true),rotate(code));
      assert.equal(orient(code,2),100+(7-y)*9+7-x);
      assert.equal(orient(orient(rotate(code),2),2),code+100);
      assert.equal(rotate(rotate(code)),code);
    }
    assert.equal(snap(-1,40,grid,false),null);
    assert.equal(snap(20,grid+1,grid,true),null);
  }
});
test('preview rejects occupied, crossed, overlapping, out-of-bounds and sealed routes',()=>{
  for(const code of [103,203,102,104,108,171])assert.equal(legalWall([76,4],[103],code),false);
  assert.equal(legalWall([76,4],[103],105),true);
  assert.equal(legalWall([72,8],[264],163),false);
  assert.equal(legalWall([72,8],[orient(264,2)],orient(163,2)),false);
  assert.equal(legalWall([72,8],[264],161),true);
});
