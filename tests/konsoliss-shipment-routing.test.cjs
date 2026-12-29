const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

test('shipment delivery resolves only an authorized notice with a valid container',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/services/goodiesPushRouting.ts'),'utf8');
 const out={};
 vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
  exports:out,require:name=>{assert.equal(name,'../features/Goodies/notifications');return {};}
 });
 const owner='978b5c86-b44a-40eb-ab68-f56955bf7e14';
 const box='a1289ce8-a4e9-42b2-8622-2ed5027cdae2';
 const n={feature_name:'Konsoliss',id:'c230fbfc-4e70-4a22-850a-4f982adb92d5',user_id:owner,destination:'konsoliss',notification_type:'konsoliss_shipment_status',metadata:{container_id:box}};
 assert.equal(out.konsolissPushDestination(n,owner)?.noticeId,n.id);
 assert.equal(out.konsolissPushDestination(n,box),null);
 for(const metadata of [{},{piece_id:box},{container_id:'unavailable'}])
  assert.equal(out.konsolissPushDestination({...n,metadata},owner),null);
});
