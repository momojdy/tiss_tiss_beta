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
 assert.match(read('src/screens/Main/mainNotificationsScreen.tsx'),/konsoliss_warehouse_status.*konsoliss\/package/);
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
