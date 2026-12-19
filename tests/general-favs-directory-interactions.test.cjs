const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const compiled=ts.transpileModule(fs.readFileSync('src/lib/generalFavsDirectoryState.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const moduleExports={};
new Function('exports',compiled)(moduleExports);
const {directoryDropdown,selectDirectoryShops,DIRECTORY_SELECTION_LIMIT,floatingShopMenuPosition}=moduleExports;
const row=(i,followed=true)=>({business_id:String(i),followed_at:followed?'2026-12-01':null});
const rows=Array.from({length:123},(_,i)=>row(i));

test('all-filters back can restore only the previously open inline dropdown',()=>{
 for(const menu of ['status','category','sort'])assert.equal(directoryDropdown(menu),menu);
 for(const menu of [null,'filters','more','group'])assert.equal(directoryDropdown(menu),null);
});
test('select all reads further pages without mutating preferences, capped by the atomic endpoint',async()=>{
 const offsets=[];
 const selected=await selectDirectoryShops(rows.slice(0,20),rows.length,DIRECTORY_SELECTION_LIMIT,async at=>{offsets.push(at);return rows.slice(at,at+20);},()=>true);
 assert.deepEqual(selected,rows.slice(0,DIRECTORY_SELECTION_LIMIT).map(x=>x.business_id));
 assert.equal(offsets[0],20);
 assert.equal(offsets.length,Math.ceil(DIRECTORY_SELECTION_LIMIT/20)-1);
});
test('select all excludes unfollowed shops and duplicate rows',async()=>{
 const selected=await selectDirectoryShops([row(1),row(2,false)],5,5,async at=>at===2?[row(1),row(3),row(4)]:[],()=>true);
 assert.deepEqual(selected,['1','3','4']);
});
test('select all discards a late response after query changes or navigation',async()=>{
 let current=true;
 assert.equal(await selectDirectoryShops(rows.slice(0,20),100,50,async at=>{current=false;return rows.slice(at,at+20);},()=>current),null);
});
test('select all returns only actual rows when a shop disappears during paging',async()=>{
 const selected=await selectDirectoryShops(rows.slice(0,20),100,50,async()=>[],()=>true);
 assert.equal(selected.length,20);
});

test('floating menu anchors beneath row dots using measured host coordinates',()=>{
 const host={x:10,y:60,width:390,height:750};
 const anchor={x:360,y:180,width:24,height:24};
 assert.deepEqual(floatingShopMenuPosition(anchor,host),{width:218,left:156,top:148});
});
test('floating menu flips above bottom rows and stays within a narrow viewport',()=>{
 const host={x:0,y:44,width:190,height:580};
 const anchor={x:165,y:560,width:24,height:24};
 const position=floatingShopMenuPosition(anchor,host);
 assert.equal(position.width,174);
 assert.equal(position.left,8);
 assert.equal(position.top,420);
});
