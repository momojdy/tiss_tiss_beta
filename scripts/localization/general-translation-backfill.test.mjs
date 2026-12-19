import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTranslations,translationSchema} from './general-translation-backfill.mjs';
test('category batch requires every requested locale and no unexpected locales',()=>{
 assert.deepEqual(validateTranslations({ht:'Sakado',fr:'Sacs à dos'},['fr','ht'],true),{ht:'Sakado',fr:'Sacs à dos'});
 assert.throws(()=>validateTranslations({ht:'Sakado'},['fr','ht'],true));
 assert.throws(()=>validateTranslations({ht:'',fr:'Sacs'},['fr','ht'],true));
});
test('product translation must preserve full source description presence and numbers',()=>{
 const valid={fr:{title:'Sac',description:'Largeur 25 cm',search_terms:['sac à main']}};
 assert.deepEqual(validateTranslations(valid,['fr'],false,'Width 25 cm'),valid);
 assert.throws(()=>validateTranslations({fr:{...valid.fr,description:'Largeur inconnue'}},['fr'],false,'Width 25 cm'));
 assert.throws(()=>validateTranslations({fr:{...valid.fr,description:''}},['fr'],false,'Width 25 cm'));
});
test('structured schema requires all requested locales and permits no extras',()=>{
 const s=translationSchema(['en','ht'],false);
 assert.deepEqual(s.required,['en','ht']);
 assert.equal(s.additionalProperties,false);
 assert.equal(s.properties.ht.additionalProperties,false);
});

import {run} from './general-translation-backfill.mjs';
const env={SUPABASE_URL:'https://ycbirmgppwavorwudlrv.supabase.co', SUPABASE_SERVICE_ROLE_KEY:'local-mock', WANTISS_TRANSLATION_MODEL:'mock', WANTISS_TRANSLATION_OPENAI_KEY:'provider-mock'};
const ok=body=>({ok:true,json:async()=>body});
test('no pending content means no provider or write requests',async()=>{
 let count=0;
 await run(['--execute','--products'],env,async url=>{assert.match(url,/translation_pending$/);count++;return ok([])});
 assert.equal(count,1);
});
test('only missing languages are requested and writes carry the exact source snapshot',async()=>{
 const calls=[];
 const row={id:'test',title:'Pantalon gason',description:'Koton 100%',category:'Trousers',taxonomy_category_id:'men-s-fashion/bottoms/trousers',missing_locales:['en']};
 await run(['--products','--execute'],env,async(url,init)=>{
   const body=JSON.parse(init.body);calls.push(body);
   if(url.endsWith('_pending'))return ok([row]);
   if(url.endsWith('/responses')){
     assert.deepEqual(body.text.format.schema.required,['en']);
     assert.equal(body.store,false);
     return ok({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({en:{title:"Men’s trousers",description:"100% cotton",search_terms:["man pants","men's pants"]}})}]}]});
   }
   assert.match(url,/_save$/);
   assert.equal(body.p_source_title,row.title);assert.equal(body.p_source_description,row.description);
   assert.equal(body.p_locale,'en');assert.deepEqual(body.p_search_terms,["man pants","men's pants","mens pants","men's trousers"]);
   return ok(true);
 });
 assert.equal(calls.length,3);
});
test('no provider credentials fails before requests',async()=>{
 let called=false;
 await assert.rejects(run(['--execute'],{...env,WANTISS_TRANSLATION_OPENAI_KEY:''},async()=>{called=true}),/provider/);
 assert.equal(called,false);
});

import {catalogueTerms} from './general-translation-backfill.mjs';
test('trouser aliases work in either direction without leaking to other departments',()=>{
 const men={taxonomy_category_id:'men-s-fashion/bottoms/trousers/cargo-pants'};
 assert.ok(catalogueTerms(men,'ht',[]).includes('pantalon gason'));
 assert.ok(catalogueTerms(men,'en',[]).includes('man pants'));
 assert.equal(catalogueTerms(men,'fr',Array.from({length:24},(_,i)=>String(i))).length,24);
 for(const taxonomy_category_id of ['women-s-fashion/bottoms/trousers','men-s-fashion/bottoms/shorts','bags-and-luggage/backpacks']){
   assert.deepEqual(catalogueTerms({taxonomy_category_id},'en',['existing']),['existing']);
 }
});
