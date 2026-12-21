const test=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs');
const source=p=>fs.readFileSync(p,'utf8');
const id='00000000-0000-4000-8000-000000000001',owner='00000000-0000-4000-8000-000000000002',message='00000000-0000-4000-8000-000000000003';
const path=id+'/'+owner+'/'+message+'.m4a';
function harness({size=100,uid=owner,uploadError=null,rpcError=null,result=message}={}){
 const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:uid}},error:null})},storage:{from:bucket=>({upload:async(...args)=>{calls.push(['upload',bucket,...args]);return {error:uploadError};}})},rpc:async(...args)=>{calls.push(['rpc',...args]);return {data:result,error:rpcError};}};
 const deps={'react-native':{Platform:{OS:'ios'}},'expo-file-system':{File:class{async arrayBuffer(){return new ArrayBuffer(size);}}},'../../lib/supabase':{supabase:client},'../../lib/generalCommerce':{generalOperationId:()=>message}};
 const m={exports:{}};new Function('require','module','exports',ts.transpileModule(source('src/shared/messaging/voiceNotes.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>deps[name],m,m.exports);
 return {v:m.exports,calls};
}
test('voice payload must bind to the exact conversation, sender, message and media format',()=>{
 const {v}=harness();const body=v.VOICE_PREFIX+JSON.stringify({path,duration_ms:1234,mime:'audio/mp4'});
 assert.deepEqual(v.readVoiceNote(body,id,owner,message),{path,duration_ms:1234,mime:'audio/mp4'});
 assert.equal(v.readVoiceNote(body,owner,owner,message),null);assert.equal(v.readVoiceNote(body,id,message,message),null);
 assert.equal(v.readVoiceNote(body,id,owner,owner),null);
 for(const note of [{path,duration_ms:60001,mime:'audio/mp4'},{path,duration_ms:1,mime:'audio/webm'},{path:'../../file',duration_ms:1,mime:'audio/mp4'}])assert.equal(v.readVoiceNote(v.VOICE_PREFIX+JSON.stringify(note),id),null);
});
test('recording retries retain the immutable upload and message operation, require server confirmation',async()=>{
 const {v,calls}=harness({uploadError:{message:'already exists'}});
 const d=v.voiceDraft('file:///recording.m4a',1500,'audio/mp4');
 await v.sendVoiceNote(id,owner,d,owner);await v.sendVoiceNote(id,owner,d,id);
 assert.equal(calls.length,4);assert.equal(calls[0][1],v.VOICE_BUCKET);assert.equal(calls[0][2],path);
 assert.deepEqual(calls[0][4],{contentType:'audio/mp4',upsert:false});
 assert.deepEqual(calls[1],calls[3]);assert.equal(calls[1][2].p_message_id,message);assert.equal(calls[1][2].p_reply_to_id,owner);
 const bad=harness({result:null,rpcError:Error('not confirmed')});await assert.rejects(bad.v.sendVoiceNote(id,owner,d),/not confirmed/);
});
test('wrong account, empty and oversized recording cannot upload',async()=>{
 for(const [opts,pattern] of [[{uid:id},/sign in/],[{size:0},/empty or too large/],[{size:6*1024*1024+1},/empty or too large/]]){
  const {v,calls}=harness(opts);await assert.rejects(v.sendVoiceNote(id,owner,v.voiceDraft('file:///x',1000,'audio/mp4')),pattern);assert.equal(calls.length,0);
 }
});
test('live Goodies activation uses the server status and the shared thread only after pending drafts finish',()=>{
 const a=source('src/features/Goodies/screens/Account.tsx'),g=source('src/features/Goodies/GoodiesApp.tsx');
 assert.match(a,/wantiss_secure_messages_v2/);assert.match(a,/vendor_replied_at/);
 assert.match(a,/if\(useSharedChat\)return <MessagesScreen/);assert.match(a,/!draft\.trim\(\)&&!sending&&!voiceOpen/);
 assert.match(a,/sendVoiceNote\(conversationId,userId,note\)/);assert.match(a,/notifyInboxReadChanged\(userIdRef.current\)/);
 assert.match(g,/enabled=\{r!=='storechat'\}/);assert.doesNotMatch(a,/minHeight: 430/);
});
test('live buyer and vendor use real voice upload and playback; keyboard resizing is not doubled on Android',()=>{
 const main=source('src/screens/Main/mainMessagesScreen.tsx'),merchant=source('src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx'),voice=source('src/shared/messaging/VoiceNote.tsx');
 for(const screen of [main,merchant]){assert.match(screen,/<VoiceRecorder/);assert.match(screen,/<VoiceMessage/);assert.match(screen,/await sendVoiceNote/);assert.match(screen,/keyboardShouldPersistTaps="handled"/);}
 assert.doesNotMatch(main,/liveUnavailable/);
 assert.match(voice,/AudioModule\.requestRecordingPermissionsAsync/);assert.match(voice,/recorder\.stop\(/);assert.match(voice,/createSignedUrl/);assert.match(voice,/AppState\.addEventListener/);
 const config=JSON.parse(source('app.json')).expo;assert.equal(config.android.softwareKeyboardLayoutMode,'resize');assert.ok(config.plugins.some(p=>Array.isArray(p)&&p[0]==='expo-audio'&&p[1].enableBackgroundRecording===false));
});

test('Goodies Help Pay opens the real account-scoped wallet screen inside its own host',()=>{
 const host=source('src/features/Goodies/GoodiesApp.tsx');
 assert.match(host,/chatPayment\?\.owner===S.accountId/);
 assert.match(host,/<WalletHelpPayScreen[^>]*requestId=\{chatPayment.id\}/);
 assert.match(host,/onOpenHelpPay=\{id=>\{if\(S.accountId\)setChatPayment/);
});

test('voice reconciliation authorizes only exact chat-source changes, not homepage or root router',()=>{
 const record=JSON.parse(source('docs/homepage/WTX_DEC22_VOICE_CHAT_KEYBOARD.json'));
 const prior=JSON.parse(source('docs/homepage/WTX_DEC21_MESSAGE_INTERACTIONS.json'));
 assert.deepEqual(Object.keys(record.files).sort(),['src/screens/Main/mainMessagesScreen.tsx','src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx'].sort());
 const {restoreMobileSession}=require('./restore-main-appearance.cjs');
 for(const [file,entry] of Object.entries(record.files)){
  assert.equal(entry.before,prior.files[file].after);
  assert.throws(()=>restoreMobileSession(file,source(file)+'\n// unauthorized change'),/Owner-authorized voice chat and keyboard/);
  assert.ok(restoreMobileSession(file,source(file)).length>0);
 }
});
