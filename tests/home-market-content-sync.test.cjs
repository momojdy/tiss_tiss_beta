const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const compile=file=>ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const model={exports:{}};new Function('module','exports',compile('src/lib/wantissHomeContent.ts'))(model,model.exports);
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
function published(id){const payload={popup_enabled:'true'};for(const [group,keys] of Object.entries(model.exports.HOME_MARKET_GROUPS)){payload[group+'_market_ids']=id;for(const key of keys)payload[key]='Reviewed '+key;}return {content:[{content_key:'wantiss.home',version:1,payload}],assets:[]};}
const tick=()=>new Promise(setImmediate);
function harness(){
 let locale='en';
 const states=[],effects=[],requests=[],intervals=new Set(),listeners=new Set(),timeouts=new Map();let si,ei,pending,timerId=0;
 const react={useState(v){const i=si++;if(!(i in states))states[i]=v;return[states[i],next=>states[i]=typeof next==='function'?next(states[i]):next]},useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})}};
 const app={currentState:'active',addEventListener(_event,fn){listeners.add(fn);return{remove(){listeners.delete(fn)}}}};
 const module={exports:{}};new Function('require','module','exports','setTimeout','clearTimeout','setInterval','clearInterval',compile('src/lib/useHomeContent.ts'))(name=>{
  if(name==='react')return react;if(name==='react-native')return{AppState:app};if(name==='./wantissHomeContent')return model.exports;
  if(name==='./wantissLanguage')return{useWantissLanguage:()=>({locale,t:value=>value})};
  if(name==='./wantissCms')return{fetchPublishedWantissContent:(_locale,signal)=>new Promise((resolve,reject)=>requests.push({locale:_locale,signal,resolve,reject}))};throw Error(name);
 },module,module.exports,fn=>{const id=++timerId;timeouts.set(id,fn);return id},id=>timeouts.delete(id),fn=>{intervals.add(fn);return fn},fn=>intervals.delete(fn));
 return {requests,timeouts,setLocale(value){locale=value;},render(scope='owner-a',id=a,offline=false){si=ei=0;pending=[];const value=module.exports.useHomeContent(scope,id,offline);pending.forEach(fn=>fn());return value},change(state){app.currentState=state;listeners.forEach(fn=>fn(state))},poll(){intervals.forEach(fn=>fn())},expire(){[...timeouts.values()].forEach(fn=>fn())},unmount(){effects.forEach(e=>e.cleanup?.())}};
}
test('market/account changes mask old placements and ignore out-of-order responses',async()=>{
 const h=harness();h.render();h.requests[0].resolve(published(a));await tick();assert.equal(h.render().eligibility.banner,true);
 h.change('active');assert.equal(h.render('owner-b',b).eligibility.banner,false);
 h.requests[1].resolve(published(a));await tick();assert.equal(h.render('owner-b',b).eligibility.banner,false);
 h.requests[2].resolve(published(b));await tick();assert.equal(h.render('owner-b',b).eligibility.banner,true);h.unmount();
});
test('timeout hides stale placements and releases the request for recovery even when transport ignores abort',async()=>{
 const h=harness();h.render();h.requests[0].resolve(published(a));await tick();assert.equal(h.render().eligibility.banner,true);
 h.poll();assert.ok(h.timeouts.size>0,'content refresh must have a deadline');h.expire();await tick();
 assert.equal(h.render().eligibility.banner,false);assert.equal(h.requests[1].signal.aborted,true);
 h.change('active');h.requests[2].resolve(published(a));await tick();assert.equal(h.render().eligibility.banner,true);h.unmount();
});
test('background and unmount cancel pending reads; background timers start no new requests',async()=>{
 const h=harness();h.render();h.change('background');assert.equal(h.requests[0].signal?.aborted,true);
 h.poll();assert.equal(h.requests.length,1);h.change('active');assert.equal(h.requests.length,2);h.unmount();assert.equal(h.requests[1].signal.aborted,true);
 h.requests[0].resolve(published(a));h.requests[1].resolve(published(a));await tick();assert.equal(h.render().eligibility.banner,false);
});

test('Home presentation distinguishes loading, success, error, retry and offline without stale promo data',async()=>{const h=harness();assert.equal(h.render().presentationStatus,'loading');h.requests[0].reject(Error('fixture'));await tick();let view=h.render();assert.equal(view.presentationStatus,'error');assert.equal(view.eligibility.banner,false);view.retryPresentation();h.render();assert.equal(h.requests.length,2);h.requests[1].resolve(published(a));await tick();assert.equal(h.render().presentationStatus,'ready');assert.equal(h.render().eligibility.banner,true);h.poll();assert.equal(h.render().presentationStatus,'refreshing');assert.equal(h.render('owner-a',a,true).eligibility.banner,false);assert.equal(h.requests[2].signal.aborted,true);h.requests[2].resolve(published(a));await tick();assert.equal(h.render('owner-a',a,true).eligibility.banner,false);h.render();assert.equal(h.requests.length,4);h.requests[3].resolve(published(a));await tick();assert.equal(h.render().eligibility.banner,true);h.unmount();});

test('2.7 latest published channel order survives temporary CMS failure and offline, but stale responses never override it',async()=>{const h=harness();h.render();const first=published(a);first.content[0].payload.channel_order='categories,live';h.requests[0].resolve(first);await tick();assert.equal(h.render().copy.channel_order,'categories,live');h.poll();h.requests[1].reject(Error('fixture'));await tick();assert.equal(h.render().copy.channel_order,'categories,live');assert.equal(h.render().eligibility.banner,false);h.poll();h.render('owner-a',a,true);const stale=published(a);stale.content[0].payload.channel_order='flash';h.requests[2].resolve(stale);await tick();assert.equal(h.render('owner-a',a,true).copy.channel_order,'categories,live');h.render();const next=published(a);next.content[0].version=2;next.content[0].payload.channel_order='forYou,flash';h.requests[3].resolve(next);await tick();assert.equal(h.render().copy.channel_order,'forYou,flash');h.unmount();});

test('localized Home copy cannot change English eligibility and missing translations fall back',async()=>{
 const h=harness();
 h.setLocale('fr');
 h.render();
 assert.equal(h.requests[0].locale,'en');
 const english=published(a);
 const payload=english.content[0].payload;
 payload.tab_for_you='For you';
 payload.tab_flash='Flash in English';
 h.requests[0].resolve(english);
 await tick();
 assert.equal(h.requests[1].locale,'fr');
 const translated=published(b);
 translated.content[0].locale='fr';
 translated.content[0].payload.tab_for_you='Pour vous';
 translated.content[0].payload.tab_flash=' ';
 h.requests[1].resolve(translated);
 await tick();
 const current=h.render();
 assert.equal(current.eligibility.banner,true);
 assert.equal(current.copy.tab_for_you,'Pour vous');
 assert.equal(current.copy.tab_flash,'Flash in English');
 h.setLocale('ht');
 const changing=h.render();
 assert.equal(changing.eligibility.banner,false);
 assert.notEqual(changing.copy.tab_for_you,'Pour vous');
 h.requests[2].resolve(english);
 await tick();
 h.requests[3].reject(Error('locale unavailable'));
 await tick();
 assert.equal(h.render().copy.tab_for_you,'For you');
 h.unmount();
});
