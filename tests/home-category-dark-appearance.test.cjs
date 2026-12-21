'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function load(p){const m={exports:{}};new Function('module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);return m.exports;}
const {CATEGORY_BRANDS,categoryThemeIconSources}=load('src/lib/homeCarouselContract.ts');
const cms=load('src/lib/wantissHomeContent.ts');
test('all 20 category assets resolve independently through the published CMS contract',()=>{
 const payload={},assets=[];
 for(const b of CATEGORY_BRANDS){const k='cat_'+cms.homeCategorySlug(b.label);payload[k+'_asset_key']=k+'-light';payload[k+'_dark_asset_key']=k+'-dark';for(const theme of ['light','dark'])assets.push({asset_key:k+'-'+theme,url:'https://example.test/'+k+'-'+theme});}
 const copy=cms.mergeHomeCopy(payload),images=cms.resolveHomeImages(copy,assets);
 for(const b of CATEGORY_BRANDS){const k='cat_'+cms.homeCategorySlug(b.label),l=images[k+'_asset_key'],d=images[k+'_dark_asset_key'];assert.ok(l&&d);assert.deepEqual(categoryThemeIconSources(l,d,'original',false),[l,'original']);assert.deepEqual(categoryThemeIconSources(l,d,'original',true),[d,l,'original']);assert.deepEqual(categoryThemeIconSources(l,undefined,'original',true),[l,'original']);assert.deepEqual(categoryThemeIconSources(undefined,d,'original',true),[d,'original']);assert.equal(cms.mergeHomeCopy({})[k+'_dark_asset_key'],'');}
});
test('the actual category renderer uses authored dark artwork first and masks only the audited original fallback',()=>{
 const icon=read('src/lib/HomeCategoryIcon.tsx'),carousel=read('src/screens/Main/home/MainDragCarousel.tsx');
 assert.match(icon,/categoryThemeIconSources\(override===CAROUSEL_BASE\+item.file\?original:override,darkOverride,original,dark\)/);
 assert.match(carousel,/darkOverride=\{im\['cat_'\+slug\+'_dark_asset_key'\]\} dark=\{dark\}/);
 assert.match(icon,/dark&&loaded&&uri===pinnedBase\+item.file&&uri!==darkOverride\?masks.icons\[item.file\]/);
 assert.doesNotMatch(icon,/tintColor/);
 const masks=JSON.parse(read('src/lib/homeCategoryGradientMasks.json'));assert.equal(Object.keys(masks.icons).length,20);assert.equal(Object.values(masks.icons).filter(x=>x.path).length,19);
 assert.match(icon,/width:52,height:52,borderRadius:26/);
});
test('sample listings default to internal design builds and remain off in production',()=>{
 const hook=read('src/screens/Main/home/discovery/useHomeDesignPreview.ts');
 const expr=hook.match(/export const homeDesignPreviewAvailable=\(\)=> ([^;]+);/)[1];
 const eligible=new Function('__DEV__','process','return '+expr);
 assert.equal(eligible(true,{env:{}}),true);assert.equal(eligible(false,{env:{EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW:'1'}}),true);assert.equal(eligible(false,{env:{EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW:'0'}}),false);assert.equal(eligible(false,{env:{}}),false);
 const profiles=JSON.parse(read('eas.json')).build;
 assert.equal(profiles.production.env.EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW,'0');
 assert.equal(profiles['design-preview'].distribution,'internal');
 assert.equal(profiles['design-preview'].env.EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW,'1');
 const home=read('src/screens/Main/mainHomeScreen.tsx');
 const guard=home.match(/\{(homeDesignPreviewAvailable\(\)[^?]+)\?<HomePreviewModeBar/g);
 assert.deepEqual(guard?.map(line=>line.slice(1,line.indexOf('?'))),[
  'homeDesignPreviewAvailable()&&!preview.enabled&&!liveFollowingActive',
  'homeDesignPreviewAvailable()&&preview.enabled',
 ]);
 const startBar=new Function('homeDesignPreviewAvailable','preview','liveFollowingActive','return '+guard[0].slice(1,guard[0].indexOf('?')));
 assert.equal(startBar(()=>false,{enabled:false},false),false);
 assert.equal(startBar(()=>true,{enabled:false},true),false);
 assert.equal(startBar(()=>true,{enabled:false},false),true);
 assert.match(home,/preview.enabled\?<DiscoveryPreviewFeed/);
});

test('native product photos use a measured frame and in-flow 10dp backing rather than nested absolute sizing',()=>{
 const s=read('src/screens/Main/home/discovery/PreviewPrimitives.tsx');
 assert.match(s,/onLayout=\{Platform.OS==='web'\?undefined:event=>/);
 assert.match(s,/width:nativeFrame\?\.width\?\?'100%',height:nativeFrame\?\.height\?\?'100%'/);
 assert.match(s,/nativeBackedTile:\{width:'100%',padding:10\}/);
 assert.match(s,/nativeBackedTileImage:\{flex:1,alignSelf:'stretch',borderRadius:7\}/);
 assert.match(s,/source=\{useFallback \? fallbackImage : source\}/);
});

test('Main conversation has distinct dark canvas, bubble, composer and input roles; light stays identical',()=>{
 const source=read('src/shared/messaging/ConversationVisuals.tsx');
 const m={exports:{}};
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 new Function('require','module','exports',compiled)(name=>name==='react-native'?{StyleSheet:{create:x=>x},View:'View',Text:'Text'}:{createElement:()=>null},m,m.exports);
 const {conversationStylesFor,conversationVisuals,darkConversationPalette:p}=m.exports;
 assert.equal(conversationStylesFor(false),conversationVisuals);
 const d=conversationStylesFor(true);
 assert.equal(d.canvas.backgroundColor,p.canvas);
 assert.equal(d.bubble.backgroundColor,p.incoming);
 assert.equal(d.ownBubble.backgroundColor,p.outgoing);
 assert.equal(d.composer.backgroundColor,p.composer);
 assert.equal(d.inputWrap.backgroundColor,p.input);
 assert.equal(new Set([p.canvas,p.incoming,p.outgoing,p.composer,p.input]).size,5);
 assert.equal(d.input.color,p.ink);
 assert.equal(d.bubble.borderRadius,conversationVisuals.bubble.borderRadius);
 assert.equal(d.bubble.paddingHorizontal,conversationVisuals.bubble.paddingHorizontal);
});
test('Main live conversation explicitly opts shared header and panels into its own appearance',()=>{
 const screen=read('src/screens/Main/mainMessagesScreen.tsx');
 for(const component of ['ChatHeader','ConversationGallery','ConversationPresence','ConversationContactPicker','EmojiComposer','WantissStickerPicker','PreviewChatQuickMenu'])assert.ok(screen.includes('<'+component+' dark={dark}'),component);
 assert.match(screen, /<VoiceRecorder[^>]*tone=\{interactionTone\}/);
 assert.match(screen, /<VoiceMessage[^>]*tone=\{interactionTone\}/);
 assert.match(screen, /const interactionTone=\{ink:INK,muted:MUTED,accent:conversationAccent\(activeConversation\?\.feature\),surface:dark\?darkConversationPalette\.incoming:'#FFF'\}/);
 assert.ok(screen.includes("StatusBar style={dark?'light':'dark'}"));
 assert.ok(screen.includes('conversationStylesFor(dark)'));
 const header=read('src/screens/Main/home/discovery/PreviewSellerChatSettings.tsx');
 assert.ok(header.includes('darkConversationPalette.header'));
 assert.ok(header.includes('backgroundColor:dark?darkConversationPalette.ink'));
});

test('activity hub combines tabs and actions into one header without losing navigation',()=>{
 const hub=read('src/screens/Main/mainMessageHubScreen.tsx');
 assert.doesNotMatch(hub,/My Activity/);
 assert.equal((hub.match(/testID="activity-compact-header"/g)||[]).length,1);
 for(const id of ['activity-messages-tab','activity-notifications-tab','activity-contacts','activity-search','activity-actions'])assert.ok(hub.includes('testID="'+id+'"'),id);
 for(const callback of ['contacts','search','menu'])assert.ok(hub.includes('onPress={actions?.'+callback+'}'),callback);
 assert.ok(hub.includes("!(tab==='messages'&&detailOpen)"));
 assert.ok(hub.includes("tab==='messages'&&<View style={s.actions}"));
 assert.ok(hub.includes('header:{height:100'));
 assert.ok(hub.includes('onPress={onBack}'));
 assert.ok(hub.includes('useMessageTheme()'));
});

test('Main message headers use consistent thin SVG outlines without changing action callbacks',()=>{
 const icon=read('src/shared/messaging/MessageHeaderIcon.tsx');
 assert.match(icon,/strokeWidth=\{1\.25\}/);
 assert.match(icon,/fill="none"/);
 const hub=read('src/screens/Main/mainMessageHubScreen.tsx');
 const messages=read('src/screens/Main/mainMessagesScreen.tsx');
 for(const name of ['back','contacts','search','plus'])for(const source of [hub,messages])assert.ok(source.includes('<MessageHeaderIcon name="'+name+'"'),name);
 assert.doesNotMatch(hub,/MaterialCommunityIcons/);
 assert.ok(read('src/screens/Main/mainNotificationsScreen.tsx').includes('<MessageHeaderIcon name="bell"'));
});

test('Main message actions share one decorative soft pill without changing tap frames',()=>{
 const hub=read('src/screens/Main/mainMessageHubScreen.tsx');
 assert.equal((hub.match(/pointerEvents="none" style=\{\[s.actionPill/g)||[]).length,1);
 assert.ok(hub.includes("backgroundColor:dark?'#302838':'#F6F0F3'"));
 assert.ok(hub.includes("actionPill:{position:'absolute',top:6,bottom:6,left:0,right:0,borderRadius:12}"));
 assert.ok(hub.includes("action:{width:32,height:46"));
 for(const key of ['contacts','search','menu'])assert.ok(hub.includes('onPress={actions?.'+key+'}'));
});

test('personal information and both privacy routes resolve controls from Main dark appearance',()=>{
 const personal=read('src/screens/Main/mainPersonalInformationScreen.tsx');
 assert.match(personal,/useCommerceTheme\(lightStyles,/);
 assert.match(personal,/barStyle=\{dark\?'light-content':'dark-content'\}/);
 assert.equal((personal.match(/keyboardAppearance=\{dark\?'dark':'light'\}/g)||[]).length,3);
 assert.match(personal,/style=\{\[styles\.countrySheet,/);
 const privacy=read('src/screens/Main/mainProfilePrivacyScreen.tsx');
 assert.match(privacy,/useCommerceTheme\(lightStyles,/);
 assert.match(privacy,/trackColor=\{\{\s*false:\s*colors\.line,\s*true:\s*colors\.pink/);
 assert.match(read('src/shared/appearance/commerceStyles.ts'),/line:MAIN_DARK\.line,[^\n]+pink:MAIN_DARK\.pink/);
 assert.match(privacy,/<StatusBar style=\{dark\s*\?\s*'light'\s*:\s*'dark'\}/);
 const settings=read('src/screens/Main/mainSettingsDetailScreen.tsx');
 assert.match(settings,/privacy\.analytics[\s\S]*?trackColor=\{dark\?\{false:MAIN_DARK\.line,true:MAIN_DARK\.pink\}/);
});
