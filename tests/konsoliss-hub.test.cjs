const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../src/screens/Konsoliss');
const {emptyHub,fixtureHub,noticeTarget,searchHub,previewHubApi,uuid}=require(path.join(root,'hub/model.ts'));
const {konsolissLocaleDefaults}=require(path.join(root,'cms/catalog.ts'));
const id='a1234567-1234-4567-8123-123456789012';
test('notifications route known scoped record IDs only',()=>{
 assert.deepEqual(noticeTarget({metadata:{order_id:id}}),{kind:'bookings',id,bookingKind:'order'});
 assert.deepEqual(noticeTarget({notification_type:'konsoliss_sourcing_updated',metadata:{request_id:id}}),{kind:'sourcing',id});
 assert.deepEqual(noticeTarget({metadata:{konsoliss_ticket_id:id}}),{kind:'ticket',id});
 assert.deepEqual(noticeTarget({metadata:{konsoliss_document_id:id}}),{kind:'document',id});
 assert.deepEqual(noticeTarget({metadata:{request_id:id,url:'https://example.com'}}),{kind:'none'});
 assert.equal(uuid('../invalid'),false);
});
test('Hub searches current owner records and deduplicates matching IDs',()=>{
 const d=emptyHub(), r={id,title:'Booking KS-1024',target:{kind:'bookings'},reference:'REF-123'};
 d.bookings=[r];d.activity=[r];d.documents=[r];
 assert.equal(searchHub(d,'  REF-123 ').length,1);
 assert.equal(searchHub(d,'').length,0);
 assert.equal(searchHub(emptyHub(),'KS-1024').length,0);
});
test('illustrative content never mutates preview data',async()=>{
 const before=JSON.stringify(fixtureHub);
 await previewHubApi.createTicket('preview','x','y',id);
 await previewHubApi.reply('preview','ticket-example','x',id);
 assert.equal(JSON.stringify(await previewHubApi.load('preview')),before);
});
test('all five locales include the Hub CMS keys',()=>{
 for(const locale of ['en','fr','ht','es','zh-Hans']){
  const copy=konsolissLocaleDefaults(locale);
  for(const key of ['bookings','messages','notifications','requests','payments','documents','addresses','claims','support','activity','search','actionTracking','actionBookingQuote','actionSourcing','actionFee','actionWarehouse','due','record','recentLimit','walletActivity','verifiedPayments','walletPaymentInfo','verifiedPaymentInfo','bookingPayment','sourcingPayment','originalPaid','refundedAmount','debit','credit','loadOlder','allLoadedDates','shareLoadedStatement','loadedRecordsOnly'])assert.ok(copy['hub.'+key],locale+': '+key);
 }
});
test('live adapter has explicit feature and owner scoping; Hub dock does not open a quick menu',()=>{
 const api=fs.readFileSync(path.join(root,'hub/api.ts'),'utf8');
 const home=fs.readFileSync(path.join(root,'konsolissHomeScreen.tsx'),'utf8');
 assert.match(api,/\.eq\('user_id',uid\)\.ilike\('feature_name','konsoliss'\)/);
 assert.match(api,/\.eq\('customer_id',uid\)\.eq\('published',true\)/);
 assert.match(home,/else enterHub\(\)/);
 assert.match(home,/initialView=\{sh==='orders'\?'bookings'/);
});
test('publication guard uses the existing generated file path in BEFORE UPDATE',()=>{
 const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261229015246_konsoliss_hub_guard_existing_document_path.sql'),'utf8');
 assert.match(sql,/o\.name=old\.storage_path/);
 assert.doesNotMatch(sql,/o\.name=new\.storage_path/);
 assert.match(sql,/Upload a private PDF before publication/);
 assert.match(sql,/konsoliss_hub_document/);
});
test('payment cursors preserve time precision and reject injected filter values',()=>{
 const {cursorFilter,mergePaymentRows}=require(path.join(root,'hub/model.ts'));
 const date='2026-12-29T01:02:03.123456+00:00';
 assert.equal(cursorFilter({date,id},'paid_at','request_id'),'paid_at.lt.'+date+',and(paid_at.eq.'+date+',request_id.lt.'+id+')');
 assert.throws(()=>cursorFilter({date:'2026-12-29,or.true',id},'paid_at','request_id'));
 assert.throws(()=>cursorFilter({date,id:'x'},'created_at','id'));
 const a={id:'wallet:'+id,title:'x',date,target:{kind:'none'}};
 assert.equal(mergePaymentRows([a],[{...a,title:'updated'}]).length,1);
 assert.equal(mergePaymentRows([a],[{...a,title:'updated'}])[0].title,'updated');
});
test('marking the same notice read twice never decrements the badge twice',()=>{
 const {readNoticeInData}=require(path.join(root,'hub/model.ts'));
 const d=emptyHub(),r={id,noticeId:id,unread:true,title:'Notice',target:{kind:'none'}};
 d.unread=5;d.notifications=[r];d.activity=[r];
 const updated=readNoticeInData(readNoticeInData(d,id),id);
 assert.equal(updated.unread,4);assert.equal(updated.notifications[0].unread,false);assert.equal(updated.activity[0].unread,false);
});
test('payment adapter pages by stable source cursor and keeps ledger and verified records separate',async()=>{
 const ts=require('typescript'),model=require(path.join(root,'hub/model.ts')),code=ts.transpileModule(fs.readFileSync(path.join(root,'hub/api.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const calls=[],date='2026-12-29T00:00:00.123456+00:00',uid='a1234567-1234-4567-8123-123456789013';
 const key=i=>'b1234567-1234-4567-8123-'+String(i).padStart(12,'0');
 const records=Array.from({length:101},(_,i)=>({id:key(101-i),created_at:date,direction:'debit',wallet_amount:2,wallet_currency:'USD',status:'completed'}));
 const datasets={wallet_transactions:records,konsoliss_booking_orders:[{id:key(201),paid_at:date,paid_cents:13000,verified_payment_reference:'private-reference',status:'reserved'},{id:key(202),paid_at:date,paid_cents:2000,verified_payment_reference:'   ',status:'reserved'}],konsoliss_sourcing_payments:[{request_id:key(301),paid_at:date,status:'partially_refunded',amount_cents:1000,effective_amount_cents:1500,refunded_cents:500}]};
 const mock={auth:{getUser:async()=>({data:{user:{id:uid}},error:null})},from(table){const log={table,ops:[]};calls.push(log);const q={then(resolve){const rows=table==='wallet_transactions'&&log.ops.some(op=>op[0]==='or')?records.slice(100):datasets[table];resolve({data:rows,error:null});}};for(const name of ['select','eq','ilike','not','neq','gt','in','or','order','limit'])q[name]=(...args)=>{log.ops.push([name,...args]);return q;};return q;}};
 const m={exports:{}};new Function('require','module','exports',code)(name=>name==='../../../lib/supabase'?{supabase:mock}:name==='./model'?model:name==='../supportApi'?{sendKonsolissSupport(){throw Error('must not write')}}:name.startsWith('.')?require(path.resolve(root,'hub',name+'.ts')):require(name),m,m.exports);
 const api=m.exports.hubApi;
 const first=await api.loadPayments(uid,'wallet',model.firstPaymentPage('wallet'));
 assert.equal(first.rows.length,100);assert.equal(first.next.wallet.id,key(2));
 const older=await api.loadPayments(uid,'wallet',first.next);
 assert.equal(older.rows.length,1);assert.deepEqual(older.next,{});
 assert.equal(model.mergePaymentRows(first.rows,older.rows).length,101);
 const verified=await api.loadPayments(uid,'records',model.firstPaymentPage('records'));
 assert.equal(verified.rows.length,2);assert.ok(verified.rows.every(r=>!r.id.startsWith('wallet:')));
 assert.equal(verified.rows.find(r=>r.titleKey==='bookingPayment').amount,'USD 130.00');
 const sourcing=verified.rows.find(r=>r.titleKey==='sourcingPayment');
 assert.equal(sourcing.amount,'USD 15.00');assert.equal(sourcing.originalAmount,'USD 10.00');assert.equal(sourcing.refundedAmount,'USD 5.00');
 assert.ok(!JSON.stringify(verified).includes('private-reference'));
 assert.ok(calls.filter(c=>c.table==='wallet_transactions').every(c=>c.ops.some(o=>o[0]==='eq'&&o[1]==='user_id'&&o[2]===uid)&&c.ops.some(o=>o[0]==='ilike'&&o[1]==='feature_name'&&o[2]==='konsoliss')));
 assert.ok(calls.filter(c=>c.table!=='wallet_transactions').every(c=>c.ops.some(o=>o[0]==='eq'&&o[1]==='customer_id'&&o[2]===uid)));
 await assert.rejects(api.loadPayments(id,'wallet',model.firstPaymentPage('wallet')),/Account changed/);
});

test('approved Hub full-screen presentation retains the booking card and all action groups',()=>{
 const hub=fs.readFileSync(path.join(root,'hub/KonsolissHub.tsx'),'utf8');
 const home=fs.readFileSync(path.join(root,'konsolissHomeScreen.tsx'),'utf8');
 assert.match(hub,/testID="hub-booking-summary"[^\n]*backgroundColor:'#A90E02'/);
 assert.match(hub,/const primary:HubPage\[\]=\['messages','notifications','requests','payments'\]/);
 assert.match(hub,/const secondary:HubPage\[\]=\['documents','addresses','claims','support'\]/);
 assert.match(hub,/testID="hub-standard-header"[^\n]*height:100/);
 assert.match(hub,/testID="hub-back"[^\n]*onPress=\{back\}/);
 assert.match(hub,/testID="hub-standard-header-stripe"[^\n]*height:20,backgroundColor:stripe/);
 assert.match(hub,/originIndicator\(palette,'konsoliss',dark\?'dark':'light','notificationIndicator'/);
 assert.match(hub,/compact&&r.due\?text/);
 assert.match(hub,/compact&&r.detail&&r.amount\?text/);
 assert.match(home,/sh!=='hub'&&!hubReturn&&sh!=='load'&&sh!=='sourcing'/);
 assert.match(home,/stripeOverride=\{konsoStripe\}/);
});

test('Hub opens owner-scoped expandable bookings and keeps historical samples isolated',()=>{
 const home=fs.readFileSync(path.join(root,'konsolissHomeScreen.tsx'),'utf8');
 const book=fs.readFileSync(path.join(root,'KonsolissBookSpace.tsx'),'utf8');
 const sample=fs.readFileSync(path.join(root,'KonsolissShipmentSamples.tsx'));
 assert.doesNotMatch(home+book,/showShipmentSamples|showSampleShipments|KonsolissShipmentSamples/);
 assert.match(book,/accessibilityState=\{\{expanded\}\}/);
 assert.equal(require('node:crypto').createHash('sha256').update(sample).digest('hex'),'6252a1e19bf1191429322e7a5f67b3e5a858ea3bf8d168f2edf10a8ad9601069','original pre-Hub sample UI must not be redesigned');
 assert.match(book,/\.eq\('customer_id',owner\)/);
 assert.match(book,/initialQuoteId\)exceptions=exceptions\.eq\('id',initialQuoteId\)/);
});
test('the guide ships all three visuals without requiring an online CMS image',()=>{
 const guide=fs.readFileSync(path.join(root,'sourcing/ShopGuide.tsx'),'utf8');
 for(const name of ['guide-open.png','guide-marketplace.png']){
  const image=fs.readFileSync(path.join(root,'sourcing',name));
  assert.equal(image.toString('ascii',1,4),'PNG');
  assert.ok(image.readUInt32BE(16)>=390);
  assert.ok(guide.includes("require('./"+name+"')"));
 }
 assert.match(guide,/paired&&step.slot==='copy'\?1:0/);
 assert.match(guide,/remote=!!url&&!failed.includes\(url\)/);
});
test('the conversation composer stays outside the scrolling messages and sheet stripes stay off',()=>{
 const source=file=>fs.readFileSync(path.join(root,file),'utf8');
 const chat=source('hub/KonsolissHub.tsx');
 const start=chat.indexOf('testID="hub-conversation"');
 assert.ok(start>0&&chat.indexOf('testID="hub-composer"')>chat.indexOf('</ScrollView>',start));
 assert.match(chat,/hub-standard-header-stripe/);
 assert.doesNotMatch(source('konsolissHomeScreen.tsx'),/konsoliss-request-header-stripe/);
 assert.doesNotMatch(source('cbm/document.ts'),/capacityStripe/);
 assert.doesNotMatch(source('konso/KonsoScreen.tsx'),/refreshing=\{busy\}/);
 assert.match(source('konso/KonsoScreen.tsx'),/busy&&!illustrative\?<ActivityIndicator size="small"/);
});

test('support references use the selected owner record, with no freeform data',()=>{
 const {chatReferences,supportReference}=require(path.join(root,'hub/model.ts'));
 const data=emptyHub(),target={id,kind:'warehouse'};
 data.bookings.push({id,target,title:'Box',detail:'personal information'});
 data.actions.push({id:'fee',target},{id:'external',target:{kind:'document',id}});
 assert.equal(chatReferences(data).length,1);
 assert.equal(supportReference(chatReferences(data)[0]),'Package · '+id);
});
test('pending reviews count down from server time and expire',()=>{
 const {pendingTime,pendingRows,pendingLabels}=require(path.join(root,'hub/model.ts'));
 const now='2026-01-01T00:00:00Z';
 const row={id,expires:'2026-01-01T00:30:00Z',route:'HT',cents:123};
 const [r]=pendingRows({now,rows:[row]});
 assert.equal(r.target.bookingKind,'draft');
 assert.equal(pendingTime(r.deadline,r.deadline-1800000),'30:00');
 assert.equal(pendingTime(r.deadline,r.deadline-1800001),'30:00');
 assert.equal(pendingTime(r.deadline,r.deadline+10),'00:00');
 assert.deepEqual(pendingRows({now:row.expires,rows:[row]}),[]);
 assert.equal(new Set(['en','fr','ht','es','zh-Hans'].map(l=>pendingLabels(l)[0])).size,5);
});
test('Pay Later keeps requested volume distinct from price, weight and entitlement',()=>{
 const {pendingRows,pendingAmount}=require(path.join(root,'hub/model.ts'));
 const row={id,expires:'2026-01-01T00:30:00Z',route:'HT',cents:37900,chargeable_cbm:1.2};
 const make=physical_cbm=>pendingRows({now:'2026-01-01T00:00:00Z',rows:[{...row,physical_cbm}]})[0];
 assert.equal(pendingAmount(make(.5),'en'),'0.5 CBM · USD 379.00');
 assert.equal(pendingAmount(make(.021231),'fr'),'0,021231 CBM · USD 379,00');
 for(const input of [null,0,NaN,-1,69,undefined])assert.equal(pendingAmount(make(input),'en'),'USD 379.00');
});
test('thread actions reuse General, hide stripes only in chat and refresh server-backed state',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.match(read('ChatTools.tsx'),/shared\/messaging\/ConversationMessageActions/);
 assert.match(read('ChatTools.tsx'),/selected.mine&&!selected.original/);
 assert.match(read('hub/KonsolissHub.tsx'),/hideStripe=\{!!ticketId\}/);
 assert.match(read('sourcing/KonsolissSourcingFlow.tsx'),/hideStripe=\{page==='messages'\}/);
 for(const file of ['hub/api.ts','sourcing/api.ts']){
  assert.match(read(file),/konsoliss_chat_action/);
  assert.match(read(file),/read_at,recalled_at,reply_to_id/);
 }
});
test('booking and checkout labels retain locale fallback and the date placeholder',()=>{
 const {bookingCopy}=require(path.join(root,'bookingCopy.ts'));
 assert.equal(bookingCopy('fr','Purchased space'),'Espace acheté');
 for(const locale of ['fr','es','ht','zh-Hans']){
  assert.notEqual(bookingCopy(locale,'Booking details'),'Booking details');
  assert.match(bookingCopy(locale,'{count} weeks ago'),/\{count\}/);
  assert.notEqual(bookingCopy(locale,'Price summary'),'Price summary');
 }
 assert.equal(bookingCopy('en','Reserved'),'Reserved');
});
