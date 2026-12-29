const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const screen=read('src/screens/Konsoliss/KonsolissWarehouse.tsx');
const photos=read('src/screens/Konsoliss/KonsolissWarehousePhotos.tsx');
const migration=read('supabase/migrations/20261226072729_konsoliss_warehouse_paid_services_storage_photos_notifications.sql');
const notices=read('src/lib/notificationCopy.ts');
test('all warehouse and evidence labels cover the five application languages',()=>{
 for(const [source,name,length] of [[screen,'labels',100],[photos,'copy',9]]){
  const sourceObject=source.match(new RegExp('const '+name+'=({[\\s\\S]*?}) as const;'))[1];
  const value=Function('return ('+sourceObject+')')();
  assert.deepEqual(Object.keys(value),['en','fr','ht','es','zh-Hans']);
  for(const strings of Object.values(value)){assert.equal(strings.length,length);assert.ok(strings.every(s=>typeof s==='string'&&s.trim()));}
 }
});
test('owner detail, exact cents and quote versions are passed to server',()=>{
 assert.match(screen,/konsoliss_warehouse_package.*p_piece:selected,p_admin:false/);
 assert.match(screen,/konsoliss_warehouse_pay_service.*p_expected_cents:order\.quoted_cents,p_expected_version:order\.quote_version/);
 assert.match(screen,/konsoliss_warehouse_pay_storage.*p_expected_cents:fee\.due_cents,p_expected_paid_cents:fee\.paid_cents/);
 assert.match(screen,/STORAGE_PAYMENT_REQUIRED/);
 assert.ok(migration.includes("private.konsoliss_warehouse_storage_policies"));
});
test('evidence is private and signed only for the current authenticated account',()=>{
 assert.match(photos,/createSignedUrls\(key\.split/);
 assert.match(photos,/auth\.user\?\.id!==accountId/);
 assert.match(photos,/after\.user\?\.id!==accountId/);
 assert.match(photos,/filter\(p=>p\.state==='ready'\)/);
 assert.match(photos,/cachePolicy="none"/);
 assert.doesNotMatch(photos,/getPublicUrl|AsyncStorage/);
 assert.match(migration,/konsoliss-warehouse-evidence/);
});
test('inbox events navigate to the exact owned package and admin notices stay out of customer inbox',()=>{
 assert.match(read('src/screens/Main/mainNotificationsScreen.tsx'),/if\(warehouseRoute\)\{onNavigate\(warehouseRoute.screen,warehouseRoute.piece\)/);
 assert.match(read('src/shared/inbox/konsolissWarehouseNotices.ts'),/WAREHOUSE_NOTICE&&uuid\(piece\).*konsoliss\/package/);
 assert.match(read('App.tsx'),/target==='konsoliss\/package'.*setKonsolissNotice/);
 assert.match(read('src/features/Goodies/notifications.ts'),/notification_type\.not\.like\.konsoliss_admin_%/);
 const customerSection=migration.split("when 'carrier_accepted'")[1].split("else return;")[0];
 const copy=[...customerSection.matchAll(/title:='([^']+)';body:='([^']+)'/g)].flatMap(m=>[m[1],m[2]]);
 assert.ok(copy.length>=30);
 for(const string of copy)assert.ok(notices.includes(JSON.stringify(string)),string);
});
test('warehouse screens compile as TSX and original thin seals remain',()=>{
 for(const [source,file] of [[screen,'KonsolissWarehouse.tsx'],[photos,'KonsolissWarehousePhotos.tsx']]){
  const result=ts.transpileModule(source,{fileName:file,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
  assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);
 }
 assert.match(screen,/WarehouseSeal.*kind:'verified'\|'repacked'/);
 assert.match(screen,/strokeWidth=\{1\.35\}/);
});

test('preview data is opt-in by the existing demo gate, isolated from real package RPCs and signed photos',()=>{
 assert.match(screen,/const previewEnabled=props.fixtureOnly===true\|\|konsolissDemoEnabled\(\)/);
 assert.match(screen,/key=\{preview\?'sample':'live'\}/);
 assert.match(screen,/konsoliss_warehouse_preview_snapshot/);
 assert.match(screen,/konsoliss_warehouse_preview_save.*p_revision:revision.current/);
 assert.match(screen,/if\(fixtureOnly\)\{setData\(updated\);\}/);
 assert.doesNotMatch(screen,/preview_staff_step/);
 assert.doesNotMatch(screen,/useWarehousePhotoUrls|WarehousePhotoGallery|WarehouseSampleGallery|WarehousePhotoDisclosure|photo_path&&/);
 assert.match(screen,/<Icon name="box" color=\{t.mu\} size=\{34\}/);
 assert.match(screen,/Preview objects cannot be used in live requests/);
 const fixture=read('src/screens/Konsoliss/warehousePreview.ts');
 assert.doesNotMatch(fixture,/supabase\.|fetch\(|AsyncStorage|\.rpc\(/);
});
test('fixture warehouse preview walks registration, staff confirmation, receipt, quoted service, repack, storage, return and staging',()=>{
 const exports={};
 const source=read('src/screens/Konsoliss/warehousePreview.ts');
 Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
 const {makeWarehousePreview,applyWarehousePreview,previewNextAction,previewReturnFee}=exports;
 let data=makeWarehousePreview();
 const step=(name,args)=>{data=applyWarehousePreview(data,name,args);};
 const get=id=>data.packages.find(p=>p.id===id);
 assert.ok(data.packages.length>=9);assert.ok(data.packages.every(p=>p.id.startsWith('preview-')));
 assert.equal(previewReturnFee(30),500);assert.equal(previewReturnFee(50),800);
 step('konsoliss_warehouse_register',{p_order:'preview-booking',p_courier:'sf',p_tracking:'SAMPLE123',p_cbm:.05,p_description:'Sample carton',p_category:'general'});
 const p=data.packages[0].id;assert.equal(data.bookings[0].remaining_cbm,.85);
 assert.equal(previewNextAction(get(p)),'confirm');step('preview_staff_step',{p_piece:p});
 assert.equal(previewNextAction(get(p)),'receive');step('preview_staff_step',{p_piece:p});
 assert.ok(get(p).received_at);
 for(const kind of ['verify','repack']){
  step('konsoliss_warehouse_request_service',{p_piece:p,p_kind:kind});
  assert.equal(previewNextAction(get(p)),'quote_service');step('preview_staff_step',{p_piece:p});
  const order=get(p).services.find(s=>s.kind===kind);assert.equal(order.status,'quoted');
  assert.throws(()=>applyWarehousePreview(data,'konsoliss_warehouse_pay_service',{p_service:order.id,p_expected_cents:1,p_expected_version:1}));
  step('konsoliss_warehouse_pay_service',{p_service:order.id,p_expected_cents:order.quoted_cents,p_expected_version:1});
  assert.equal(previewNextAction(get(p)),'complete_service');step('preview_staff_step',{p_piece:p});
 }
 assert.ok(get(p).verified_at);assert.ok(get(p).repacked_at);
 step('konsoliss_warehouse_request_return',{p_piece:p,p_mode:'customer_courier',p_destination:'Sample return address'});
 assert.equal(get(p).shipping_cents,0);assert.equal(get(p).return_status,'quoted');
 step('konsoliss_warehouse_pay_return',{p_return:get(p).return_id,p_expected_cents:500});
 assert.equal(previewNextAction(get(p)),'prepare_pickup');step('preview_staff_step',{p_piece:p});assert.ok(get(p).return_pickup);step('preview_staff_step',{p_piece:p});assert.ok(get(p).warehouse_returned_at);
 const overdue='preview-005';assert.equal(previewNextAction(get(overdue)),null);
 step('konsoliss_warehouse_pay_storage',{p_piece:overdue,p_expected_cents:60,p_expected_paid_cents:0});
 assert.equal(get(overdue).storage.due_cents,0);step('preview_staff_step',{p_piece:overdue});
 assert.equal(get(overdue).allocation_status,'staged');step('preview_staff_step',{p_piece:overdue});assert.equal(get(overdue).allocation_status,'loaded');
 assert.throws(()=>applyWarehousePreview(data,'konsoliss_warehouse_request_return',{p_piece:overdue,p_mode:'customer_courier',p_destination:'Sample address'}));
 assert.equal(makeWarehousePreview().packages.length,11,'reset does not retain simulated mutations');
});

test('shared preview follows real explicit staff decisions and paid service/return gates',()=>{
 const exp={};Function('exports',ts.transpileModule(read('src/screens/Konsoliss/warehousePreview.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exp);
 let data=exp.makeWarehousePreview();const run=(action,args)=>data=exp.applyWarehousePreview(data,action,args);
 const get=id=>data.packages.find(p=>p.id===id),evidence='Test warehouse evidence documented';
 run('konsoliss_warehouse_register',{p_order:'preview-booking',p_courier:'ems',p_tracking:'TESTTRACK123',p_cbm:.1,p_description:'Test item',p_category:'general'});
 const id=data.packages[0].id;
 assert.throws(()=>run('konsoliss_warehouse_receive',{p_piece:id,p_length:50,p_width:50,p_height:40,p_kg:8}),/CARRIER_VERIFICATION_REQUIRED/);
 run('konsoliss_warehouse_verify_carrier',{p_piece:id,p_match:true,p_first_scan:new Date().toISOString(),p_evidence:evidence});
 run('konsoliss_warehouse_receive',{p_piece:id,p_length:50,p_width:50,p_height:40,p_kg:8});
 run('konsoliss_warehouse_request_service',{p_piece:id,p_kind:'verify'});
 const service=get(id).services[0];
 run('konsoliss_warehouse_quote_service',{p_service:service.id,p_cents:725,p_scope:'Inspection and condition report',p_expected_version:0});
 assert.throws(()=>run('konsoliss_warehouse_complete_service',{p_piece:id,p_kind:'verify',p_evidence:evidence}),/SERVICE_PAYMENT_REQUIRED/);
 assert.throws(()=>run('konsoliss_warehouse_pay_service',{p_service:service.id,p_expected_cents:250,p_expected_version:1}),/SERVICE_QUOTE_CHANGED/);
 run('konsoliss_warehouse_pay_service',{p_service:service.id,p_expected_cents:725,p_expected_version:1});
 run('konsoliss_warehouse_complete_service',{p_piece:id,p_kind:'verify',p_evidence:evidence});
 assert.ok(get(id).verified_at);assert.equal(get(id).photo_count,0);
 assert.throws(()=>run('preview_add_evidence',{p_piece:id}));assert.equal(get(id).photo_count,0);
 run('konsoliss_warehouse_request_return',{p_piece:id,p_mode:'customer_courier',p_destination:'Supplier test destination'});
 const ret=get(id).return_id;
 run('konsoliss_warehouse_quote_return',{p_return:ret,p_shipping_cents:0,p_evidence:evidence});
 assert.throws(()=>run('konsoliss_warehouse_release_return',{p_return:ret,p_evidence:evidence}));
 run('konsoliss_warehouse_pay_return',{p_return:ret,p_expected_cents:500});
 assert.throws(()=>run('konsoliss_warehouse_release_return',{p_return:ret,p_evidence:evidence}),/SECURE_COLLECTION_REQUIRED/);
 assert.throws(()=>run('konsoliss_warehouse_collect_return',{p_return:ret,p_code:'AAAAAAAAAAAAAAAAAAAA',p_scan:get(id).piece_reference,p_courier:'Test',p_waybill:'TEST123'}));
 run('konsoliss_warehouse_prepare_pickup',{p_return:ret});
 const code=get(id).return_pickup.preview_code;
 assert.throws(()=>run('konsoliss_warehouse_collect_return',{p_return:ret,p_code:'00000000000000000000',p_scan:get(id).piece_reference,p_courier:'Test',p_waybill:'TEST123'}));
 assert.throws(()=>run('konsoliss_warehouse_collect_return',{p_return:ret,p_code:code,p_scan:'WRONG',p_courier:'Test',p_waybill:'TEST123'}));
 run('konsoliss_warehouse_collect_return',{p_return:ret,p_code:code,p_scan:get(id).piece_reference,p_courier:'Test',p_waybill:'TEST123'});
 assert.equal(get(id).return_status,'released');assert.equal(get(id).return_pickup.preview_code,undefined);
 assert.throws(()=>run('konsoliss_warehouse_collect_return',{p_return:ret,p_code:code,p_scan:get(id).piece_reference,p_courier:'Test',p_waybill:'TEST123'}));

});
test('restored package navigation, compact picker, stripe and infinite scrolling',()=>{
 assert.match(screen,/originIndicator\(palette,'konsoliss',dark\?'dark':'light','notificationIndicator'/);
 assert.match(screen,/M15 6l-6 6 6 6/);
 assert.match(screen,/onEndReached=\{\(\)=>void loadMore\(\)\}/);
 assert.match(screen,/CourierMark/);assert.match(screen,/courierMatches/);
 assert.doesNotMatch(screen,/strip\(extra\[0\],/);assert.doesNotMatch(screen,/run\('konsoliss_warehouse_request_service'/);assert.doesNotMatch(screen,/button\(l\(74\)/);
 assert.doesNotMatch(screen,/Sample preview|Simulate staff/);
});

test('actual rendered warehouse list opens searchable courier picker and registers a fixture incoming package',async()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 assert.match(app.text(),/13 days in storage/);assert.doesNotMatch(app.text(),/Check rates/);assert.match(app.text(),/Track/);
 assert.doesNotMatch(app.text(),/Sample preview|Previous|Next|Simulate staff/);
 app.click(app.find('Add package')[0]);assert.match(app.text(),/Carrier information/);
 app.click(app.find('Shipping courier')[0]);assert.match(app.text(),/JD Logistics/);
 app.type('Search couriers','顺丰');assert.match(app.text(),/SF Express/);assert.doesNotMatch(app.text(),/JD Logistics/);
 app.click(app.buttons('SF Express')[0]);
 app.type('Tracking number','EXAMPLE12345');app.click(app.buttons('General')[0]);app.type('Description','Test camera bag');app.type('Declared CBM','0.05');app.type('Declared value (USD)','25');
 const add=app.buttons('Add')[0];assert.equal(add.props.disabled,false);app.click(add);
 await new Promise(setImmediate);app.update();assert.match(app.text(),/EXAMPLE12345/);assert.match(app.text(),/Pending carrier check/);
 app.dispose();
});

test('Add enables with only courier, tracking number and category and creates an incoming parcel',async()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 app.click(app.find('Add package')[0]);
 assert.equal(app.buttons('Add')[0].props.disabled,true);
 app.click(app.find('Shipping courier')[0]);app.click(app.buttons('SF Express')[0]);
 assert.equal(app.buttons('Add')[0].props.disabled,true);
 app.type('Tracking number','MINIMAL12345');
 assert.equal(app.buttons('Add')[0].props.disabled,true);
 app.click(app.buttons('General')[0]);
 assert.equal(app.buttons('Add')[0].props.disabled,false);
 app.click(app.buttons('Add')[0]);await new Promise(setImmediate);app.update();
 assert.match(app.text(),/Pending carrier check/);assert.match(app.text(),/MINIMAL12345/);
 const row=app.buttons('Awaiting reviewSF Express MINIMAL12345External purchases')[0];assert.ok(row);app.click(row);
 assert.match(app.text(),/0.02 CBM reserved · Awaiting measurement/);
 app.dispose();
});

test('unknown declarations reserve only paid capacity, reconcile measured receipt and release rejected reservations',()=>{
 const exp={};Function('exports',ts.transpileModule(read('src/screens/Konsoliss/warehousePreview.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exp);
 let data=exp.makeWarehousePreview();const run=(action,args)=>data=exp.applyWarehousePreview(data,action,args);
 const register={p_order:'preview-booking',p_courier:'sf',p_tracking:'MINIMAL123',p_category:'general',p_cbm:null,p_value:null,p_description:null};
 assert.throws(()=>run('konsoliss_warehouse_register',{...register,p_category:null}),/INVALID_PACKAGE_DECLARATION/);
 assert.throws(()=>run('konsoliss_warehouse_register',{...register,p_order:'unpaid'}),/PAID_CBM_REQUIRED/);
 run('konsoliss_warehouse_register',register);const pkg=data.packages[0];
 assert.equal(pkg.cbm_reserved_only,true);assert.equal(pkg.declared_cbm,.02);assert.equal(pkg.declared_value_usd,null);assert.equal(pkg.description,null);assert.equal(data.bookings[0].remaining_cbm,.88);
 run('konsoliss_warehouse_register',register);assert.equal(data.packages[0].id,pkg.id);assert.equal(data.bookings[0].remaining_cbm,.88);
 run('konsoliss_warehouse_register',{...register,p_tracking:'FULLCAPACITY',p_cbm:.88});const blocking=data.packages[0];
 assert.throws(()=>run('konsoliss_warehouse_register',{...register,p_tracking:'EXCEEDING'}),/PAID_CBM_INSUFFICIENT/);
 run('konsoliss_warehouse_verify_carrier',{p_piece:pkg.id,p_match:true,p_first_scan:new Date().toISOString(),p_evidence:'Carrier address and ownership checked'});
 const receive={p_piece:pkg.id,p_length:50,p_width:50,p_height:40,p_kg:8};
 assert.throws(()=>run('konsoliss_warehouse_receive',receive),/PAID_CBM_INSUFFICIENT/);
 run('konsoliss_warehouse_cancel_incoming',{p_piece:blocking.id});
 run('konsoliss_warehouse_receive',receive);
 assert.equal(data.packages.find(p=>p.id===pkg.id).measured_cbm,.1);assert.equal(data.bookings[0].remaining_cbm,.8);
});

test('Wantiss signature button opens and dismisses the shared popup without an inline expansion',()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 assert.equal(app.find('Notifications').length,0);
 app.click(app.find('More')[0]);
 assert.ok(app.find('Notifications').length);assert.ok(app.find('Wallet').length);assert.equal(app.buttons('Warehouse address').length,0);assert.equal(app.buttons('Refresh').length,0);
 app.click(app.buttons('Cancel').at(-1));assert.equal(app.find('Notifications').length,0);
 app.click(app.buttons('Returned')[0]);assert.match(app.text(),/Returned package/);
 app.click(app.find('More')[0]);app.click(app.buttons('Cancel').at(-1));
 assert.equal(app.find('Notifications').length,0);
 app.dispose();
 assert.match(screen,/<KonsolissQuickMenu visible=\{menu\}/);
 assert.match(screen,/width:5,height:5[\s\S]*width:7,height:7[\s\S]*width:10,height:10/);
 assert.doesNotMatch(screen,/extraActions=/);
});

test('detail summary retains original completed seals without a package photo gallery',()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 const packageRow=app.buttons('12 days in storageYuan Tong DEMO-004001External purchases · repacked carton')[0];
 assert.ok(packageRow,'repacked fixture row must be tappable');app.click(packageRow);
 assert.ok(app.find('Verified · Completed').length);assert.ok(app.find('Repacks · Completed').length);
 assert.doesNotMatch(app.text(),/Verified · Completed|Repacks · Completed|Before repacking/);
 assert.match(app.text(),/0.1 CBM/);assert.match(app.text(),/8 kg/);
 assert.doesNotMatch(app.text(),/Package photos|Before repacking|No warehouse photos/);
 app.dispose();
});

test('ordinary parcels have no empty photos section',()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 app.click(app.buttons('7 days in storageYun Da DEMO-002001Hand-woven tote bag')[0]);
 assert.doesNotMatch(app.text(),/Package photos|No warehouse photos/);
 app.dispose();
});

test('return page uses approved payment-before-release sentence',()=>{
 assert.match(screen,/Payment required before release, even if you use your own courier\./);
 assert.doesNotMatch(screen,/even if you send your own courier/);
});

test('own courier form does not ask for supplier address and arranged shipping is disabled',async()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 app.click(app.buttons('7 days in storageYun Da DEMO-002001Hand-woven tote bag')[0]);
 app.click(app.buttons('Return to supplier')[0]);
 assert.match(app.text(),/Currently unavailable/);
 assert.equal(app.buttons('Courier arranged by Wantiss · Currently unavailable')[0].props.disabled,true);
 assert.doesNotMatch(app.text(),/Supplier return address and contact/);
 assert.equal(app.buttons('Request return')[0].props.disabled,false);
 app.click(app.buttons('Request return')[0]);await new Promise(setImmediate);app.update();
 assert.match(app.text(),/Awaiting payment/);assert.match(app.text(),/Paid directly to your courier/);
 app.dispose();
});

test('ready fixture exposes collection code on explicit tap and displays return pickup details',async()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 app.click(app.buttons('3 days in storageYuan Tong DEMO-011001Supplier return ready')[0]);
 assert.match(app.text(),/Ready for collection/);assert.match(app.text(),/Pickup address/);
 assert.doesNotMatch(app.text(),/AABBCCDDEEFF00112233/);
 app.click(app.buttons('Show collection code')[0]);await new Promise(setImmediate);app.update();
 assert.match(app.text(),/AABBCCDDEEFF00112233/);
 assert.match(app.text(),/Copy code/);
 app.dispose();
});

test('live and preview warehouse notifications resolve distinct, validated routes and preserve read state isolation',async()=>{
 const exports={};const previewExports={};
 Function('exports',ts.transpileModule(read('src/screens/Konsoliss/warehousePreview.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(previewExports);
 let demo=true;const calls=[];
 const id='aabbccdd-eeff-1122-3344-556677889900';
 const api={rpc:async(name,args)=>{calls.push({name,args});return {data:[{id,piece_id:'preview-009',event:'carrier_accepted',created_at:'2026-12-26T01:00:00Z',read:false}],error:null}}};
 Function('require','exports',ts.transpileModule(read('src/shared/inbox/konsolissWarehouseNotices.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{
  if(name==='../../lib/supabase')return {supabase:api};
  if(name.includes('konsolissPreviewScenarios'))return {konsolissDemoEnabled:()=>demo};
  if(name.includes('warehousePreview'))return previewExports;
  throw Error(name);
 },exports);
 const live={notification_type:exports.WAREHOUSE_NOTICE,metadata:{piece_id:id}},sample={notification_type:exports.PREVIEW_WAREHOUSE_NOTICE,metadata:{piece_id:'preview-009'}};
 assert.deepEqual(exports.warehouseNoticeTarget(live),{screen:'konsoliss/package',piece:id});
 assert.deepEqual(exports.warehouseNoticeTarget(sample),{screen:'konsoliss/preview-package',piece:'preview-009'});
 assert.equal(exports.warehouseNoticeTarget({...live,metadata:sample.metadata}),null);
 assert.equal(exports.warehouseNoticeTarget({...sample,metadata:live.metadata}),null);
 assert.equal(exports.warehouseNoticeTarget(sample,false),null);
 const notices=await exports.loadKonsolissPreviewNotices(id);assert.equal(notices[0].title,'Konsoliss package confirmed');assert.equal(notices[0].read,false);
 await exports.markKonsolissPreviewNoticeRead(id,notices[0].id);assert.equal(calls[1].name,'konsoliss_warehouse_preview_notice_read');assert.deepEqual(calls[1].args,{p_expected_owner:id,p_notice:id});
 demo=false;assert.deepEqual(await exports.loadKonsolissPreviewNotices(id),[]);assert.equal(calls.length,2);await assert.rejects(()=>exports.markKonsolissPreviewNoticeRead(id,null));
 assert.match(read('App.tsx'),/target==='konsoliss\/preview-package'.*konsolissDemoEnabled\(\).*isWarehousePreviewPieceId/);
 assert.match(read('src/shared/inbox/useUnreadSummary.ts'),/allUnread=\[\.\.\.notices,\.\.\.previewNotices.filter/);
 assert.match(read('src/screens/Main/mainNotificationsScreen.tsx'),/markKonsolissPreviewNoticeRead\(auth.user.id,n.id\)/);
});

test('an exact preview notification opens the confirmed incoming package directly and back returns to inbox',()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true,initialPieceId:'preview-009'});
 assert.match(app.text(),/Package details/);
 assert.match(app.text(),/DEMO-009001/);
 assert.doesNotMatch(app.text(),/DEMO-008001|Stored items/);
 app.click(app.find('Close')[0]);assert.ok(app.events.includes('back'));
 app.dispose();
});

test('notification inbox, unread summary and stand-alone routing compile',()=>{
 for(const file of ['App.tsx','src/screens/Main/mainNotificationsScreen.tsx','src/shared/inbox/useUnreadSummary.ts','src/shared/inbox/konsolissWarehouseNotices.ts','src/features/konsoliss/KonsolissStandaloneEntry.tsx']){
  const result=ts.transpileModule(read(file),{fileName:file,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
  assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[],file);
 }
});

test('warehouse quoted verification opens shared checkout and returns to the exact package',async()=>{
 const h=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 const row=h.buttons('4 days in storageYuan Tong DEMO-003001Round-neck sweatshirt')[0];assert.ok(row);h.click(row);
 h.click(h.buttons('Review and pay · USD 2.50')[0]);assert.match(h.text(),/Wantiss Wallet/);
 h.click(h.buttons('Continue')[0]);h.click(h.buttons('Pay · USD 2.50')[0]);await new Promise(setImmediate);h.update();
 assert.match(h.text(),/Payment steps completed/);h.click(h.buttons('Back to package')[0]);assert.match(h.text(),/Warehouse service in progress/);h.dispose();
});
test('new warehouse charge screens compile and enforce existing RPC and owner checks',()=>{
 const file=read('src/screens/Konsoliss/WarehouseChargeCheckout.tsx');const out=ts.transpileModule(file,{fileName:'WarehouseChargeCheckout.tsx',reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
 assert.deepEqual(out.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);
 assert.match(file,/get_my_wallet_access_status/);assert.match(file,/walletAccess==='active'/);assert.doesNotMatch(screen,/supabase\.rpc\(charge\.rpc/);assert.match(file,/if\(!illustrative\|\|lock.current/);assert.match(file,/konso.collectionClosed/);
 assert.match(file,/CheckoutWalletRecovery/);assert.match(file,/await settle\(\)/);
});

test('ordinary customer parcel offers neither verification nor repackaging initiation',()=>{
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true});
 app.click(app.buttons('7 days in storageYun Da DEMO-002001Hand-woven tote bag')[0]);
 assert.doesNotMatch(app.text(),/Request verification|Request repackaging/);
 assert.match(app.text(),/Return to supplier/);app.dispose();
});

test('warehouse-required services expose payment but never customer initiation or cancellation',()=>{
 assert.doesNotMatch(screen,/run\('konsoliss_warehouse_(request|cancel)_service'/);
 const app=require('./helpers/konsoliss-runtime.cjs')({warehouse:true,initialPieceId:'preview-003'});
 assert.match(app.text(),/Verification · Required by warehouse/);
 assert.doesNotMatch(app.text(),/Cancel service request|Request verification|Request repackaging/);
 assert.ok(app.buttons('Review and pay · USD 2.50')[0]);
 assert.equal(app.buttons('Return to supplier')[0].props.disabled,true);app.dispose();
});
test('quick menu contains no raw JSX text children under native views',()=>{
 const file='src/screens/Konsoliss/KonsolissQuickMenuView.tsx';
 const src=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const invalid=[];function visit(n){if(ts.isJsxText(n)&&ts.isJsxElement(n.parent)&&['View','Pressable','ScrollView','Modal'].includes(n.parent.openingElement.tagName.getText(src))){const raw=n.getText(src);if(raw.split(/\\r?\\n/).length===1?raw.length>0:raw.trim().length>0)invalid.push(raw)}ts.forEachChild(n,visit)}visit(src);assert.deepEqual(invalid,[]);
});
