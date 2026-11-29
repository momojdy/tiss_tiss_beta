/* Five-language editorial update. Pure preparation: no network or database writes. */
const assert=require('node:assert/strict');
const {fields,english,placeholders,canonical}=require('./prepare-goodies-translations.cjs');
const locales=['en','fr','ht','es','zh-Hans'];
const clone=value=>JSON.parse(JSON.stringify(value));
// Replace legacy English pass-through notification bodies with the source-owned templates.
const notificationSources=new Map(require('../src/features/Goodies/i18n/notificationCatalog.json').filter(row=>row.id.endsWith('.body')).map(row=>[row.id,row.text]));
const sourceText=field=>{
 const current=english(field.holder[field.key]);
 return current==='{details}'?(notificationSources.get(field.id)||current):current;
};
const legacyPreviewIds=new Set(['lbl.sheetDemoMoney','lbl.sheetGroupShareNotice','lbl.sheetSampleContent','lbl.accountDemoResetDone','lbl.accountDemoTag','lbl.accountDemoTicketSent','lbl.accountDemoHeading','lbl.accountResetDemo','lbl.actionCardDeclinedDemo','lbl.actionDemoOrderPlaced','lbl.storeSampleReview','lbl.sheetAuto1U4P0PS','lbl.browseAutoXNYVOQ','lbl.browseAuto2NONO1','lbl.shopAuto12HC9JV','lbl.shopAuto1RR9Q6U','lbl.shopAuto2L0NX5']);
function deferred(field){
 const text=english(field.holder[field.key]);
 return (field.path[0]==='faq'&&field.key==='a'&&/answer coming soon/i.test(text))
  ||(field.path[0]==='labels'&&legacyPreviewIds.has(field.id));
}
function reviewedText(source,corpus,id){
 const row=corpus[source];assert.ok(row,'Missing reviewed source: '+source);
 const result={};
 for(const locale of locales){
  let value=locale==='en'?source:row[locale];
  // A home address is a place; the navigation destination is the app's home page.
  if(source==='Home'&&id==='lbl.accountAddressTypeHome')value={en:'Home',fr:'Domicile',ht:'Lakay',es:'Casa','zh-Hans':'家'}[locale];
  assert.ok(typeof value==='string'&&value.trim(),`${id}: missing ${locale}`);
  assert.deepEqual(placeholders(value),placeholders(source),`${id}: ${locale} placeholders`);
  result[locale]={v:value,s:'reviewed',human_reviewed:false,review_method:'assistant'};
 }
 return result;
}
function prepareReviewedPayload(source,corpus){
 const payload=clone(source),changed=[],excluded=[];
 for(const field of fields(payload)){
  const before=field.holder[field.key],text=sourceText(field);
  if(!text.trim()||deferred(field)){excluded.push({id:field.id,path:field.path,reason:!text.trim()?'optional_blank':field.path[0]==='faq'?'deferred_faq_answer':'inactive_preview_copy'});continue;}
  const reviewed=reviewedText(text,corpus,field.id);
  for(const locale of locales)reviewed[locale]={...(typeof before==='object'?before[locale]:{}),...reviewed[locale]};
  field.holder[field.key]=reviewed;changed.push({id:field.id,path:field.path});
 }
 verifyReviewedPayload(source,payload,corpus);
 return {payload,changed,excluded};
}
function verifyReviewedPayload(source,payload,corpus){
 const maskedBefore=clone(source),maskedAfter=clone(payload);let lookups=0;
 const at=(root,path)=>path.reduce((node,key)=>node[key],root);
 for(const field of fields(source)){
  const before=field.holder[field.key],after=at(payload,field.path),text=sourceText(field);
  if(!text.trim()||deferred(field)){assert.deepEqual(after,before,field.id+': deferred content changed');continue;}
  const expected=reviewedText(text,corpus,field.id);
  for(const locale of locales){assert.equal(after[locale].v,expected[locale].v,field.id+': '+locale);assert.equal(after[locale].s,'reviewed');assert.equal(after[locale].human_reviewed,false);assert.equal(after[locale].review_method,'assistant');lookups++;}
  at(maskedBefore,field.path.slice(0,-1))[field.key]='__translation__';at(maskedAfter,field.path.slice(0,-1))[field.key]='__translation__';
 }
 assert.equal(canonical(maskedAfter),canonical(maskedBefore),'Non-text settings, fees, legal policies or assets changed');
 return {lookups};
}
module.exports={locales,deferred,reviewedText,prepareReviewedPayload,verifyReviewedPayload};
