import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directoryText,directoryAge} from '../src/lib/directoryText.ts';

test('Followed shops localizes filters, errors, counts and search controls',()=>{
 const source=readFileSync('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx','utf8');
 const labels=[...source.matchAll(/dt\('([^']+)'/g)].map(m=>m[1]);
 assert.ok(labels.length>75);
 for(const locale of ['fr','ht','es','zh-Hans']){
  for(const label of labels)assert.notEqual(directoryText(locale,label),label,locale+' '+label);
  assert.equal(directoryText(locale,'More options for {value}','Highshop $&').includes('Highshop $&'),true);
 }
 assert.equal(directoryText('es','Unfollow {value} shops?',4),'¿Dejar de seguir 4 tiendas?');
 assert.equal(directoryText('zh-Hans','Verified within {value} min in your area',12),'已确认可在12分钟内送达你所在的区域');
 assert.match(source,/apply\(\{category:cat\}\)/);
});

test('Product age uses the selected locale',()=>{
 const start='2026-01-01T00:00:00Z';
 assert.equal(directoryAge('es',start,Date.parse(start)+86400000),'Hace un día');
 assert.equal(directoryAge('fr',start,Date.parse(start)+3600000),'Il y a 1 h');
 assert.equal(directoryAge('ht',start,Date.parse(start)+120000),'Sa fè 2 minit');
 assert.equal(directoryAge('zh-Hans','invalid'),'');
});
