const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function load(file,imports={}){
 const result=ts.transpileModule(read(file),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 assert.equal(result.diagnostics.filter(x=>x.category===ts.DiagnosticCategory.Error).length,0);
 const mod={exports:{}};
 new Function('require','module','exports',result.outputText)(name=>{assert.ok(Object.hasOwn(imports,name),name);return imports[name]},mod,mod.exports);
 return mod.exports;
}
const model=load('src/lib/generalFavsShopMedia.ts');
const {generalFollowingShopMedia, generalShopGradientDirection}=model;
test('live shop media uses only server booleans, including legacy and unavailable rows',()=>{
 for(const [shop,expected] of [[undefined,'none'],[{live:false},'none'],[{live:false,photo_motion:false},'none'],[{live:true,photo_motion:false},'live'],[{live:false,photo_motion:true},'video'],[{live:true,photo_motion:true},'both'],[{live:true},'live'],[{live:1,photo_motion:'true'},'none']]){
  assert.equal(generalFollowingShopMedia(shop),expected);
 }
});
test('gradient directions vary by stable business ID without shifting on re-render',()=>{
 const ids=Array.from({length:64},(_,i)=>'29726c12-083a-48bc-92af-'+i.toString(16).padStart(12,'0'));
 const directions=ids.map(generalShopGradientDirection);
 assert.ok(new Set(directions.map(JSON.stringify)).size>=40);
 for(const [i,d] of directions.entries()){
  assert.deepEqual(d,generalShopGradientDirection(ids[i]));
  const [x1,y1,x2,y2]=[d.x1,d.y1,d.x2,d.y2].map(parseFloat);
  for(const n of [x1,y1,x2,y2])assert.ok(n>=0&&n<=100);
  assert.ok(Math.abs(x1+x2-100)<0.011&&Math.abs(y1+y2-100)<0.011);
  assert.ok(x1!==x2||y1!==y2);
 }
 assert.ok(directions.some(d=>d.y1==='0.00%')&&directions.some(d=>d.y1==='100.00%'));
 assert.ok(directions.some(d=>d.x1==='0.00%')&&directions.some(d=>d.x1==='100.00%'));
});
test('combined live ring renders the existing palette, exact geometry and unique SVG references',()=>{
 let instance=0;
 const react={createElement:(type,props,...children)=>({type,props:props??{},children}),useId:()=>':r'+(++instance)+':'};
 const {GeneralFollowingGradientShopAvatar:avatar}=load('src/screens/Main/home/GeneralFollowingGradientShopAvatar.tsx',{
  react,'react-native':{View:'View'},'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle',Defs:'Defs',LinearGradient:'LinearGradient',Stop:'Stop'},
  './homeConstants':{GOLD:'#DAAE67',LAVENDER:'#A789B1'},'./discovery/PreviewFollowingPost':{FollowingAvatar:'Avatar'},
  '../../../lib/generalFavsShopMedia':model
 });
 const flatten=node=>[node,...(node.children??[]).filter(x=>x&&typeof x==='object').flatMap(flatten)];
 const a={shop:{sellerId:'shop-A'},identity:{name:'Shop A',uri:'https://example.com/image'}};
 const first=flatten(avatar(a)),second=flatten(avatar(a));
 const gradient=first.find(x=>x.type==='LinearGradient'),ring=first.find(x=>x.type==='Circle');
 assert.deepEqual(first.filter(x=>x.type==='Stop').map(x=>x.props.stopColor),['#A789B1','#DAAE67']);
 assert.equal(ring.props.stroke,'url(#'+gradient.props.id+')');
 assert.equal(ring.props.r,23);assert.equal(ring.props.strokeWidth,1.5);
 assert.equal(first[0].props.style.width,48);assert.equal(first.find(x=>x.type==='Avatar').props.size,43);
 assert.deepEqual(first.find(x=>x.type==='Avatar').props.identity,a.identity);
 assert.notEqual(gradient.props.id,second.find(x=>x.type==='LinearGradient').props.id);
 assert.equal(first.find(x=>x.type==='Svg').props.pointerEvents,'none');
});
test('live feed consumes shop-level RPC eligibility and preserves the original single-color avatar and routing',()=>{
 const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx');
 assert.match(feed,/generalFollowingShopMedia\(data\)/);
 assert.match(feed,/media==='both'\?<GeneralFollowingGradientShopAvatar[^\n]+:<PreviewFollowingShopAvatar/);
 assert.match(feed,/onPress=\{\(\)=>goShop\(shop.sellerId\)\}/);
 assert.match(read('src/lib/generalFavs.ts'),/photo_motion\?:boolean/);
});
test('additive database migration retains every original visibility, auth, live and return rule',()=>{
 const dir='supabase/migrations/',file=fs.readdirSync(path.join(root,dir)).find(x=>x.endsWith('_wantiss_general_favs_shop_media.sql'));
 assert.ok(file);
 const original=read(dir+'20261219034753_wantiss_general_favs_service_completion.sql').split('create or replace function public.wantiss_general_favs(m uuid,')[1];
 const next=read(dir+file).split('create or replace function public.wantiss_general_favs(m uuid,')[1];
 assert.match(next,/and not x.authored\s+and exists\(select 1 from wantiss_import_private.general_catalogue_media a/);
 assert.match(next,/gm.state='ready'/);
 assert.match(next,/where a.product_id=x.id offset 1 limit 1\)\) photo_motion/);
 assert.equal(next.replace(/,\n  -- A shop qualifies[\s\S]*? photo_motion/,''),original);
});
