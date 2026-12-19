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
