const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {locales,prepareReviewedPayload,verifyReviewedPayload}=require('../scripts/goodies-reviewed-translations.cjs');
const corpus=require('../docs/goodies/localization-20261129/reviewed-copy.json');
const {placeholders}=require('../scripts/prepare-goodies-translations.cjs');
test('every reviewed source has five usable locales, faithful templates and truthful review provenance',()=>{
 for(const [en,row]of Object.entries(corpus))for(const locale of locales.filter(l=>l!=='en')){
  assert.ok(row[locale]?.trim(),en+': '+locale);assert.deepEqual(placeholders(row[locale]),placeholders(en),en+': '+locale);
 }
 const input={fees:{commission:10},legal:[{t:'Deferred legal document'}],labels:[{id:'test',t:{en:{v:'Tip'},ht:{v:'Old draft',s:'draft'}}},{id:'lbl.accountAddressTypeHome',t:{en:{v:'Home'}}},{id:'lbl.accountDemoTag',t:{en:{v:'Demo'}}}],faq:[{q:'Home',a:{en:{v:'Answer coming soon...'}}}],modes:[{id:'optional',sub:{en:{v:'',s:'draft'}}}]};
 const original=structuredClone(input),result=prepareReviewedPayload(input,corpus);
 assert.deepEqual(input,original);assert.equal(verifyReviewedPayload(input,result.payload,corpus).lookups,15);
 for(const locale of locales){const text=result.payload.labels[0].t[locale];assert.equal(text.s,'reviewed');assert.equal(text.human_reviewed,false);assert.equal(text.review_method,'assistant');}
 assert.equal(result.payload.labels[1].t.ht.v,'Lakay');assert.deepEqual(result.payload.faq[0].a,input.faq[0].a);assert.deepEqual(result.payload.legal,input.legal);assert.deepEqual(result.payload.fees,input.fees);
 const bad=structuredClone(result.payload);bad.fees.commission=0;assert.throws(()=>verifyReviewedPayload(input,bad,corpus),/Non-text/);
});
test('missing translations and changed placeholders cannot receive reviewed status',()=>{
 assert.throws(()=>prepareReviewedPayload({labels:[{id:'unknown',t:'Not in the reviewed corpus'}]},corpus),/Missing reviewed source/);
 const bad=structuredClone(corpus);bad['Ends in {time}'].ht='Fini';assert.throws(()=>prepareReviewedPayload({labels:[{id:'ends',t:'Ends in {time}'}]},bad),/placeholders/);
});
test('notification bodies translate owned copy rather than passing through English server sentences',()=>{
 const catalog=require('../src/features/Goodies/i18n/notificationCatalog.json'),bodies=catalog.filter(row=>row.id.endsWith('.body'));
 assert.equal(bodies.length,35);
 for(const row of bodies)assert.doesNotMatch(row.text,/\{details\}/,row.id);
 const legacy=bodies.map(row=>({id:row.id,t:{en:{v:'{details}',s:'reviewed'}}}));
 const {payload}=prepareReviewedPayload({labels:legacy},corpus);
 for(const row of payload.labels)for(const locale of locales){assert.equal(row.t[locale].s,'reviewed');assert.doesNotMatch(row.t[locale].v,/\{details\}/);}
 const cancelled=payload.labels.find(row=>row.id==='lbl.notification.orderCancelled.body');assert.match(cancelled.t.en.v,/check payment and refund details/);
});
test('the actual bundled lookup returns reviewed copy in every locale',()=>{
 const state={S:{lang:'en'}},m={exports:{}},dictModule={exports:{}};
 const compile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:99}}).outputText;
 vm.runInNewContext(compile('src/features/Goodies/i18n/dict.ts'),{module:dictModule,exports:dictModule.exports});
 vm.runInNewContext(compile('src/features/Goodies/i18n/index.ts'),{module:m,exports:m.exports,require:id=>({'../store':state,'./dict':dictModule.exports,'./interfaceContent':{interfaceText:()=>''},'./resolveText':{resolveGoodiesText:()=>''},'../../../lib/locales':{WANTISS_LANGUAGES:[]}}[id])});
 for(const locale of locales){state.S.lang=locale;assert.equal(m.exports.t('back'),locale==='en'?'Back':corpus.Back[locale]);assert.equal(m.exports.ts('Back'),locale==='en'?'Back':corpus.Back[locale]);}
});
