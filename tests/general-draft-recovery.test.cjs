const {test}=require('node:test');
const assert=require('node:assert/strict');
const {extrasFor,addMarkets,photoPlan,listingIssues}=require('../src/screens/businessSpace/generalDraftReadiness.ts');

test('primary changes retain the former selection without duplicates',()=>{
 assert.deepEqual(extrasFor(['HT','DO','HT','US','CA'],'US'),['CA','DO','HT']);
 assert.deepEqual(extrasFor(['HT'],'HT'),[]);
});

test('bulk additions preserve primary and prior markets and reject unavailable countries',()=>{
 const choices=['HT','DO','US','CA','PH'].map((id,i)=>({id,is_primary:i===0,selected:i<2,publication_enabled:id!=='PH'}));
 assert.deepEqual(addMarkets(choices,['HT','CA','US']),['CA','DO','US']);
 assert.throws(()=>addMarkets(choices,['PH']));
 assert.throws(()=>addMarkets(choices.slice(1),['CA']));
});

test('prioritize exact variant URLs, preserve distinct designs and skip saved sources and fragments',()=>{
 const [cover,angle,white,black,detail,tiny,gif]=['a.jpg','b.jpg','c.jpg','d.webp','e.jpg','f~crop,0,0,1000,4~.jpg','space.gif'].map(n=>'https://img.alicdn.com/'+n);
 const p=photoPlan([cover,angle,white,black,white],[detail,tiny,gif,angle],[white,black,black],{[white]:'id'});
 assert.deepEqual(p.usable,[cover,black,angle,detail]);
 assert.deepEqual(p.missing,[black]);
 assert.equal(p.skipped,2);
});

test('explicit zero inventory differs from absent stock and photo checks remain independent',()=>{
 const d={title:'Boots',description:'Leather boots',market_id:'HT',category:'boots',currency:'USD',price_minor:1850,stock:null,
  rights_confirmed:true,sku_rows:[{price_minor:1850,stock:0}]};
 assert.deepEqual(listingIssues(d,1,0),[]);
 assert.equal(listingIssues({...d,pending_photos:1,sku_rows:[{price_minor:1850,stock:null}]},0,1).length,4);
});
