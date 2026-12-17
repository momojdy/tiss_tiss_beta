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
    if (name === './creator-insights') return {isCreatorNotice: () => false};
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

test('a Following row opens the existing profile from the identity and has independent actions on the right', async () => {
  const code = ts.transpileModule(readFileSync(path.join(path.dirname(source), 'MemberConnectionsScreen.tsx'), 'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true},
  }).outputText;
  const person = {id:peer,name:'Tess',avatar_url:'https://example.invalid/tess.png',friendship:'none',following:true};
  const state = ['following', [{kind:'person',item:person}]];
  const react = {
    createElement:(type, props, ...children) => ({type,props:props ?? {},children}),
    useCallback:fn=>fn, useEffect:()=>{}, useRef:current=>({current}), useState:initial=>[state.length ? state.shift() : initial,()=>{}],
  };
  const actions = [];
  const imports = {
    react,
    'react-native':{FlatList:'FlatList',Pressable:'Pressable',Text:'Text',View:'View',StyleSheet:{create:styles=>styles,hairlineWidth:1}},
    'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},
    '../../../lib/wantissLanguage':{useWantissLanguage:()=>({locale:'en',t:text=>text})},
    '../../../lib/useManagedAccountCopy':{useManagedAccountCopy:()=> (_key,fallback)=>fallback},
    './connections':{connectionTabs:['followers','following','friends'],changeConnection:async(id,action)=>actions.push([id,action]),readConnections:async()=>({people:[],counts:null})},
    './profilePrimitives':{Avatar:'Avatar',Empty:'Empty',Glyph:'Glyph',Header:'Header'},
  };
  const exports = {};
  new Function('require','exports',code)(name=>imports[name],exports);
  const children = exports.default({c:{},initialTab:'following',active:true,onOpenPerson:(...args)=>actions.push(args)}).children;
  assert.equal(children.filter(child=>child && child.type === 'Pressable').length,0);
  const list = children.find(child=>child?.type === 'FlatList');
  assert.equal(list.props.testID,'member-connections-following');
  const row = list.props.renderItem({item:list.props.data[0]});
  const {children: [identity, addFriend, follow],props} = row.type(row.props);
  assert.equal(props.style[0].flexDirection,'row');
  assert.equal(identity.children[0].props.uri,person.avatar_url);
  assert.equal(identity.props.accessibilityLabel,person.name);
  assert.equal(identity.children[1].children[0].children[0],person.name);
  assert.equal(addFriend.props.accessibilityLabel,'Add friend');
  assert.equal(follow.props.accessibilityLabel,'Unfollow');
  identity.props.onPress();
  follow.props.onPress();
  assert.deepEqual(actions,[[peer,person],[peer,'unfollow']]);

  const journey = readFileSync(path.join(path.dirname(source), 'MeProfilePreviewEntry.tsx'),'utf8');
  assert.match(journey,/case 'connectionPerson':[^\n]*<MessagesScreen [^\n]*connectionProfileId=\{r\.personId\}/);
  assert.doesNotMatch(journey,/connectionFeed|connectionMoments|FlyzMomentsScreen/);

  const messages = readFileSync(path.join(path.dirname(source), '../mainMessagesScreen.tsx'),'utf8');
  assert.match(messages,/readContactMoments/);
  assert.doesNotMatch(messages,/member-profile-flyz-moments|onOpenMemberMoments/);
});

test('contact Moments use the member-scoped query, stable paging, and private image signing', async () => {
  const momentsSource = path.join(path.dirname(source), 'contactMoments.ts');
  const code = ts.transpileModule(readFileSync(momentsSource,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const timestamp = '2026-12-13T09:00:00.000000+00:00';
  const rows = Array.from({length:7},(_,i)=>({
    id:'00000000-0000-4000-8000-00000000000'+(9-i),
    body:'Moment '+i, media_path:i<2?'person-'+i+'.jpg':null, created_at:timestamp,
  }));
  const calls = [];
  const query = {
    select:(fields,options)=>{calls.push(['select',fields,options]);return query;},
    eq:(...args)=>{calls.push(['eq',...args]);return query;},
    order:(...args)=>{calls.push(['order',...args]);return query;},
    limit:(size)=>{calls.push(['limit',size]);return query;},
    or:(filter)=>{calls.push(['or',filter]);return query;},
    then:(resolve)=>resolve({data:calls.some(call=>call[0]==='or')?rows.slice(5):rows.slice(0,6),
      error:null,count:rows.length}),
  };
  const exports = {};
  new Function('require','exports',code)(()=>({supabase:{
    from:table=>{assert.equal(table,'wantiss_moments');return query;},
    storage:{from:bucket=>{
      assert.equal(bucket,'wantiss-moments');
      return {createSignedUrls:async(paths,expiry)=>{
        calls.push(['sign',paths,expiry]);
        return {data:[{path:'person-0.jpg',signedUrl:'https://example.invalid/signed'},
          {path:'person-1.jpg',error:'No access'}]};
      }};
    }},
  }}),exports);
  const preview=await exports.readContactMoments(peer,exports.contactMomentPreviewLimit,undefined,true);
  assert.equal(preview.items.length,5);
  assert.equal(preview.total,7);
  assert.deepEqual(preview.next,{id:rows[4].id,created_at:timestamp});
  assert.deepEqual(calls.slice(1),[
    ['eq','user_id',peer],['order','created_at',{ascending:false}],['order','id',{ascending:false}],
    ['limit',6],['sign',['person-0.jpg','person-1.jpg'],120],
  ]);
  assert.equal(preview.items[0].image_url,'https://example.invalid/signed');
  assert.equal(preview.items[1].image_url,null);
  assert.equal(preview.items[1].has_photo,true);
  assert.equal(preview.items[2].has_photo,undefined);
  const page=await exports.readContactMoments(peer,exports.contactMomentPageSize,preview.next);
  assert.match(calls.find(call=>call[0]==='or')[1],new RegExp('id.lt.'+rows[4].id));
  assert.deepEqual(page.items.map(post=>post.id),rows.slice(5).map(post=>post.id));
  assert.equal(page.next,null);
});

test('contact stats keep the numbered gift icons and activate the matching gift direction',()=>{
  const messages = readFileSync(path.join(path.dirname(source),'../mainMessagesScreen.tsx'),'utf8');
  const strip = messages.slice(messages.indexOf('function ContactMomentsPreview('),messages.indexOf('function ContactMomentsFeed('));
  const wishes = messages.slice(messages.indexOf('function ContactWishRecognition('),messages.indexOf('const s=StyleSheet.create'));
  const compiled = ts.transpileModule(strip+wishes,{
    compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const react = {createElement:(type,props,...children)=>({type,props,children})};
  const {ContactMomentsPreview,ContactWishRecognition} = new Function('React',`
    const View='View', Pressable='Pressable', Text='Text', Image='Image', WishRecognitionMark='WishMark';
    const MaterialCommunityIcons='Icon', CreatorSignature='Signature', TextMomentBubble='Bubble', StyleSheet={};
    const useMessageTheme=()=>({styles:{},colors:{}});
    const useWantissLanguage=()=>({t:text=>text});
    const contactMomentPreviewLimit=5;
    ${compiled}
    return {ContactMomentsPreview,ContactWishRecognition};
  `)(react);
  const directions=[];
  const icons=ContactWishRecognition({counts:{granted:0,received:null},onOpen:kind=>directions.push(kind)}).children[0];
  assert.deepEqual(icons.map(icon=>icon.props.accessibilityLabel),['Wishes granted, 0','Wishes came true']);
  assert.deepEqual(icons.map(icon=>icon.children[0].type),['WishMark','WishMark']);
  assert.deepEqual(icons.map(icon=>icon.children[0].props.kind),['granted','received']);
  assert.deepEqual(icons.map(icon=>icon.children[0].props.count),['0',undefined]);
  assert.ok(icons.every(icon=>!icon.children[0].props.floating));
  icons.forEach(icon=>icon.props.onPress());
  assert.deepEqual(directions,['granted','received']);
  assert.match(messages,/testID="contact-profile-stats">[\s\S]*?<ContactWishRecognition counts=\{currentWishCounts\} onOpen=/);
  assert.match(messages,/setPanel\(isOwnProfile\?'personGiftActivity':'personWishlist'\)/);

  let opened=false;
  const moments=Array.from({length:6},(_,i)=>({id:String(i),image_url:'https://example.invalid/moment-'+i,body:''}));
  const preview=ContactMomentsPreview({moments,onOpen:()=>{opened=true;}});
  const tiles=preview.children[1].children[0];
  assert.equal(tiles.length,5);
  assert.ok(tiles.every(tile=>tile.children[0].type==='Image'));
  const textTiles=ContactMomentsPreview({moments:[
    {id:'text',body:'Text update',image_url:null},
    {id:'photo',body:'Unavailable photo caption',image_url:null,has_photo:true},
  ],onOpen:()=>{}}).children[1].children[0];
  assert.equal(textTiles[0].children[0].type,'Bubble');
  assert.equal(textTiles[0].children[0].props.compact,true);
  assert.equal(textTiles[1].children[0].type,'Text');
  preview.props.onPress();
  assert.equal(opened,true);
  assert.match(messages,/onOpen=\{\(\)=>setPanel\('personMoments'\)\}/);
  assert.match(messages,/<ContactMomentsFeed[^>]+personId=\{personPreview\.id\}/);
  assert.doesNotMatch(messages,/SAMPLE_CONTACT_MOMENTS|preview-contact-with-moments|SampleContactProfile/);
});

test('advanced profile Moment deletion verifies the session and only cleans up its confirmed owner path', async () => {
  const momentsSource = path.join(path.dirname(source), 'contactMoments.ts');
  const code = ts.transpileModule(readFileSync(momentsSource, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const events = [];
  let viewer = 'author';
  let deleted = { media_path: 'author/moment.jpg' };
  let cleanupError = null;
  const query = {
    delete() { events.push('delete'); return this; },
    eq(column, value) { events.push([column, value]); return this; },
    select(column) { events.push(['return', column]); return this; },
    async maybeSingle() { return { data: deleted }; },
  };
  const supabase = {
    auth: { async getUser() { return { data: { user: { id: viewer } } }; } },
    from(table) { assert.equal(table, 'wantiss_moments'); return query; },
    storage: { from(bucket) {
      assert.equal(bucket, 'wantiss-moments');
      return { async remove(paths) { events.push(['remove', ...paths]); return { error: cleanupError }; } };
    } },
  };
  const exported = {};
  new Function('exports', 'require', code)(exported, () => ({ supabase }));
  const { deleteContactMoment } = exported;

  viewer = 'another-member';
  await assert.rejects(deleteContactMoment('moment-id', 'author'), /Sign in again/);
  assert.deepEqual(events, []);
  viewer = 'author';
  assert.equal(await deleteContactMoment('moment-id', 'author'), true);
  assert.deepEqual(events, ['delete', ['id', 'moment-id'], ['user_id', 'author'], ['return', 'media_path'], ['remove', 'author/moment.jpg']]);

  events.length = 0;
  deleted = null;
  assert.equal(await deleteContactMoment('missing', 'author'), true);
  assert.equal(events.some(event => event[0] === 'remove'), false);

  deleted = { media_path: 'author/moment.jpg' };
  cleanupError = new Error('Storage unavailable');
  assert.equal(await deleteContactMoment('moment-id', 'author'), false);
});

test('the profile reads scoped wish totals without treating missing or hidden values as zero', async()=>{
  const filename=path.join(path.dirname(source),'wishRecognition.ts');
  const code=ts.transpileModule(readFileSync(filename,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const exports={};
  let response=success({granted:'5',received:null});
  new Function('require','exports',code)(()=>({supabase:{
    rpc(name,params){
      assert.equal(name,'wantiss_wish_recognition_counts');
      assert.deepEqual(params,{p_person:peer});
      return {maybeSingle:async()=>response};
    },
  }}),exports);
  assert.deepEqual(await exports.readWishRecognition(peer),{granted:5,received:null});
  response=success({granted:0,received:3});
  assert.deepEqual(await exports.readWishRecognition(peer),{granted:0,received:3});
  response=success(null);
  assert.equal(await exports.readWishRecognition(peer),null);
  response=missing;
  await assert.rejects(exports.readWishRecognition(peer),error=>error===missing.error);
});

test('profile display names use the nickname-aware RPC with a rollout fallback', async()=>{
  const calls=[];
  const nameRow={id:peer,full_name:'Nickname',wantiss_number:'987654'};
  const api=apiFor(async name=>{
    calls.push(name);
    return success([nameRow]);
  });
  assert.deepEqual((await api.readMessageDisplayProfiles()).data,[nameRow]);
  assert.deepEqual(calls,['wantiss_message_display_profiles']);

  const legacyCalls=[];
  const legacy=apiFor(async name=>{
    legacyCalls.push(name);
    return name==='wantiss_message_display_profiles'?missing:success([{...nameRow,full_name:'Personal Name'}]);
  });
  assert.equal((await legacy.readMessageDisplayProfiles()).data[0].full_name,'Personal Name');
  assert.deepEqual(legacyCalls,['wantiss_message_display_profiles','wantiss_message_contact_profiles']);

  const denied={code:'42501'};
  const privateProfile=apiFor(async name=>{
    assert.equal(name,'wantiss_message_display_profiles');
    return {error:denied};
  });
  assert.equal((await privateProfile.readMessageDisplayProfiles()).error,denied);
});
