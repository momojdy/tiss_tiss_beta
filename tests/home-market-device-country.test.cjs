// Test device-country privacy boundaries and bounded failure using the real module.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const file=path.join(__dirname,'..','src/screens/Main/home/MarketDeviceCountry.ts');
const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup(options={}){
  const calls=[];const location={Accuracy:{Lowest:1},getForegroundPermissionsAsync:async()=>{calls.push('permission');return {status:options.permission??'granted'}},getCurrentPositionAsync:async o=>{calls.push(['position',o]);return options.position?await options.position():{coords:{latitude:14,longitude:121}}},reverseGeocodeAsync:async p=>{calls.push(['country',p]);if(options.fail)throw Error('unavailable');return [{isoCountryCode:options.code??'ph'}]}};
  const m={exports:{}};new Function('require','module','exports',out)(name=>{assert.equal(name,'expo-location');return location},m,m.exports);return {detect:m.exports.detectShoppingCountry,calls};
}
test('existing foreground consent is required, never prompts or tracks',async()=>{for(const permission of ['denied','undetermined']){const f=setup({permission});assert.equal(await f.detect(new AbortController().signal),undefined);assert.deepEqual(f.calls,['permission']);}assert.doesNotMatch(fs.readFileSync(file,'utf8'),/requestForegroundPermissionsAsync|requestBackgroundPermissionsAsync|watchPositionAsync|AsyncStorage|fetch\(/);});
test('country only with low accuracy and no settings dialog',async()=>{const f=setup();assert.equal(await f.detect(new AbortController().signal),'PH');assert.deepEqual(f.calls,['permission',['position',{accuracy:1,mayShowUserSettingsDialog:false}],['country',{latitude:14,longitude:121}]]);});
test('unsupported/invalid country hints or geocoder failure are not invented',async()=>{assert.equal(await setup({code:'FR'}).detect(new AbortController().signal),'FR');assert.equal(await setup({code:'unknown'}).detect(new AbortController().signal),undefined);assert.equal(await setup({fail:true}).detect(new AbortController().signal),undefined);});
test('timeout and logout ignore late GPS result without reverse geocoding',async()=>{for(const mode of ['timeout','abort']){let resolve;const f=setup({position:()=>new Promise(r=>resolve=r)});const ctrl=new AbortController();const result=f.detect(ctrl.signal,10);await new Promise(setImmediate);if(mode==='abort')ctrl.abort();assert.equal(await result,undefined);resolve({coords:{latitude:14,longitude:121}});await new Promise(setImmediate);assert.equal(f.calls.length,2);}});

test('explicit location consent requests foreground only, respects denial and ignores late grants',async()=>{
 const consentPath=path.join(path.dirname(file),'MarketLocationConsent.ts');
 const output=ts.transpileModule(fs.readFileSync(consentPath,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const setup=(permission,response)=>{const calls=[],m={exports:{}};
 new Function('require','module','exports',output)(name=>name==='expo-location'?{getForegroundPermissionsAsync:async()=>{calls.push('check');return permission},requestForegroundPermissionsAsync:async()=>{calls.push('prompt');return typeof response==='function'?response():response}}:{detectShoppingCountry:async()=>{calls.push('detect');return 'PH'}},m,m.exports);
 return {calls,request:m.exports.requestShoppingCountry};};
 const granted=setup({status:'granted',canAskAgain:true});assert.deepEqual(await granted.request(new AbortController().signal),{status:'found',countryCode:'PH'});assert.deepEqual(granted.calls,['check','detect']);
 const blocked=setup({status:'denied',canAskAgain:false});assert.deepEqual(await blocked.request(new AbortController().signal),{status:'denied'});assert.deepEqual(blocked.calls,['check']);
 const denied=setup({status:'undetermined',canAskAgain:true},{status:'denied'});assert.equal((await denied.request(new AbortController().signal)).status,'denied');assert.deepEqual(denied.calls,['check','prompt']);
 const allowed=setup({status:'undetermined',canAskAgain:true},{status:'granted'});assert.equal((await allowed.request(new AbortController().signal)).countryCode,'PH');assert.deepEqual(allowed.calls,['check','prompt','detect']);
 let resolve;const late=setup({status:'undetermined',canAskAgain:true},()=>new Promise(r=>resolve=r));const ctrl=new AbortController(),promise=late.request(ctrl.signal);await new Promise(setImmediate);ctrl.abort();assert.equal((await promise).status,'unavailable');resolve({status:'granted'});await new Promise(setImmediate);assert.deepEqual(late.calls,['check','prompt']);
 assert.doesNotMatch(fs.readFileSync(consentPath,'utf8'),/requestBackgroundPermissionsAsync|watchPositionAsync|AsyncStorage|fetch\(/);
});
