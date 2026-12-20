const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = require('node:fs').readFileSync('src/screens/Main/PreviewPhoneAlerts.tsx','utf8');
const js = ts.transpile(source,{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true});
async function simulate({channel='preview',granted=true,user='owner',receipt={status:'ok'}}={}) {
  const calls=[], statuses=[];
  const modules={
    react:{useEffect:effect=>effect(),createElement:(type,props,...children)=>({type,props,children}),useState:value=>[value,v=>statuses.push(v)]},
    'react-native':{Platform:{OS:'android'}},
    'expo-constants':{easConfig:{projectId:'test'}},
    'expo-updates':{channel},
    'expo-notifications':{
      AndroidImportance:{HIGH:4,NONE:0},setNotificationChannelAsync:async()=>{},
      getNotificationChannelAsync:async()=>({importance:4}),getPermissionsAsync:async()=>({granted}),
      getExpoPushTokenAsync:async()=>({data:'own-token'}),
    },
    '../../lib/useManagedAccountCopy':{useAccountText:()=>s=>s},
    '../../lib/supabase':{supabase:{rpc:async()=>({data:false}),auth:{getSession:async()=>({data:{session:{user:{id:user}}}})}}},
  };
  const api={};
  const fetch=async(url,{body})=>{
    calls.push([url,JSON.parse(body)]);
    return {ok:true,json:async()=>({data:calls.length===1?[{status:'ok',id:'ticket'}]:{ticket:receipt}})};
  };
  Function('exports','require','fetch','setTimeout','clearTimeout',js)(api,id=>modules[id],fetch,(cb,ms)=>{if(ms<15000)queueMicrotask(cb)},()=>{});
  const view=api.PreviewPhoneAlerts({userId:'owner'});
  view?.children[0].props.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  return {view,calls,statuses};
}
test('preview test uses only this device and checks Firebase handoff',async()=>{
  const {calls,statuses}=await simulate();
  assert.equal(calls.length,2);
  assert.equal(calls[0][1].length,1);
  assert.equal(calls[0][1][0].to,'own-token');
  assert.deepEqual(calls[1][1],{ids:['ticket']});
  assert.match(statuses.at(-2),/Firebase accepted/);
});
test('no send outside preview, with blocked permission or on account change',async()=>{
  assert.equal((await simulate({channel:'production'})).view,null);
  for(const options of [{granted:false},{user:'other'}])assert.equal((await simulate(options)).calls.length,0);
});
test('reports missing push credentials without exposing server errors',async()=>{
  const {statuses}=await simulate({receipt:{status:'error',details:{error:'InvalidCredentials'}}});
  assert.match(statuses.at(-2),/Firebase push credentials/);
});
