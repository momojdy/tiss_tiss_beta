const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function extract(file,name,context){const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),99,true,ts.ScriptKind.TSX);let declaration;function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(source)===name)declaration='const '+node.getText(source)+';';ts.forEachChild(node,visit);}visit(source);assert.ok(declaration,name);const module={exports:{}};vm.runInNewContext(ts.transpileModule(declaration+'\nmodule.exports='+name,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,Error,Date,...context});return module.exports;}
function fixture({courier=false,buyer=true,business=false,userId='verified-user',phone,contactNumber}={}){const events=[],authEpoch={current:0},profileReads=[];const context={authEpoch,withAuthRequestTimeout:promise=>Promise.resolve(promise),supabase:{auth:{getUser:async()=>({data:{user:{id:userId,phone,phone_confirmed_at:null,user_metadata:{phone_number:contactNumber}}},error:null})},from:table=>{profileReads.push(table);const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:courier?{courier_id:userId}:null,error:null})};return q;},rpc:async()=>({data:{buyer,business},error:null})},setShoppingOwner:value=>events.push(['shoppingOwner',value]),setBuyerScreen:value=>events.push(['screen',value]),setAppMode:value=>events.push(['mode',value]),setAuthenticated:value=>events.push(['authenticated',value]),setScreen(){},signOutAccount:async()=>events.push(['signout'])};return{context,events,profileReads,run:()=>extract('App.tsx','routeAuthenticatedUser',context)};}
test('Buyer and B&P 2P route only through the registered server account mode',async()=>{for(const [mode,options,destination]of [['buyer',{buyer:true},'buyer'],['business',{business:true},'vendor']]){const f=fixture(options);await f.run()(mode);assert.ok(f.events.some(e=>e[0]==='mode'&&e[1]===destination));assert.deepEqual(f.profileReads,['goodies_courier_roster']);}});
test('a Buyer account cannot enter the vendor dashboard without Business mode',async()=>{const f=fixture();await assert.rejects(f.run()('business'),/not registered/);assert.ok(f.events.some(e=>e[0]==='signout'));assert.ok(!f.events.some(e=>e[0]==='authenticated'));});
test('only an approved courier roster response routes to the courier dashboard',async()=>{const f=fixture({courier:true,buyer:false});await f.run()('buyer');assert.ok(f.events.some(e=>e[0]==='mode'&&e[1]==='courier'));assert.ok(!f.profileReads.includes('profiles'));});
test('logout while access RPC is in flight cannot reopen a dashboard',async()=>{const f=fixture();let release;f.context.supabase.rpc=()=>new Promise(done=>release=done);const pending=f.run()('buyer');await new Promise(setImmediate);f.context.authEpoch.current++;release({data:{buyer:true},error:null});await assert.rejects(pending,/session changed/);assert.ok(!f.events.some(e=>e[0]==='authenticated'));});
test('a failed courier access lookup fails closed',async()=>{const f=fixture();f.context.supabase.from=()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({error:{code:'42P01'}})};return q;};await assert.rejects(f.run()('buyer'));assert.equal(f.events.length,0);});

test('shopping-country owner is bound only after verified account admission',async()=>{const f=fixture();await f.run()('buyer');const owner=f.events.find(e=>e[0]==='shoppingOwner')[1];assert.equal(owner.userId,'verified-user');assert.equal(owner.key,'verified-user:0');const denied=fixture();await assert.rejects(denied.run()('business'));assert.ok(!denied.events.some(e=>e[0]==='shoppingOwner'));const courier=fixture({courier:true});await courier.run()('buyer');assert.deepEqual(courier.events.find(e=>e[0]==='shoppingOwner'),['shoppingOwner',null]);});

test('email accounts with a shared contact number can sign in before phone verification is enabled',async()=>{
  const contactNumber='17875550123';
  for(const [mode,options,destination] of [
    ['buyer',{userId:'first-test-account',phone:contactNumber},'buyer'],
    ['business',{userId:'second-test-account',business:true},'vendor'],
  ]){
    const account=fixture({...options,contactNumber});
    await account.run()(mode);
    assert.deepEqual(account.events.find(event=>event[0]==='mode'),['mode',destination]);
    assert.deepEqual(account.events.find(event=>event[0]==='authenticated'),['authenticated',true]);
    assert.equal(account.events.find(event=>event[0]==='shoppingOwner')[1].userId,options.userId);
  }
});

function rememberedFixture() {
  const module = { exports: {} };
  const source = fs.readFileSync('src/auth/rememberedSession.ts', 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022 } }).outputText, { module, exports: module.exports, require, TextDecoder });
  const memory = new Map();
  const storage = {
    getItem: async k => memory.get(k), setItem: async (k,v) => memory.set(k,v),
    removeItem: async k => memory.delete(k),
  };
  const session = (id, rotation) => ({ user: { id: 'verified-user' },
    access_token: 'header.' + Buffer.from(JSON.stringify({session_id:id,rotation})).toString('base64url') + '.synthetic' });
  return { ...module.exports, storage, memory, session };
}

test('a completed native login survives cold launch and token refresh, never another session or logout', async () => {
  const f = rememberedFixture();
  const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const original = f.session(id, 1);
  assert.equal(await f.rememberedMode(f.storage, original), null);
  assert.equal(f.sessionId(original), id);
  for (const mode of ['buyer', 'business']) {
    await f.rememberLogin(f.storage, id, mode);
    assert.deepEqual(JSON.parse([...f.memory.values()][0]), {id, mode});
    assert.equal(await rememberedFixture().rememberedMode(f.storage, f.session(id, 2)), mode);
    assert.equal(await f.rememberedMode(f.storage, f.session(id.replace('a', 'b'), 1)), null);
    assert.equal(await f.rememberedMode(f.storage, {access_token:'invalid'}), null);
    await f.forgetLogin(f.storage);
    assert.equal(await f.rememberedMode(f.storage, original), null);
  }
});

test('restoring a saved session still requires matching identity and current server approval', async () => {
  for (const mode of ['buyer', 'business']) {
    const approved = fixture({business:true});
    await approved.run()(mode, 'verified-user');
    assert.ok(approved.events.some(([k,v]) => k === 'authenticated' && v));
    const wrong = fixture({business:true});
    await assert.rejects(wrong.run()(mode, 'different-user'));
    assert.equal(wrong.events.length, 0);
    const denied = fixture({buyer:false});
    await assert.rejects(denied.run()(mode, 'verified-user'));
    assert.equal(denied.events.length, 0);
  }
});

test('cold startup restores a completed login only after verification and skips recovery links', async () => {
  const f = fixture({business:true});
  const saved = rememberedFixture();
  const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const session = saved.session(id, 1);
  const ctx = { ...f.context, ...saved, mounted: true, Platform: {OS:'android'},
    INTERNAL_GOODIES_PREVIEW_MODE:false, AsyncStorage:saved.storage,
    Linking: {getInitialURL: async () => null}, routeAuthenticatedUser: f.run() };
  ctx.supabase.auth.getSession = async () => ({data:{session}});
  const restore = () => extract('App.tsx','restore',ctx)();
  await restore();
  assert.equal(f.events.length,0);
  await saved.rememberLogin(saved.storage,id,'business');
  ctx.Linking.getInitialURL = async () => 'wantiss://reset-password?code=test';
  await restore();
  assert.equal(f.events.length,0);
  ctx.Linking.getInitialURL = async () => null;
  await restore();
  assert.ok(f.events.some(([k,v]) => k === 'mode' && v === 'vendor'));
  assert.ok(f.events.some(([k,v]) => k === 'authenticated' && v));
  f.events.length = 0;
  ctx.supabase.auth.getUser = async () => ({data:{user:null},error:new Error('revoked')});
  await assert.rejects(restore(), /revoked/);
  assert.equal(f.events.length,0);
});
