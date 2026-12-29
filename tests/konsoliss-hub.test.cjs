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
  for(const key of ['bookings','messages','notifications','requests','payments','documents','addresses','claims','support','activity','search','actionTracking','actionBookingQuote','actionSourcing','actionFee','actionWarehouse','due','record','recentLimit'])assert.ok(copy['hub.'+key],locale+': '+key);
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
