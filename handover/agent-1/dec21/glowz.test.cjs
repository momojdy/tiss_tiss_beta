const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join,resolve}=require('node:path');
const root=resolve(process.argv[2]);
const ts=require(join(root,'node_modules/typescript'));
const [a,b]=readFileSync(0,'utf8').trim().split('\n');
for(const user of [a,b]) assert.match(user,/^[0-9a-f-]{36}$/);
assert.notEqual(a,b);
const read=file=>readFileSync(join(root,file),'utf8');
const app=read('App.tsx');
assert.ok(app.includes("authenticated && appMode === 'buyer' ? shoppingOwner?.userId : undefined"));
assert.ok(app.includes("<GlowzEntry key={glowzOwner ? shoppingOwner?.key : 'guest'} storage={glowzStorage}"));
const api={};
new Function('exports',ts.transpile(read('src/util/Glowz/storage.ts'),{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
}))(api);
const {createMemoryStorage,createGlowzAccountStorage:scope,STATE_KEY,THEME_KEY}=api;
(async()=>{
 const disk=createMemoryStorage();
 await disk.setItem(STATE_KEY,'legacy-unowned');
 const first=scope(disk,a),second=scope(disk,b),guest=scope(disk);
 assert.equal(await first.getItem(STATE_KEY),null);
 await first.setItem(THEME_KEY,'dark');
 assert.equal(await second.getItem(THEME_KEY),null);
 let finish;
 const pending=new Promise(resolve=>{finish=resolve;}).then(()=>first.setItem(STATE_KEY,'first-late'));
 await second.setItem(STATE_KEY,'second');
 finish();await pending;
 assert.equal(await scope(disk,a).getItem(STATE_KEY),'first-late');
 assert.equal(await scope(disk,b).getItem(STATE_KEY),'second');
 await guest.setItem(STATE_KEY,'temporary');
 assert.equal(await scope(disk).getItem(STATE_KEY),null);
 await second.removeItem(STATE_KEY);
 assert.equal(await first.getItem(STATE_KEY),'first-late');
 assert.equal(await disk.getItem(STATE_KEY),'legacy-unowned');
 assert.equal(await second.getItem(STATE_KEY),null);
 console.log('PASS two isolated GoTrue accounts, scoped state and theme, guest isolation, delayed write, removal and legacy preservation');
})().catch(()=>{console.error('Glowz isolation failed');process.exitCode=1;});
