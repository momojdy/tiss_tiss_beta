const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(path,deps={}){
 const m={exports:{}};
 const code=ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
 new Function('require','module','exports',code)(name=>{assert.ok(name in deps,name);return deps[name]},m,m.exports);
 return m.exports;
}
const general=load('src/lib/generalInquiry.ts'),stickers=load('src/shared/messaging/stickerCatalogue.ts');
const model=load('src/shared/messaging/messageInteractions.ts',{'../../lib/generalInquiry':general,'./stickerCatalogue':stickers});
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
const rn={ActivityIndicator:'ActivityIndicator',Modal:'Modal',Text:'Text',View:'View',Pressable:'Pressable',StyleSheet:{absoluteFill:{}}};
const ui=load('src/shared/messaging/ConversationMessageActions.tsx',{react:{__esModule:true,default:{createElement}},'react-native':rn,'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle',Path:'Path'},'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:8})},'../../screens/Main/home/discovery/PreviewChatComposerExtras':{ComposerIcon:'Icon'},'./messageInteractions':model});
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
