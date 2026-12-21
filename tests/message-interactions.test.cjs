const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(path,deps={}){
 const m={exports:{}};
 const code=ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
 new Function('require','module','exports',code)(name=>{assert.ok(name in deps,name);return deps[name]},m,m.exports);
 return m.exports;
}
const general=load('src/lib/generalInquiry.ts'),stickers=load('src/shared/messaging/stickerCatalogue.ts');
const sharing=load('src/shared/messaging/conversationSharing.ts');
const model=load('src/shared/messaging/messageInteractions.ts',{'../../lib/generalInquiry':general,'./stickerCatalogue':stickers,'./conversationSharing':sharing});
const source={id:'a',conversation_id:'thread',sender_id:'buyer',body:'Original text',created_at:'2026-12-21',read_at:null};
const reply={...source,id:'b',sender_id:'vendor',body:'Reply text',reply_to_id:'a'};
const recalled={...source,body:'Message recalled',recalled_at:'2026-12-21'};
test('quote resolves only visible same-thread originals, and never duplicates recalled text',()=>{
 assert.equal(model.quotedMessage([source,reply],'thread','a'),source);
 assert.equal(model.quotedMessage([source],'other','a'),undefined);
 assert.equal(model.quotedMessage([reply],'thread','a'),undefined);
 assert.equal(model.messageQuoteText(model.quotedMessage([recalled,reply],'thread','a')),'Message recalled');
 assert.equal(model.messageQuoteText(undefined),'Original message unavailable');
 assert.equal(model.messageQuoteText({...source,body:'[wantiss-attachment-v1]{"kind":"image","name":"photo.jpg"}'}),'photo.jpg');
 assert.equal(model.messageQuoteText({...source,body:stickers.encodeStickerMessage('stickers.mango.wave')}),'Sticker');
});
test('recall policy distinguishes ownership, structured cards and already recalled messages',()=>{
 assert.equal(model.canRecallMessage(source,'buyer'),true);
 assert.equal(model.canRecallMessage(source,'vendor'),false);
 assert.equal(model.canRecallMessage(recalled,'buyer'),false);
 assert.equal(model.canRecallMessage({...source,body:'[wantiss-attachment-v1]{}'},'buyer'),false);
 assert.equal(model.canCopyMessage(source),true);
 assert.equal(model.canCopyMessage(recalled),false);
 assert.equal(model.canCopyMessage({...source,body:stickers.encodeStickerMessage('stickers.mango.wave')}),false);
});
test('same ID and read receipt cannot hide a recall or newly updated quote',()=>{
 assert.equal(model.sameMessageRows([source],[{...source}]),true);
 assert.equal(model.sameMessageRows([source],[recalled]),false);
 assert.equal(model.sameMessageRows([source],[{...source,reply_to_id:'b'}]),false);
 assert.equal(model.sameMessageRows([source],[{...source,read_at:'now'}]),false);
});
test('rating validation rejects invalid and nonintegral values',()=>{
 assert.equal(model.SERVICE_SATISFACTION.length,5);
 for(const n of [1,2,3,4,5])assert.equal(model.isServiceScore(n),true);
 for(const n of [null,0,6,1.5,'5',NaN])assert.equal(model.isServiceScore(n),false);
});
const createElement=(type,props,...children)=>({type,props:{...props,children}});
const rn={useWindowDimensions:()=>({width:390,height:844}),ActivityIndicator:'ActivityIndicator',Modal:'Modal',Text:'Text',View:'View',Pressable:'Pressable',StyleSheet:{absoluteFill:{}}};
const ui=load('src/shared/messaging/ConversationMessageActions.tsx',{react:{__esModule:true,default:{createElement}},'react-native':rn,'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle',Path:'Path'},'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:44,bottom:8})},'../../screens/Main/home/discovery/PreviewChatComposerExtras':{ComposerIcon:'Icon'},'./messageInteractions':model});
const collect=(tree,pred)=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(x=>collect(x,pred)):[...(pred(tree)?[tree]:[]),...collect(tree.props?.children,pred)];
const tone={ink:'#111',muted:'#999',surface:'#222',accent:'#C10091'},translate=s=>s;
test('message action menu actually invokes each available action and excludes unavailable recall',()=>{
 let events=[];
 const props={tone,translate,onClose:()=>events.push('close'),onReply:()=>events.push('reply'),onCopy:()=>events.push('copy')};
 const buttons=collect(ui.MessageActionMenu(props),x=>x.props?.testID?.startsWith('chat-action-'));
 assert.deepEqual(buttons.map(b=>b.props.testID),['chat-action-reply','chat-action-copy']);
 buttons[0].props.onPress();buttons[1].props.onPress();
 assert.deepEqual(events,['close','reply','close','copy']);
 const menu=ui.MessageActionMenu({...props,onRecall:()=>events.push('recall')});
 collect(menu,x=>x.props?.testID==='chat-action-recall')[0].props.onPress();
 assert.deepEqual(events.slice(-2),['close','recall']);
});
test('quote cancel and five service choices use actual callbacks; saved rating supports editing',()=>{
 let picked=[],closed=0,edit=0;
 const preview=ui.QuotePreview({tone,translate,body:'Quote',onDismiss:()=>closed++});
 collect(preview,x=>x.props?.testID==='chat-cancel-reply')[0].props.onPress();
 assert.equal(closed,1);
 const props={tone,translate,score:null,busy:false,editing:false,onEdit:()=>edit++,onRate:n=>picked.push(n)};
 const buttons=collect(ui.ServiceSatisfaction(props),x=>x.props?.testID?.startsWith('shop-service-rating-'));
 assert.equal(buttons.length,5);
 buttons.forEach(b=>b.props.onPress());
 assert.deepEqual(picked,[1,2,3,4,5]);
 const saved=ui.ServiceSatisfaction({...props,score:4});
 assert.equal(collect(saved,x=>x.props?.accessibilityLabel==='Change service rating').length,1);
 saved.props.onPress();assert.equal(edit,1);
});
test('live customer and vendor use the real quote/recall metadata contract and real merchant rating',()=>{
 for(const file of ['src/screens/Main/mainMessagesScreen.tsx','src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx']){
  const s=read(file);
  assert.match(s,/wantiss_secure_messages_v2/);
  assert.match(s,/wantiss_send_quoted_message/);
  assert.match(s,/wantiss_recall_message/);
  assert.match(s,/QuotePreview/);
  assert.match(s,/RecalledMessage/);
  assert.match(s,/useShopConversationRating/);
 }
 const sql=read('supabase/migrations/20261221151725_wantiss_message_quotes_recall_service_satisfaction.sql');
 assert.match(sql,/m\.conversation_id=new\.conversation_id and m\.recalled_at is null/);
 assert.match(sql,/conversation_id=c\.id and sender_id=actor/);
 assert.match(sql,/set body='Message recalled',recalled_at=recalled,reply_to_id=null/);
 assert.match(sql,/check\(score between 1 and 5\)/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/wantiss_secure_messages\(p_conversation_id\)/);
 assert.match(sql,/p_score not between 1 and 5/);
});
test('forward controls appear for own valid text or stickers, not private attachments, recalls or another sender',()=>{
 assert.equal(model.canForwardMessage(source,'buyer'),true);
 assert.equal(model.canForwardMessage(source,'vendor'),false);
 assert.equal(model.canForwardMessage(source,'vendor',true),true);
 assert.equal(model.canForwardMessage(recalled,'vendor',true),false);
 assert.equal(model.canForwardMessage(recalled,'buyer'),false);
 assert.equal(model.canForwardMessage({...source,body:'[wantiss-attachment-v1]{}'},'buyer'),false);
 assert.equal(model.canForwardMessage({...source,body:'https://external.example/path'},'buyer'),false);
 assert.equal(model.canForwardMessage({...source,body:stickers.encodeStickerMessage('stickers.mango.wave')},'buyer'),true);
 const events=[];
 const menu=ui.MessageActionMenu({tone,translate,onClose:()=>{},onShare:()=>events.push('share'),onDelete:()=>events.push('delete'),onBulkDelete:()=>events.push('bulk'),anchor:{x:380,y:820}});
 for(const key of ['share','delete','bulk-delete'])collect(menu,x=>x.props?.testID==='chat-action-'+key)[0].props.onPress();
 assert.deepEqual(events,['share','delete','bulk']);
 const bulk=ui.MessageBulkToolbar({tone,translate,count:2,busy:false,onCancel:()=>{},onDelete:()=>events.push('confirmed')});
 const buttons=collect(bulk,x=>x.type==='Pressable');buttons[1].props.onPress();assert.equal(events.at(-1),'confirmed');
});
test('actual share picker supports search, multi-select, create-chat and partial retry without repeated successful destinations',async()=>{
 let states=[],refs=[],effects=[],index=0,refIndex=0,effectIndex=0,pending=[];
 const react={__esModule:true,default:{createElement},useState(initial){const i=index++;if(!(i in states))states[i]=typeof initial==='function'?initial():initial;return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useRef(initial){const i=refIndex++;return refs[i]??(refs[i]={current:initial});},useCallback:fn=>fn,useEffect(fn,deps){const i=effectIndex++;const old=effects[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const conversations=[{id:'one',title:'Alpha shop',feature:'general',business_id:'shop1',customer_id:'buyer',participant_ids:['buyer'],status:'active'},{id:'two',title:'Beta shop',feature:'general',business_id:'shop2',customer_id:'buyer',participant_ids:['buyer'],status:'active'}];
 const calls=[];let forwardAttempt=0;
 const chain=data=>Object.assign({then(resolve,reject){return Promise.resolve({data,error:null}).then(resolve,reject);}},Object.fromEntries(['select','neq','order','limit','eq','contains','or'].map(k=>[k,function(){return this;} ])));
 const supabase={from:table=>chain(table==='conversations'?conversations:[{requester_id:'buyer',recipient_id:'friend',status:'accepted'}]),rpc:async(name,args)=>{calls.push([name,args]);if(name==='wantiss_start_forward_friend_chat')return {data:'new-chat',error:null};forwardAttempt++;return {data:args.p_destinations.map(id=>({destination_id:id,sent:forwardAttempt!==1||id==='one'})),error:null};}};
 const target=load('src/shared/messaging/ConversationSharePicker.tsx',{react,'react-native':{...rn,Alert:{alert(){}},Image:'Image',KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'ios'},ScrollView:'ScrollView',TextInput:'TextInput'},'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,bottom:0})},'../../lib/supabase':{supabase},'../../lib/generalCommerce':{generalOperationId:()=>'operation'},'../../screens/Main/profilePreview/connections':{readMessageDisplayProfiles:async()=>({data:[{id:'friend',full_name:'New friend'}],error:null})},'./conversationContacts':{acceptedFriendIds:()=>['friend']},'../../screens/Main/home/discovery/PreviewChatComposerExtras':{ComposerIcon:'Icon'},'./messageInteractions':model});
 let closed=0,sent=0;const props={source,ownerId:'buyer',tone,translate,onClose:()=>closed++,onSent:()=>sent++};
 const render=()=>{index=refIndex=effectIndex=0;pending=[];const tree=target.ConversationSharePicker(props);for(const e of pending)e();return tree;};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const contentText=x=>collect(x,n=>n.type==='Text').flatMap(n=>n.props.children).join(' ');
 const button=(tree,word)=>collect(tree,x=>x.type==='Pressable'&&contentText(x).includes(word))[0];
 render();await tick();let tree=render();
 collect(tree,x=>x.type==='TextInput')[0].props.onChangeText('Beta');
 tree=render();assert.equal(collect(tree,x=>x.props?.accessibilityRole==='checkbox').length,1);
 collect(tree,x=>x.type==='TextInput')[0].props.onChangeText('');
 tree=render();button(tree,'Multi-select').props.onPress();
 tree=render();for(const x of collect(tree,n=>n.props?.accessibilityRole==='checkbox'))x.props.onPress();
 tree=render();collect(tree,x=>x.props?.testID==='share-confirm')[0].props.onPress();await tick();
 assert.deepEqual(calls[0][1].p_destinations,['one','two']);assert.equal(sent,1);assert.equal(closed,0);
 tree=render();collect(tree,x=>x.props?.testID==='share-confirm')[0].props.onPress();await tick();
 assert.deepEqual(calls[1][1].p_destinations,['two']);assert.equal(calls[1][1].p_operation_id,calls[0][1].p_operation_id);assert.equal(closed,1);
 // An explicit create-friend action chooses a real server-returned chat, without sending a message.
 tree=render();button(tree,'Create a new chat').props.onPress();tree=render();button(tree,'New friend').props.onPress();await tick();
 assert.equal(calls.at(-1)[0],'wantiss_start_forward_friend_chat');
 assert.equal(calls.at(-1)[1].p_friend,'friend');
});
test('private deletion and forwarding operate on authorized backend scope and preserve existing read count contract',()=>{
 const sql=read('supabase/migrations/20261221152603_wantiss_private_message_deletion_and_forwarding.sql');
 assert.match(sql,/primary key\(user_id,message_id\)/);
 assert.match(sql,/as restrictive for select to authenticated/);
 assert.match(sql,/m\.sender_id=actor and m\.recalled_at is null/);
 assert.match(sql,/cardinality\(p_destinations\) not between 1 and 10/);
 assert.match(sql,/cardinality\(p_message_ids\) not between 1 and 100/);
 assert.match(sql,/p_expected_owner is distinct from caller/);
 assert.match(sql,/on conflict\(id\) do nothing/);
 assert.match(sql,/f\.status='accepted'/);
 for(const file of ['src/screens/Main/mainMessagesScreen.tsx','src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx']){
  const s=read(file);assert.match(s,/wantiss_hide_messages/);assert.match(s,/ConversationSharePicker/);assert.match(s,/MessageBulkToolbar/);
 }
});

test('compact anchored menu stays beside the bubble, in bounds, and uses one row at standard widths',()=>{
 for(const width of [320,375,390,430]){
  for(const y of [60,400,755]){
   const anchor={x:width-35,y,bottom:y+48};
   const l=model.messagePopoverLayout({width,height:844},{top:44,bottom:34},6,anchor);
   assert.equal(l.columns,6);assert.equal(l.height,65);
   assert.ok(l.left>=10&&l.left+l.width<=width-10);
   assert.ok(l.top>=50&&l.top+l.height<=804);
   assert.ok(l.above?l.top+l.height<=y:l.top>=anchor.bottom);
   assert.ok(l.showPointer);
  }
 }
 const large=model.messagePopoverLayout({width:320,height:844,fontScale:2},{top:44,bottom:34},6,{x:160,y:350,bottom:390});
 assert.ok(large.columns<6&&large.height>65);
 const events=[];
 const callback=key=>()=>events.push(key);
 const menu=ui.MessageActionMenu({tone,translate,dark:true,anchor:{x:200,y:400,bottom:440},onClose:callback('close'),onReply:callback('reply'),onShare:callback('share'),onReport:callback('report'),onDelete:callback('delete'),onBulkDelete:callback('bulk'),onCopy:callback('copy')});
 const actions=collect(menu,x=>x.props?.testID?.startsWith('chat-action-'));
 assert.deepEqual(actions.map(x=>x.props.testID),['chat-action-reply','chat-action-share','chat-action-report','chat-action-delete','chat-action-bulk-delete','chat-action-copy']);
 actions.forEach(x=>x.props.onPress());assert.deepEqual(events,['close','reply','close','share','close','report','close','delete','close','bulk','close','copy']);
 assert.equal(collect(menu,x=>x.props?.testID==='chat-context-popover')[0].props.style.minHeight,65);
 assert.equal(collect(menu,x=>x.props?.accessibilityLabel==='Cancel').length,0);
});

test('forwarding destination role is enforced by the production RPC, not only the picker',()=>{
 const sql=read('supabase/migrations/20261221160111_wantiss_forward_message_role_scope.sql');
 assert.match(sql,/security invoker/);
 assert.match(sql,/vendor_source and c\.business_id=source_business and c\.customer_id is distinct from actor/);
 assert.match(sql,/not vendor_source and \(c\.business_id is null or c\.customer_id=actor\)/);
 assert.match(sql,/m\.recalled_at is null/);
});
