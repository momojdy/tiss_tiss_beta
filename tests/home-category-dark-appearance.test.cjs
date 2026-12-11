'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {REVISION,NAMES,gradient,maskFor}=require('../scripts/home-category-gradient-mask.cjs');
const masks=require('../src/lib/homeCategoryGradientMasks.json');
const root=path.resolve(__dirname,'..');
const icon=fs.readFileSync(path.join(root,'src/lib/HomeCategoryIcon.tsx'),'utf8');
const contract=fs.readFileSync(path.join(root,'src/lib/homeCarouselContract.ts'),'utf8');
function covered(path,x,y){
 for(const m of path.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g)){
  const [left,top,w,h]=m.slice(1,5).map(Number);
  if(x>=left&&x<left+w&&y>=top&&y<top+h)return true;
 }
 return false;
}
test('Main category masks cover the exact 20 pinned assets, with More intentionally untouched',()=>{
 assert.equal(masks.revision,REVISION);
 assert.equal(masks.viewBox,500);
 assert.deepEqual(Object.keys(masks.icons),NAMES);
 assert.deepEqual([...contract.matchAll(/file:'([^']+)'/g)].map(m=>m[1]),NAMES);
 for(const name of NAMES){
  const {path,edge}=masks.icons[name];
  if(name==='More.PNG'){assert.equal(path,'');assert.equal(edge,'');continue;}
  assert.ok(path.length>0,name);
  for(const d of [path,edge]){
   const chunks=[...d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g)];
   assert.equal(chunks.map(m=>m[0]).join(''),d);
   for(const m of chunks){
    const [x,y,w,h,back]=m.slice(1).map(Number);
    assert.ok(w>0&&h>0&&w===back&&x+w<=500&&y+h<=500,name);
   }
  }
 }
});
test('the pixel matcher leaves a contrasting illustration and transparent exterior untouched',()=>{
 const data=new Uint8Array(500*500*4);
 for(let y=0;y<500;y++)for(let x=0;x<500;x++){
  if((x-279)**2+(y-228)**2>207**2)continue;
  const c=x>240&&x<320&&y>150&&y<300?[14,78,125]:gradient(x);
  data.set([...c,255],(y*500+x)*4);
 }
 const result=maskFor(data,'Goodies.PNG');
 assert.ok(result.pixels>50000);
 assert.ok(covered(result.path,180,228));
 assert.ok(!covered(result.path,280,228));
 assert.ok(!covered(result.path,0,0));
 assert.equal(maskFor(data,'More.PNG').path,'');
 assert.deepEqual(gradient(69,[23,19,27]),[76,73,79]);
 assert.deepEqual(gradient(279,[23,19,27]),[53,50,56]);
 assert.deepEqual(gradient(489,[23,19,27]),[68,46,71]);
});
test('only Main dark mode and the successfully loaded exact original URI apply the overlay',()=>{
 assert.match(icon,/const \{dark\}=useMainAppearance\(\)/);
 assert.match(icon,/dark&&loaded&&uri===pinnedBase\+item\.file\?masks\.icons\[item\.file\]:undefined/);
 assert.match(icon,/categoryIconSources\(override===CAROUSEL_BASE\+item\.file\?original:override,original\)/);
 assert.match(icon,/\{mask\?\.path\?<Svg pointerEvents="none" width=\{52\} height=\{52\}/);
 assert.match(icon,/width:52,height:52,borderRadius:26/);
 assert.doesNotMatch(icon,/useColorScheme|tintColor|fetch\(/);
});
