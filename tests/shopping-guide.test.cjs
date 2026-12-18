const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(file,imports={}){
 const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(key=>{if(!(key in imports))throw Error(key);return imports[key]},mod,mod.exports);return mod.exports;
}
const {GUIDE_DEFAULTS,GUIDE_LOCALES,GUIDE_FIELDS,mergeGuideCopy,guideShareText}=load('src/lib/shoppingGuideContent.ts');
test('all five actual account locales have complete curated guide copy and controls',()=>{
 assert.deepEqual(GUIDE_LOCALES,['en','fr','ht','es','zh-Hans']);
 for(const locale of GUIDE_LOCALES){for(const key of GUIDE_FIELDS)assert.ok(GUIDE_DEFAULTS[locale][key].trim(),locale+':'+key);assert.ok(guideShareText(GUIDE_DEFAULTS[locale],'Shoes').includes(GUIDE_DEFAULTS[locale].orderBody));}
 assert.equal(new Set(GUIDE_LOCALES.map(locale=>GUIDE_DEFAULTS[locale].intro)).size,5);
});
test('published locale overrides only valid known editorial fields',()=>{
 const copy=mergeGuideCopy('fr',{title:'Mon guide',intro:' ',findBody:'x'.repeat(1601),bogus:'untrusted'});
 assert.equal(copy.title,'Mon guide');assert.equal(copy.intro,GUIDE_DEFAULTS.fr.intro);assert.equal(copy.findBody,GUIDE_DEFAULTS.fr.findBody);assert.equal(copy.bogus,undefined);
});
test('feedback is idempotent, checks authenticated owner and refuses unconfirmed writes',async()=>{
 let attempted,existing=null;const owner='customer';
 const fake={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:table=>{assert.equal(table,'settings_support_requests');return {insert:row=>{attempted=row;return {select:()=>({single:async()=>({error:'timeout'})})}},select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:existing})})})})}}};
 const {submitShoppingFeedback}=load('src/lib/shoppingGuideActions.ts',{'./supabase':{supabase:fake},'../screens/Main/profilePreview/connections':{},'../shared/messaging/conversationSharing':{}});
 await assert.rejects(submitShoppingFeedback(owner,'ticket',5,true,'Useful'));assert.equal(attempted.user_id,owner);assert.equal(attempted.id,'ticket');
 existing=attempted;await submitShoppingFeedback(owner,'ticket',5,true,'Useful');
 await assert.rejects(submitShoppingFeedback('another','ticket',5,true,'Useful'));await assert.rejects(submitShoppingFeedback(owner,'ticket',6,true,'Useful'));
});
test('guide actions are real product and catalogue navigation, no fake offers or AI',()=>{
 const guide=read('src/screens/Main/home/HomeShoppingGuide.tsx'),results=read('src/screens/Main/home/HomeSearchResults.tsx');
 assert.match(guide,/useGeneralCover\(marketId,product.id\)/);assert.match(guide,/onProduct\(product\)/);assert.match(guide,/Share.share\(\{message\}\)/);assert.match(guide,/shareGuideWithFriend/);
 assert.match(results,/readMarketSearch\(marketId,effectiveQuery,controller.signal/);assert.match(results,/onGuideChange/);assert.match(results,/SearchProductResults/);
});

test('authored shopping advice varies by the actual category and is available in every locale',()=>{
 const code=ts.transpileModule(fs.readFileSync('src/lib/shoppingGuideContent.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);
 for(const locale of mod.exports.GUIDE_LOCALES){
  const copy=mod.exports.GUIDE_DEFAULTS[locale];
  assert.deepEqual(mod.exports.guideAdvice(copy,'woven tote bag',[])[0],[copy.bagFindTitle,copy.bagFindBody]);
  assert.deepEqual(mod.exports.guideAdvice(copy,'trainers',['Footwear'])[0],[copy.shoeFindTitle,copy.shoeFindBody]);
  assert.deepEqual(mod.exports.guideAdvice(copy,'shirt',[])[0],[copy.clothesFindTitle,copy.clothesFindBody]);
  assert.deepEqual(mod.exports.guideAdvice(copy,'desk',[])[0],[copy.findTitle,copy.findBody]);
 }
});

test('guide is initiated in search entry; ordinary results keep the Wantiss signature menu and distinct filter route',()=>{
 const entry=read('src/screens/Main/home/HomeSearchEntry.tsx'),results=read('src/screens/Main/home/HomeSearchResults.tsx'),presentation=read('src/screens/Main/home/MarketSearchPresentation.tsx');
 assert.match(entry,/index===0\?<Pressable testID="home-search-entry-guide"/);
 assert.doesNotMatch(results,/shopping-guide-toggle/);
 assert.match(results,/QUICK_MENU_DOT_SIZES.map/);
 assert.match(results,/guide=\{guideJourney\}/);
 assert.match(presentation,/guide\?'guide-filter-bar':'market-filter-bar'/);
 assert.match(presentation,/shop-deals-filter/);
});
