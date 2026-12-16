const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const phoneModule={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/verifiedPhone.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,{exports:phoneModule.exports});
const {hasVerifiedPhone}=phoneModule.exports;
function extract(file,name,context){const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),99,true,ts.ScriptKind.TSX);let declaration;function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(source)===name)declaration='const '+node.getText(source)+';';ts.forEachChild(node,visit);}visit(source);assert.ok(declaration,name);const module={exports:{}};vm.runInNewContext(ts.transpileModule(declaration+'\nmodule.exports='+name,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,Error,Date,...context});return module.exports;}
function fixture({courier=false,buyer=true,business=false,phoneConfirmed=true}={}){const events=[],authEpoch={current:0},profileReads=[];const context={authEpoch,hasVerifiedPhone,setPhoneGate:value=>events.push(['phoneGate',value?.userId??null,value?.mode??null]),withAuthRequestTimeout:promise=>Promise.resolve(promise),supabase:{auth:{getUser:async()=>({data:{user:{id:'verified-user',phone:'17875550123',phone_confirmed_at:phoneConfirmed?'2026-12-16T00:00:00Z':null}},error:null})},from:table=>{profileReads.push(table);const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:courier?{courier_id:'verified-user'}:null,error:null})};return q;},rpc:async()=>({data:{buyer,business},error:null})},setShoppingOwner:value=>events.push(['shoppingOwner',value]),setBuyerScreen:value=>events.push(['screen',value]),setAppMode:value=>events.push(['mode',value]),setAuthenticated:value=>events.push(['authenticated',value]),setScreen(){},signOutAccount:async()=>events.push(['signout'])};return{context,events,profileReads,run:()=>extract('App.tsx','routeAuthenticatedUser',context)};}
test('Buyer and B&P 2P route only through the registered server account mode',async()=>{for(const [mode,options,destination]of [['buyer',{buyer:true},'buyer'],['business',{business:true},'vendor']]){const f=fixture(options);await f.run()(mode);assert.ok(f.events.some(e=>e[0]==='mode'&&e[1]===destination));assert.deepEqual(f.profileReads,['goodies_courier_roster']);}});
test('a Buyer account cannot enter the vendor dashboard without Business mode',async()=>{const f=fixture();await assert.rejects(f.run()('business'),/not registered/);assert.ok(f.events.some(e=>e[0]==='signout'));assert.ok(!f.events.some(e=>e[0]==='authenticated'));});
test('only an approved courier roster response routes to the courier dashboard',async()=>{const f=fixture({courier:true,buyer:false});await f.run()('buyer');assert.ok(f.events.some(e=>e[0]==='mode'&&e[1]==='courier'));assert.ok(!f.profileReads.includes('profiles'));});
test('logout while access RPC is in flight cannot reopen a dashboard',async()=>{const f=fixture();let release;f.context.supabase.rpc=()=>new Promise(done=>release=done);const pending=f.run()('buyer');await new Promise(setImmediate);f.context.authEpoch.current++;release({data:{buyer:true},error:null});await assert.rejects(pending,/session changed/);assert.ok(!f.events.some(e=>e[0]==='authenticated'));});
test('a failed courier access lookup fails closed',async()=>{const f=fixture();f.context.supabase.from=()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({error:{code:'42P01'}})};return q;};await assert.rejects(f.run()('buyer'));assert.equal(f.events.length,0);});

test('shopping-country owner is bound only after verified account admission',async()=>{const f=fixture();await f.run()('buyer');const owner=f.events.find(e=>e[0]==='shoppingOwner')[1];assert.equal(owner.userId,'verified-user');assert.equal(owner.key,'verified-user:0');const denied=fixture();await assert.rejects(denied.run()('business'));assert.ok(!denied.events.some(e=>e[0]==='shoppingOwner'));const courier=fixture({courier:true});await courier.run()('buyer');assert.deepEqual(courier.events.find(e=>e[0]==='shoppingOwner'),['shoppingOwner',null]);});

test('a number without Auth confirmation cannot enter the app',async()=>{
  for(const mode of ['buyer','business']){
    const f=fixture({courier:true,business:true,phoneConfirmed:false});
    await f.run()(mode);
    assert.deepEqual(f.events,[['authenticated',false],['shoppingOwner',null],['screen','home'],['phoneGate','verified-user',mode]]);
    assert.deepEqual(f.profileReads,[]);
  }
});
