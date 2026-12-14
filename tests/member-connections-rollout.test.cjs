const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const ts = require('typescript');

const source = path.join(__dirname, '../src/screens/Main/profilePreview/connections.ts');
const compiled = ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
const viewer = '00000000-0000-4000-8000-000000000001';
const peer = '00000000-0000-4000-8000-000000000002';
const missing = {data:null,error:{code:'PGRST202'}};
const success = data => ({data,error:null});

function apiFor(rpc, from = () => assert.fail('Unexpected table access')) {
  const exports = {};
  const client = {rpc,from,auth:{getUser:async()=>({data:{user:{id:viewer}},error:null})}};
  new Function('require','exports',compiled)(name => {
    assert.equal(name,'../../../lib/supabase');
    return {supabase:client};
  },exports);
  return exports;
}

function queryFor(result) {
  const query = {};
  for (const operator of ['select','eq','in','is','or','order','range','maybeSingle','insert','update','delete']) {
    query[operator] = () => query;
  }
  query.then = resolve => Promise.resolve(result).then(resolve);
  return query;
}

test('a follower remains visible and can receive a friend request before the migration',async()=>{
  const cursor = {member_id:peer,connected_at:'2026-12-14T00:00:00Z'};
  const calls = [];
  const api = apiFor(async (name,args)=>{
    calls.push({name,args});
    return name==='wantiss_my_member_connections'
      ? success([{...cursor,display_name:'Tess',avatar_url:null}]) : missing;
  },table=>{
    if(table==='user_friendships') {
      const query=queryFor(success([]));
      query.insert=values=>{
        assert.deepEqual(values,{requester_id:viewer,recipient_id:peer,status:'pending'});
        return query;
      };
      return query;
    }
    assert.equal(table,'wantiss_follows');
    return queryFor(success([]));
  });
  const list=await api.readConnections('followers');
  assert.equal(list.people[0].name,'Tess');
  assert.equal(list.people[0].friendship,'none');
  assert.equal(list.people[0].follower,true);
  assert.equal(list.counts,null);
  await api.readConnections('followers',30,undefined,list.cursor);
  assert.deepEqual(calls.at(-1).args,{p_kind:'followers',p_after_member:peer,p_after_at:cursor.connected_at});
  await api.changeConnection(peer,'request');
  await assert.rejects(api.changeConnection(peer,'accept'),api.ConnectionsBackendPending);
});

test('only a missing RPC uses the current backend, while other errors stay visible', async()=>{
  const unavailable = {code:'42501'};
  const api = apiFor(async name => {
    assert.equal(name,'wantiss_connections');
    return {error:unavailable};
  });
  await assert.rejects(api.readConnections('followers'), error=>error===unavailable);
});
