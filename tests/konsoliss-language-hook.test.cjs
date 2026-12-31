const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript');
function realtimeHarness(){
 const channels=new Map(),created=[],removed=[];
 return {created,removed,channel(topic){
  if(channels.has(topic))return channels.get(topic);
  const c={topic,subscribed:false,callbacks:[],on(_event,_filter,callback){if(this.subscribed)throw Error('cannot add postgres_changes callbacks after subscribe()');this.callbacks.push(callback);return this;},subscribe(){this.subscribed=true;return this;}};
  channels.set(topic,c);created.push(c);return c;
 },async removeChannel(c){removed.push(c);/* Model the async removal window: the channel stays discoverable until the next turn. */await new Promise(resolve=>setTimeout(resolve,5));if(channels.get(c.topic)===c)channels.delete(c.topic);}};
}
function languageHarness(realtime=realtimeHarness()){
 let languageListener,language,signals=[];
 let state,authListener,foreground,effect,interval,cleanupCount=0;const cache=new Map(),calls=[];let user='A',fail=false;const settings={A:'Français',B:'简体中文'};let pending=null;let published=null;
 const modules=new Map();function load(file){file=path.resolve(__dirname,'..',file);if(modules.has(file))return modules.get(file).exports;const m={exports:{}};modules.set(file,m);const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('require','module','exports','setInterval','clearInterval',js)(name=>{
  if(name==='react')return {useEffect:fn=>{effect=fn;},useRef:x=>({current:x}),useState:x=>{state=x;return [x,value=>{state=typeof value==='function'?value(state):value;}];}};
  if(name==='react-native')return {AppState:{currentState:'active',addEventListener:(_event,fn)=>{foreground=fn;return {remove:()=>{cleanupCount++;}};}}};
  if(name==='@react-native-async-storage/async-storage')return {__esModule:true,default:{getItem:async key=>cache.get(key)??null,setItem:async(key,value)=>{cache.set(key,value);}}};
  if(name.endsWith('/wantissLanguage'))return {wantissLanguageStore:{getSnapshot:()=>language,subscribe:fn=>{languageListener=fn;return ()=>{languageListener=null}}}};
  if(name.endsWith('/supabase'))return {supabase:{auth:{getUser:async()=>({data:{user:{id:user}},error:null}),onAuthStateChange:fn=>{authListener=fn;return {data:{subscription:{unsubscribe:()=>{cleanupCount++;}}}};}},from:()=>({select(){return this;},eq(_key,value){this.owner=value;return this;},async maybeSingle(){return {data:{language:settings[this.owner]},error:null};}}),channel:topic=>realtime.channel(topic),removeChannel:async channel=>{cleanupCount++;await realtime.removeChannel(channel);}}};
  if(name.endsWith('/wantissCms'))return {fetchPublishedWantissContent:async (locale,signal)=>{signals.push(signal);calls.push(locale);if(pending&&pending.locale===locale)return pending.promise;if(fail)throw Error('offline');if(published&&published.locale===locale)return {assets:[],content:[published]};return {assets:[],content:[{content_key:'konsoliss.content',locale,version:1,payload:{v:1,labels:{'home.brand':'Language '+locale}}}]};}};
  if(name.startsWith('.'))return load(path.relative(path.resolve(__dirname,'..'),path.resolve(path.dirname(file),name+'.ts')));
  throw Error(name);
 },m,m.exports,fn=>{interval=fn;return 1;},()=>{cleanupCount++;});return m.exports;}
 load('src/screens/Konsoliss/useKonsolissCopy.ts').useKonsolissHomepageContent();const cleanup=effect();
 return {signals,changeLanguage:(owner,locale)=>{language={owner,locale,ready:true,saving:false};settings[owner]=locale;languageListener?.()},mountAgain:()=>{load('src/screens/Konsoliss/useKonsolissCopy.ts').useKonsolissHomepageContent();return effect();},state:()=>state,calls,cache,foreground:()=>foreground('active'),refresh:()=>interval(),switchAccount:next=>{user=next;authListener('SIGNED_IN',{user:{id:user}});},publish:row=>{published=row;},offline:()=>{fail=true;},defer:locale=>{let resolve;const promise=new Promise(done=>{resolve=done;});pending={locale,promise};return data=>{pending=null;resolve(data);};},cleanup,cleanupCount:()=>cleanupCount};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,1));
test('homepage loads the account-selected locale and retains last verified public copy on refresh failure',async()=>{
 const hook=languageHarness();await tick();await tick();assert.equal(hook.state().locale,'fr');assert.equal(hook.state().copy['home.brand'],'Language fr');assert.deepEqual(hook.calls,['fr','en']);
 hook.offline();hook.foreground();await tick();assert.equal(hook.state().status,'unavailable');assert.equal(hook.state().copy['home.brand'],'Language fr');hook.cleanup();assert.equal(hook.cleanupCount(),4);
});
test('account switching immediately clears prior locale and ignores an older CMS response',async()=>{
 const hook=languageHarness();await tick();const finish=hook.defer('fr');hook.refresh();await tick();hook.switchAccount('B');assert.equal(hook.state().accountId,'B');assert.equal(hook.state().copy['home.brand'],'Konsoliss');await tick();await tick();assert.equal(hook.state().locale,'zh-Hans');
 finish({assets:[],content:[{content_key:'konsoliss.content',locale:'fr',version:99,payload:{v:1,labels:{'home.brand':'STALE'}}}]});await tick();assert.equal(hook.state().copy['home.brand'],'Language zh-Hans');hook.cleanup();
});

 test('consumer refresh receives a newly published reviewed CMS label; a draft and an invalid placeholder remain invisible',async()=>{
 const hook=languageHarness();await tick();await tick();const before=hook.state().copy['load.labelCreated'];const base={content_key:'konsoliss.content',locale:'fr',version:2,payload:{v:2,labels:{'load.labelCreated':'Étiquette validée','canvas.free':'Missing volume'},reviewed:['load.labelCreated','canvas.free'],images:{}}};hook.publish({...base,status:'draft'});hook.refresh();await tick();assert.equal(hook.state().copy['load.labelCreated'],before);hook.publish({...base,status:'published'});hook.refresh();await tick();assert.equal(hook.state().copy['load.labelCreated'],'Étiquette validée');assert.equal(hook.state().copy['canvas.free'],'{volume} CBM libres');assert.ok(JSON.parse(hook.cache.get('konsoliss.copy.fr')).copy['load.labelCreated']==='Étiquette validée');hook.cleanup();
 });

test('simultaneous home and warehouse CMS hooks and immediate remount never rebind subscribed topics',async()=>{
 const realtime=realtimeHarness();
 const home=languageHarness(realtime),warehouseCleanup=home.mountAgain();
 await tick();await tick();
 assert.equal(realtime.created.length,2);assert.notEqual(realtime.created[0].topic,realtime.created[1].topic);
 home.cleanup();
 const reopenedCleanup=home.mountAgain();
 await tick();await tick();
 assert.equal(realtime.created.length,3);assert.equal(new Set(realtime.created.map(c=>c.topic)).size,3);
 for(const ch of realtime.created){assert.equal(ch.subscribed,true);assert.equal(ch.callbacks.length,2);}
 const before=home.calls.length;realtime.created[0].callbacks.forEach(cb=>cb());await tick();
 assert.equal(home.calls.length,before,'a stale callback cannot restart a disposed hook');
 assert.equal(home.state().locale,'fr');
 warehouseCleanup();reopenedCleanup();assert.equal(realtime.removed.length,3);
});

test('multiple publication events trigger one localized refresh and cleanup cancels queued work',async()=>{
 const realtime=realtimeHarness(),hook=languageHarness(realtime);
 await tick();await tick();
 const invalidate=realtime.created[0].callbacks[1],before=hook.calls.length;
 invalidate();invalidate();invalidate();
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.deepEqual(hook.calls.slice(before),['fr','en']);
 invalidate();hook.cleanup();
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.equal(hook.calls.length,before+2);
});

test('store events respect account boundaries and abort superseded content reads',async()=>{
 const realtime=realtimeHarness(),hook=languageHarness(realtime);
 await tick();await tick();
 const before=hook.calls.length;
 hook.changeLanguage('B','es');
 realtime.created[0].callbacks[0]({new:{locale:'ht'}});
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.equal(hook.calls.length,before);
 const first=hook.signals[0];
 hook.changeLanguage('A','zh-Hans');
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.equal(first.aborted,true);
 assert.equal(hook.state().locale,'zh-Hans');
 assert.equal(hook.state().copy['home.brand'],'Language zh-Hans');
 hook.cleanup();assert.equal(hook.signals.at(-1).aborted,true);
});
