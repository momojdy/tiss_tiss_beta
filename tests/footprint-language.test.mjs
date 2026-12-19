import {test} from 'node:test';
import assert from 'node:assert/strict';
import {footprintText} from '../src/lib/footprintText.ts';
import {readFileSync} from 'node:fs';
test('Footprints translates actions, errors and values without changing user text',()=>{
 const src=readFileSync('src/screens/Main/home/GeneralFootprints.tsx','utf8');
 const labels=[...src.matchAll(/ft\('([^']+)'/g)].map(m=>m[1]);
 assert.ok(labels.length>45);
 for(const locale of ['ht','fr','es','zh-Hans']){
  for(const label of labels) {
   const localized=footprintText(locale,label);
   assert.ok(localized.trim());
   if(label!=='Visit') assert.notEqual(localized,label,locale+' '+label);
  }
  assert.ok(footprintText(locale,'Visit {value}','Shop $&').includes('Shop $&'));
 }
 assert.equal(footprintText('zh-Hans','Save {value}%',15),'立省15%');
 assert.equal(footprintText('es','{value} followers',2),'2 seguidores');
});
