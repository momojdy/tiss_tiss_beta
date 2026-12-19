// Preserved extraction snapshots; 2026-12-06 authorized consumer preview updates only Home composition, optional search and dock callbacks.
// Phase 3 wires the SearchBar and Home composition. Original styles, artwork, carousel, slogan and feature dispatch snapshots remain unchanged; behavioral preview tests cover the new paths.
// Phase 6.5 adds Stayz to Home composition and to the existing feed's result slot.
// Addendum 01 updates dock indicator palettes. WTX-DEC-0006 records the review.
// The founder-approved voucher and Home dock correction changes only four dock glyphs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {restoreProtectedSurface}=require('./restore-main-appearance.cjs');
const root = path.resolve(__dirname, '..');
const {restoreMainAppearance}=require('./restore-main-appearance.cjs');
const expected = {
  "src/screens/Main/home/HomeContentContext.ts": "23f2abe13f2b1b22",
  "src/screens/Main/home/homeConstants.ts": "1f67e11199e0718a",
  "src/screens/Main/home/homeStyles.ts": "53d14c9fb1335013",
  "src/screens/Main/home/CyclingText.tsx": "acbbfc2a9c7e5f35",
  "src/screens/Main/home/MainTabSelector.tsx": "61a86d7d68fe6afb",
  "src/screens/Main/home/MarketEntryNotice.tsx": "192529ae42499a42",
  "src/screens/Main/home/SearchBar.tsx": "e75075a2179102f0",
  "src/lib/HomeSloganCarousel.tsx": "5b92fc16e97570c0",
  "src/lib/useHomeSloganStyle.ts": "d0e5ada63f5cc37d",
  "src/screens/Main/home/MainDragCarousel.tsx": "710cf558a82dc6b4",
  "src/screens/Main/home/TeaserRow.tsx": "2c6a0a4284a373e9",
  "src/screens/Main/home/MainPromoBanner.tsx": "269351d86b3d3ba5",
  "src/screens/Main/home/MainPromoPopup.tsx": "3dc003f7a911d68b",
  "src/screens/Main/home/BottomNav.tsx": "f8bffbca060105fa",
  "src/screens/Main/home/HomeFeed.tsx": "83cb408fccaf24c1",
  "src/screens/Main/mainHomeScreen.tsx": "f7516a38a3cfc0af",
  "src/screens/Main/home/MarketCatalogue.ts": "aee42f3684d7412a",
  "src/screens/Main/home/ConnectedMarketEntry.tsx": "d2cd17f105ab51e1",
  "src/screens/Main/home/MarketSelection.ts": "fec1fb516964f712",
  "src/screens/Main/home/MarketWheel.ts": "c8649b4d79b11deb",
  "src/screens/Main/home/MarketDeviceCountry.ts": "9f7322244ead9e46",
  "src/screens/Main/home/useLoginShoppingMarket.ts": "66f0ea933715f2d7"
};
function fingerprint(source) {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < source.length; i++) {
    h ^= BigInt(source.charCodeAt(i));
    h = BigInt.asUintN(64, h * 0x100000001b3n);
  }
  return h.toString(16).padStart(16, '0');
}
for (const [file, hash] of Object.entries(expected)) {
  test('Phase 0.8 preserved extraction: ' + file, () => {
    let source=fs.readFileSync(path.join(root,file),'utf8');
    // WTX-TB-003 pins the reviewed Home shell files, including the original
    // restored tab and dock. All other extraction checks remain unchanged.
    if(['src/screens/Main/mainHomeScreen.tsx','src/screens/Main/home/MainTabSelector.tsx','src/screens/Main/home/BottomNav.tsx'].includes(file)){
      const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8'));
      const approved=manifest.protected[file];
      assert.ok(approved);
      const bytes=Buffer.from(restoreProtectedSurface(file,source));
      assert.equal(require('node:crypto').createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),approved);
      if(file.endsWith('BottomNav.tsx')){
        const dock=fs.readFileSync(path.join(root,'src/shared/ui/WantissBottomDock.tsx'),'utf8');
        assert.match(source,/<WantissBottomDock activeTab=/);
        assert.match(dock,/<Svg width=\{25\} height=\{25\} viewBox="0 0 24 24" fill="none" stroke=\{color\} strokeWidth=\{1\.25\}/);
        assert.deepEqual([...dock.matchAll(/<HomeNavIcon name="([^"]+)" /g)].map(match=>match[1]),['television-play','message-text-outline','cart-outline','cart-outline','emoticon-happy-outline']);
      }
      return;
    }
    // WTX-TB-002 permits only the existing Messages/Me callbacks to be
    // handed to the cart host. Compare all remaining Home source unchanged.
    if(file==='src/screens/Main/mainHomeScreen.tsx'){
      const wired='<HomePreviewJourney model={preview} cartHost={{onMessages:onMessagesPress,onMe:onMePress}}/>';
      assert.equal(source.split(wired).length,2);
      source=source.replace(wired,'<HomePreviewJourney model={preview}/>');
    }
    if (file === 'src/screens/Main/home/BottomNav.tsx') {
      const svgImport = "import Svg,{Path,Circle} from 'react-native-svg';";
      assert.ok(source.includes(svgImport));
      const glyph = source.match(/\/\*\* Preserve the same icon concepts, footprint and color; thin rounded Wantiss stroke\. \*\/\nfunction HomeNavIcon[^\n]+\n([\s\S]*?)\n}\n\n/);
      assert.ok(glyph, 'The approved dock glyphs share a local renderer');
      assert.match(glyph[1], /<Svg width=\{25\} height=\{25\} viewBox="0 0 24 24" fill="none" stroke=\{NAV_MUTED\} strokeWidth=\{1\.25\} strokeLinecap="round" strokeLinejoin="round"/);
      assert.match(glyph[1], /accessibilityElementsHidden importantForAccessibility="no-hide-descendants"/);
      const icons = [...source.matchAll(/<HomeNavIcon name="([^"]+)"\/>/g)].map(match => match[1]);
      assert.deepEqual(icons, ['television-play', 'message-text-outline', 'cart-outline', 'cart-outline', 'emoticon-happy-outline']);
      source = source.replace(svgImport, "import { MaterialCommunityIcons } from '@expo/vector-icons';")
        .replace(glyph[0], '')
        .replace(/<HomeNavIcon name="([^"]+)"\/>/g, '<MaterialCommunityIcons name="$1" size={25} color={NAV_MUTED}/>');
    }
    assert.equal(fingerprint(restoreMainAppearance(file,source)), hash);
  });
}
test('all relative Home module imports resolve and the original host still imports the active screen', () => {
  for (const file of Object.keys(expected)) {
    const source = fs.readFileSync(path.join(root,file),'utf8');
    for (const match of source.matchAll(/from ['"]([^'"]+)['"]/g)) {
      if (!match[1].startsWith('.')) continue;
      const target = path.resolve(root,path.dirname(file),match[1]);
      assert.ok(['.ts','.tsx','/index.ts','/index.tsx'].some(ext => fs.existsSync(target + ext)), file + ': ' + match[1]);
    }
  }
  assert.match(fs.readFileSync(path.join(root,'App.tsx'),'utf8'), /['"]\.\/src\/screens\/Main\/mainHomeScreen['"]/);
});

test('actual Home dispatch preserves gated feature callbacks; More opens the approved channel hub',()=>{
 const source=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8'),app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');
 const ts=require('typescript'),mod={exports:{}};
 new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/lib/homeFeatureShortcuts.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
 const handler=source.match(/const onCategoryPress=\(label:string\)=>\{([\s\S]*?)\n  \};/);assert.ok(handler);
 const names=['onGoodiesPress','onWoulibPress','onServicesPress','onKonsolissPress','onStayzPress','onFlyzPress','onHabitaPress','onRidezaPress','onFrenziesPress','onArtsLitsPress','onGatherzPress','onGlowzPress','onPrezoPress','onBidzPress'];
 const make=new Function(...names,'dispatchHomeFeatureShortcut','__DEV__','setUnavailableShortcut','entryGate','closeFeatureNotice','shortcut','openChannelHub','recordDirectoryLaunch','label',handler[1]);
 const expectedNames={woulib:'onWoulibPress',services:'onServicesPress',konsoliss:'onKonsolissPress',stayz:'onStayzPress',flyz:'onFlyzPress',habita:'onHabitaPress',rideza:'onRidezaPress',frenzies:'onFrenziesPress',artsLits:'onArtsLitsPress',gatherz:'onGatherzPress',glowz:'onGlowzPress',prezo:'onPrezoPress',bidz:'onBidzPress'};
 for(const mode of ['all','release','none'])for(const label of ['Goodies',...mod.exports.HOME_FEATURE_SHORTCUTS.map(r=>r.label),'More','unknown']){
   const calls=[],notices=[],recents=[];const args=names.map(n=>mode==='none'&&n!=='onGoodiesPress'?undefined:()=>calls.push(n));
   make(...args,mod.exports.dispatchHomeFeatureShortcut,mode==='all',r=>notices.push(r.feature),{press:(_entry,onOpen)=>onOpen()},()=>{},{close:()=>{}},()=>calls.push('channelHub'),feature=>recents.push(feature),label);
   const r=mod.exports.shortcutByLabel(label),allowed=r&&r.boundary!=='missing'&&mode!=='none';
   assert.deepEqual(calls,label==='Goodies'?['onGoodiesPress']:label==='More'?['channelHub']:allowed?[expectedNames[r.feature]]:[],mode+': '+label);
   assert.deepEqual(notices,r&&!allowed?[r.feature]:[],mode+': '+label);
   assert.deepEqual(recents,allowed?[r.feature]:[],mode+': '+label+' recents after gate');
 }
 for(const key of ['services','habita','rideza','bidz']){const prop=expectedNames[key],name=key[0].toUpperCase()+key.slice(1);assert.ok(app.includes(prop+"={() => setBuyerScreen('"+key+"')}"));assert.ok(app.includes("const "+name+"HomeScreen = require('./src/screens/"+name+"/"+name+"HomeScreen').default;"));assert.ok(!app.includes(name+"RestrictedHome"));}
 assert.ok(source.includes('onCategoryPress={onCategoryPress}'));assert.ok(source.includes('<HomeFeatureShortcutNotice'));assert.ok(source.includes('<GoodiesShortcutNotice'));
});

test('carousel capture, clamping, velocity settling and scroll lock use the shared responsive policy',()=>{
 const ts=require('typescript'),m={exports:{}};const file='src/lib/homeGesturePolicy.ts';
 new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
 const policy=m.exports;
 for(const width of [320,375,390,430,768])for(const progress of [0,.2,.49,.5,.85,1])for(const [dx,dy,vx,terminate] of [[-500,0,-.25,false],[500,0,.25,false],[-20,4,0,false],[20,30,0,false],[-900,0,0,true],[900,0,0,true],[3,1,0,false]]){
  const locks=[],targets=[];let v=progress;const g={dx,dy,vx};
  const driver=policy.createHomeCarouselGesture({read:()=>v,write:x=>v=x,stop:()=>{},lock:x=>locks.push(x),settle:x=>targets.push(x),width:()=>width});
  const claimed=Math.abs(dx)>6&&Math.abs(dx)>Math.abs(dy)*1.2;
  assert.equal(driver.shouldClaim(g),claimed);
  if(!claimed){driver.move(g);driver.release(g);assert.equal(v,progress);assert.deepEqual(locks,[]);continue;}
  driver.begin();driver.move(g);assert.equal(v,Math.min(1,Math.max(0,progress-dx/Math.max(120,width*.78))));
  if(terminate)driver.terminate();else driver.release(g);
  const threshold=Math.max(32,Math.min(100,Math.max(120,width*.78)*.28));
  const expected=terminate?(v>=.5?1:0):Math.abs(vx)>.2&&Math.sign(vx)===Math.sign(dx)?(vx<0?1:0):Math.abs(dx)>=threshold?(dx<0?1:0):(v>=.5?1:0);
  assert.deepEqual(locks,[true,false]);assert.deepEqual(targets,[expected]);
 }
});

test('each extracted module is valid TS/TSX under the repository compiler', () => {
  const ts = require('typescript');
  for (const file of Object.keys(expected)) {
    const source = fs.readFileSync(path.join(root,file),'utf8');
    const parsed = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,
      file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
    assert.equal(parsed.parseDiagnostics.length,0,file+': '+parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; '));
    const output = ts.transpileModule(source,{
      fileName:file,reportDiagnostics:true,
      compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}
    });
    assert.equal((output.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
  }
});

test('Phase 1.1 location icon opens and closes a country-only entry without remounting Home', () => {
  const tabs = fs.readFileSync(path.join(root,'src/screens/Main/home/MainTabSelector.tsx'),'utf8');
  const home = fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');
  const notice = fs.readFileSync(path.join(root,'src/screens/Main/home/MarketEntryNotice.tsx'),'utf8');
  assert.ok(tabs.includes('onPress={onLocationPress}'));
  assert.ok(tabs.includes('style={{paddingLeft:12,paddingBottom:15,paddingRight:8}}'));
  assert.ok(tabs.includes('name="location-on" size={26} color={MAGENTA}'));
  assert.ok(home.includes('useState(false)'));
  assert.ok(home.includes("import { ConnectedMarketEntry as MarketEntryNotice } from './home/ConnectedMarketEntry'"));
  const open = home.match(/<MainTabSelector onLocationPress=\{(\(\)=>setMarketEntryOpen\(true\))\}/);
  const close = home.match(/<MarketEntryNotice visible=\{marketEntryOpen\} onClose=\{(\(\)=>setMarketEntryOpen\(false\))\}/);
  assert.ok(open && close);
  let visible = false;
  const setMarketEntryOpen = value => { visible = value; };
  const invoke = match => new Function('setMarketEntryOpen','return ('+match[1]+')')(setMarketEntryOpen)();
  invoke(open); assert.equal(visible,true);
  invoke(open); assert.equal(visible,true);
  invoke(close); assert.equal(visible,false);
  invoke(open); assert.equal(visible,true);
  invoke(close); assert.equal(visible,false);
  assert.ok(notice.includes('onRequestClose={dismiss}'));
  assert.ok(notice.includes('onPress={dismiss}'));
  assert.ok(notice.includes('Country selection is not available yet.'));
  assert.doesNotMatch(notice,/supabase|AsyncStorage|expo-location|user_settings|requestPermissions|onSelect/i);
});

test('Phase 1.7 scoped public Home placements fail closed and never fall back to sample offer copy', () => {
  const ts=require('typescript'), m={exports:{}};
  const source=fs.readFileSync(path.join(root,'src/lib/wantissHomeContent.ts'),'utf8');
  new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
  const {HOME_MARKET_GROUPS,homeMarketEligibility,buildMarketHomeContent,parseHomeMarketIds}=m.exports;
  const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const payload={popup_enabled:'true'};
  for(const [group,keys] of Object.entries(HOME_MARKET_GROUPS)){
    payload[group+'_market_ids']=a;
    for(const key of keys) payload[key]='Published '+key;
  }
  assert.deepEqual(homeMarketEligibility(payload,a),{teaser:true,banner:true,popup:true});
  for(const market of [b,undefined,'invalid']) assert.deepEqual(homeMarketEligibility(payload,market),{teaser:false,banner:false,popup:false});
  assert.deepEqual(parseHomeMarketIds(a+','+a),[]);
  assert.deepEqual(parseHomeMarketIds(a+',invalid'),[]);
  assert.equal(homeMarketEligibility({...payload,banner_caption_1:''},a).banner,false);
  assert.equal(homeMarketEligibility({...m.exports.DEFAULT_HOME_COPY,banner_market_ids:a},a).banner,false);
  assert.equal(homeMarketEligibility({...payload,banner_caption_1:m.exports.DEFAULT_HOME_COPY.banner_caption_1},a).banner,false);
  assert.equal(homeMarketEligibility({...payload,popup_enabled:'false'},a).popup,false);
  assert.deepEqual(buildMarketHomeContent([],[],a).eligibility,{teaser:false,banner:false,popup:false});
  assert.equal(buildMarketHomeContent([{content_key:'wantiss.home',version:1,payload},{content_key:'wantiss.home',version:2,payload:{}}],[],a).eligibility.banner,false);
  const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');
  for(const group of ['teaser','banner','popup'])assert.ok(home.includes('home.eligibility?.'+group));
  assert.ok(home.includes("loginMarket?.status==='ready'?loginMarket.marketId:undefined"));
});


test('Phase 2.1 all seven channels drive the same screen state independent of display copy and account scope',()=>{
  const ts=require('typescript'),m={exports:{}};
  const source=fs.readFileSync(path.join(root,'src/lib/homeChannelSelection.ts'),'utf8');
  new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
  const {HOME_CHANNELS,DEFAULT_HOME_CHANNEL,effectiveHomeChannel,selectHomeChannel,homeChannelLabelKey}=m.exports;
  assert.equal(DEFAULT_HOME_CHANNEL,'forYou');
  assert.deepEqual(HOME_CHANNELS.map(c=>c.id),['favs','forYou','flash','locals','newArrivals','live','categories']);
  let state={scope:'buyer-a',channel:DEFAULT_HOME_CHANNEL};
  for(const c of HOME_CHANNELS){
    state=selectHomeChannel(state,'buyer-a',c.id);
    assert.equal(effectiveHomeChannel(state,'buyer-a'),c.id);
    assert.equal(homeChannelLabelKey(c.id),c.labelKey);
    assert.equal(selectHomeChannel(state,'buyer-a',c.id),state);
    assert.equal(effectiveHomeChannel(state,'buyer-b'),'forYou');
  }
  assert.equal(selectHomeChannel(state,'buyer-a','translated label'),state);
  assert.equal(selectHomeChannel(state,'buyer-a',null),state);
  const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');
  assert.ok(home.includes('channel={channel} onChannelPress={onChannelPress}'));
  assert.ok(home.includes('<HomeFeed channel={channel} dark={dark} context='));
  assert.ok(home.includes('effectiveHomeChannel(channelSelection,scope,order)'));
});
test('Phase 2.1 actual tab and feed components render selected channel and dispatch all seven presses',()=>{
  const ts=require('typescript');
  const load=(file,req)=>{const m={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText)(req,m,m.exports);return m.exports};
  const channels=load('src/lib/homeChannelSelection.ts',()=>{throw Error('unexpected dependency')});
  const copy=load('src/lib/wantissHomeContent.ts',()=>{throw Error('unexpected dependency')}).DEFAULT_HOME_COPY;
  const react={createElement:(type,props,...children)=>({type,props:props||{},children})};
  const contract=load('src/lib/homeChannelContract.ts',name=>{assert.equal(name,'./homeChannelSelection');return channels});
  const state=load('src/lib/homeStatePresentation.ts',()=>{throw Error('unexpected dependency')});
  const surface=load('src/lib/HomeStateSurface.tsx',name=>{if(name==='react')return react;if(name==='react-native')return {View:'View',Text:'Text',Pressable:'Pressable',ActivityIndicator:'ActivityIndicator',Animated:{View:'Animated.View'}};if(name==='./homeStatePresentation')return state;throw Error(name)});
  const req=name=>{if(name==='../../../shared/appearance/useAppearance')return {useMainAppearance:()=>({dark:false,mode:'light'})};if(name==='../../../shared/appearance/mainStyles')return {MAIN_DARK:{background:'#17131B',ink:'#F5EFF6'},useMainStyles:styles=>styles};if(name==='@react-native-community/netinfo')return {useNetInfo:()=>({isConnected:true})};if(name==='../../../lib/homeStatePresentation')return state;if(name==='../../../lib/HomeStateSurface')return surface;if(name==='../../../lib/homeChannelContract')return contract;if(name==='../../../lib/useChannelContent')return {useChannelContent:id=>contract.pendingChannel(id)};if(name==='react')return react;if(name==='react-native')return {View:'View',Text:'Text',ScrollView:'ScrollView',Pressable:'Pressable'};if(name==='@expo/vector-icons')return {MaterialIcons:'Icon'};if(name==='../../../lib/homeChannelSelection')return channels;if(name==='./HomeContentContext')return {useHome:()=>({copy})};if(name==='./homeConstants')return {MAGENTA:'#BF008E'};if(name==='./homeStyles')return {s:{}};throw Error(name)};
  const {MainTabSelector}=load('src/screens/Main/home/MainTabSelector.tsx',req),{HomeFeed}=load('src/screens/Main/home/HomeFeed.tsx',req);
  const nodes=e=>Array.isArray(e)?e.flatMap(nodes):e&&typeof e==='object'?[e,...nodes(e.children)]:[];
  const calls=[];
  for(const c of channels.HOME_CHANNELS){
    const header=MainTabSelector({channel:c.id,onLocationPress:()=>calls.push('pin'),onChannelPress:id=>calls.push(id)});
    const tabs=nodes(header).filter(n=>n.props.accessibilityRole==='tab');
    assert.equal(tabs.length,7);assert.deepEqual(tabs.map(n=>n.props.testID),channels.HOME_CHANNELS.map(row=>'home-channel-'+row.id));assert.equal(tabs.filter(n=>n.props.accessibilityState.selected).length,1);
    assert.equal(tabs.find(n=>n.props.accessibilityState.selected).props.accessibilityLabel,copy[c.labelKey]);
    tabs.forEach(t=>t.props.onPress());
    assert.deepEqual(calls.splice(0),channels.HOME_CHANNELS.map(x=>x.id));
    const rendered=HomeFeed({channel:c.id,resource:contract.pendingChannel(c.id)});const feed=nodes(surface.HomeStateSurface({...rendered.props,children:rendered.children[0]}));
    assert.ok(feed.some(n=>n.children.includes(copy[c.labelKey])));
    assert.ok(feed.some(n=>n.children.includes(copy.channel_content_pending)));
    assert.equal(feed.filter(n=>n.type==='Pressable').length,0);
  }
  // Verify actual rendered control ordering and dispatch, not only the model.
  copy.channel_order='categories,live,flash';
  const configured=nodes(MainTabSelector({channel:'live',onLocationPress:()=>{},onChannelPress:id=>calls.push(id)})).filter(n=>n.props.accessibilityRole==='tab');
  assert.deepEqual(configured.map(n=>n.props.accessibilityLabel),[copy.categories_label,copy.tab_live,copy.tab_flash]);
  assert.equal(configured.filter(n=>n.props.accessibilityState.selected).length,1);
  configured.forEach(n=>n.props.onPress());assert.deepEqual(calls,['categories','live','flash']);
  copy.channel_order='favs,forYou,flash,locals,newArrivals,live,categories';
});

// Keep the portable contract suite in the existing CI entry point.
require('./home-channel-contract.test.cjs');

require('./home-channel-content.test.cjs');

require('./home-state-presentation.test.cjs');

test('Home uses neutral fallback only for ineligible commercial slots and actual market/CMS recovery actions',()=>{
 const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8'),feed=fs.readFileSync(path.join(root,'src/screens/Main/home/HomeFeed.tsx'),'utf8');
 assert.ok(home.includes('home.eligibility?.teaser?<TeaserRow p={p}/>:<HomeNeutralTeaser'));
 assert.ok(home.includes('>:<HomeNeutralBanner dark={dark} copy={home.copy}/>}'));
 assert.ok(home.includes('home.eligibility?.popup?<MainPromoPopup/>:null'));
 assert.ok(home.includes('onRetryPresentation={home.retryPresentation}'));
 assert.ok(feed.includes('onPress:onRetryMarket'));assert.ok(feed.includes('onPress:onRetryPresentation'));assert.ok(feed.includes('onPress:onChooseMarket'));
});

require('./home-channel-scroll.test.cjs');
test('Phase 2.4 vertical body is channel-scoped; header, carousel and nav remain wired',()=>{const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');assert.match(home,/<HomeChannelScrollView\s+persistKey=\{addressBookOwner&&marketId&&!preview\.enabled\?continuityKey\(addressBookOwner,marketId,'home-offsets'\):undefined\}\s+scope=\{homeScrollScope\(scope,/);assert.ok(home.includes('channel={channel} scrollEnabled={!scrollLocked}'));assert.ok(home.includes('</HomeChannelScrollView>'));assert.ok(home.indexOf('<MainTabSelector')<home.indexOf('<HomeChannelScrollView'));assert.ok(home.indexOf('<BottomNav')>home.indexOf('</HomeChannelScrollView>'));});

test('Phase 2.4 remounted category carousel synchronizes progress, settles interrupted motion and unlocks scrolling on cleanup',()=>{const source=fs.readFileSync(path.join(root,'src/screens/Main/home/MainDragCarousel.tsx'),'utf8');const callback=source.match(/p\.stopAnimation\((value=>\{sync\(value\);[^\n]+?\})\);/);assert.ok(callback);for(const value of [0,.2,.5,.8,1]){const synced=[],targets=[];const run=new Function('sync','Animated','p','EASE_OUT_CUBIC','CAROUSEL_SETTLE_MS','return ('+callback[1]+')')(v=>synced.push(v),{timing:(_p,opts)=>({start:()=>{assert.equal(opts.duration,450);targets.push(opts.toValue)}})},{},null,450);run(value);assert.deepEqual(synced,[value]);assert.deepEqual(targets,value>0&&value<1?[value>=.5?1:0]:[]);}assert.match(source,/p\.removeListener\(id\);\s*dragCb\.current\(false\)/);});

require('./home-channel-cache.test.cjs');
test('Phase 2.5 resource cache is owned above keyed channel scroll body, not by remounting feed',()=>{const home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8'),feed=fs.readFileSync(path.join(root,'src/screens/Main/home/HomeFeed.tsx'),'utf8');assert.ok(home.indexOf('const channelController=useChannelContent')<home.indexOf('<HomeChannelScrollView'));assert.ok(home.includes('resource={activeController.resource}'));assert.doesNotMatch(feed,/useChannelContent/);});

require('./home-channel-admin.test.cjs');

require('./home-gestures.test.cjs');
test('Phase 2.8 actual header and body keep distinct native scroll axes and carousel arbitration',()=>{const get=p=>fs.readFileSync(path.join(root,p),'utf8');assert.match(get('src/screens/Main/home/MainTabSelector.tsx'),/testID="home-channel-tabs" horizontal directionalLockEnabled nestedScrollEnabled/);assert.match(get('src/lib/HomeChannelScrollView.tsx'),/testID="home-channel-body"[^\n]+directionalLockEnabled nestedScrollEnabled/);assert.match(get('src/screens/Main/home/MainDragCarousel.tsx'),/useHomeCarouselGesture\(p,width/);});

require('./home-search-input.test.cjs');
test('Phase 3.1 search controls are scoped above channel body',()=>{const h=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');assert.match(h,/SearchBar key=\{JSON\.stringify\(\[scope,loginMarket/);assert.ok(h.indexOf('<SearchBar')<h.indexOf('<HomeChannelScrollView'));});

require('./home-listing-contract.test.cjs');

require('./home-feature-search.test.cjs');

require('./home-goodies-discovery.test.cjs');

test('feature carousel never presents an entry-loading modal',()=>{const source=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');assert.ok(source.includes("shortcut.state!=='loading'"));assert.ok(source.includes('visible={unavailableShortcut!==null}'));assert.doesNotMatch(source,/entryGate\.entry\?\s*<HomeFeatureShortcutNotice|loading copy=\{home.copy\}/);assert.ok(source.includes('onHistory={goodiesEntryOwner'));assert.ok(source.includes('entryGate.press(entry,()=>{recordDirectoryLaunch(entry.feature);onOpen();})'));});

test('home slogan uses bundled Montserrat Regular Italic at 15 without changing input or animation',()=>{const source=fs.readFileSync(path.join(root,'src/lib/useHomeSloganStyle.ts'),'utf8'),search=fs.readFileSync(path.join(root,'src/screens/Main/home/SearchBar.tsx'),'utf8');const ts=require('typescript'),m={exports:{}},asset=123;let loaded=false;new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>name==='expo-font'?{useFonts:fonts=>{assert.deepEqual(fonts,{Montserrat_400Regular_Italic:asset});return [loaded]}}:name==='@expo-google-fonts/montserrat'?{Montserrat_400Regular_Italic:asset}:undefined,m,m.exports);assert.equal(m.exports.useHomeSloganStyle().fontFamily,'System');loaded=true;const style=m.exports.useHomeSloganStyle();assert.equal(style.fontFamily,'Montserrat_400Regular_Italic');assert.equal(style.fontSize,15);assert.equal(style.fontWeight,'400');assert.equal(style.fontStyle,'normal');assert.match(search,/<HomeSloganCarousel slogans=/);const carousel=fs.readFileSync(path.join(root,'src/lib/HomeSloganCarousel.tsx'),'utf8');assert.match(carousel,/<Text numberOfLines=\{1\} style=\{sloganStyle\}>/);assert.match(carousel,/const DURATION = 800/);assert.match(carousel,/const INTERVAL = 3800/);assert.match(search,/inputStyle=\{\[s.searchInput,\{fontStyle:'normal'\}\]\}/);});

// Exercise the actual shared carousel with a deterministic native-animation and timer harness.
test('slogan strip has stable pages and a single native loop with identical wrap frames',()=>{
  const ts=require('typescript'),m={exports:{}},refs=[],memos=[],animations=[],loops=[];
  let refIndex=0,memoIndex=0,cleanup,effectCount=0;
  const react={createElement:(type,props,...children)=>({type,props,children}),
    useRef:value=>{const i=refIndex++;return refs[i]??(refs[i]={current:value});},
    useMemo:fn=>{const i=memoIndex++;return memos[i]??(memos[i]=fn());},
    useEffect:fn=>{if(!effectCount++){cleanup=fn();}}};
  class Value {
    constructor(value){this.value=value;this.writes=[];}
    setValue(value){this.writes.push(value);this.value=value;}
    interpolate(config){return config;}
  }
  const rn={View:'View',Text:'Text',Easing:{linear:'linear'},Animated:{
    View:'AnimatedView',Value,
    timing:(value,config)=>{const a={value,config};animations.push(a);return a;},
    loop:animation=>{const l={animation,starts:0,stops:0,start(){this.starts++},stop(){this.stops++}};loops.push(l);return l;}
  }};
  const source=fs.readFileSync(path.join(root,'src/lib/HomeSloganCarousel.tsx'),'utf8');
  new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText)(name=>name==='react'?react:name==='react-native'?rn:undefined,m,m.exports);
  const slogans=['Wantiss','Sell Joy','Buy Happiness'],sloganStyle={fontFamily:'Montserrat_400Regular_Italic',fontSize:15};
  const render=()=>{refIndex=0;memoIndex=0;return m.exports.HomeSloganCarousel({slogans,sloganStyle});};
  const tree=render(),track=tree.children[0],pages=track.children[0],mapping=track.props.style.transform[0].translateY;
  assert.equal(tree.props.style.height,47);
  assert.equal(track.props.style.height,188);
  assert.deepEqual(mapping,{inputRange:[0,3000,3800,6800,7600,10600,11400],outputRange:[0,0,-47,-47,-94,-94,-141],extrapolate:'clamp'});
  assert.deepEqual(pages.map(p=>p.children[0].children[0]),[...slogans,slogans[0]]);
  assert.deepEqual(pages.map(p=>p.props.key),[0,1,2,3]);
  assert.deepEqual(pages.map(p=>p.props.style.paddingLeft),[3,0,0,3]);
  assert.ok(pages.every(p=>p.children[0].props.style===sloganStyle));
  assert.equal(animations.length,1);assert.equal(loops.length,1);assert.equal(loops[0].starts,1);
  assert.deepEqual(animations[0].config,{toValue:11400,duration:11400,easing:'linear',useNativeDriver:true,isInteraction:false});
  assert.deepEqual(animations[0].value.writes,[0]);
  const offset=time=>{const i=mapping.inputRange.findIndex(n=>n>=time);if(i<=0)return mapping.outputRange[0];const x0=mapping.inputRange[i-1],x1=mapping.inputRange[i];return mapping.outputRange[i-1]+(mapping.outputRange[i]-mapping.outputRange[i-1])*(time-x0)/(x1-x0);};
  for(const time of [0,1000,2999,3000])assert.equal(offset(time),0,'Wantiss must stay stationary throughout its opening hold');
  for(const time of [0,3400,7200,11000,11400])assert.equal(offset(time),[0,-23.5,-70.5,-117.5,-141][[0,3400,7200,11000,11400].indexOf(time)]);
  assert.equal(pages[-offset(0)/47].children[0].children[0],pages[-offset(11400)/47].children[0].children[0]);
  assert.equal(render().children[0].props.style.transform[0].translateY,mapping);
  assert.equal(loops.length,1);
  assert.doesNotMatch(source,/setTimeout|setInterval|\.start\(\s*\(/);
  cleanup();assert.equal(loops[0].stops,1);
});

test('Wantiss is the first search slogan without changing stored CMS fields',()=>{const search=fs.readFileSync(path.join(root,'src/screens/Main/home/SearchBar.tsx'),'utf8');assert.ok(search.includes('slogans={[h.slogan_2,h.slogan_3,h.slogan_1]}'));});

// WTX-TB-003: run the exact protected-source and Following render/model contract in the existing CI entry.
require('./home-following-preview.test.cjs');
require('./home-category-dark-appearance.test.cjs');


test('Home search overlay exposes scrolling content at its side gutters without changing the search controls',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const home=read('src/screens/Main/mainHomeScreen.tsx'),search=read('src/screens/Main/home/SearchBar.tsx');
 const overlap=home.match(/const searchOverlap=([^;]+);/)?.[1];
 assert.ok(overlap);
 const position=new Function('followingActive','liveFollowingActive','searchHeaderHeight','return '+overlap);
 assert.equal(position(false,false,55),55);
 assert.equal(position(true,false,55),0);
 assert.equal(position(false,true,55),0);
 assert.ok(home.includes('onLayout={event=>setSearchHeaderHeight(event.nativeEvent.layout.height)}'));
 assert.ok(home.includes('style={{paddingTop:8,zIndex:2}}'));
 assert.ok(home.includes('pointerEvents="box-none" style={{marginHorizontal:12}}'));
 assert.ok(home.includes('marginTop:-searchOverlap'));
 assert.ok(home.includes('contentContainerStyle={{paddingTop:searchOverlap,paddingBottom:105}}'));
 assert.ok(search.includes("barStyle={[s.search,{backgroundColor:dark?MAIN_DARK.background:'#fff'}]}"));
 assert.ok(search.includes("borderBottomLeftRadius:10,borderBottomRightRadius:10"));
 assert.match(search,/onFocusChange=\{focusChanged\} onScan=\{onScan\} onCamera=\{onCamera\}/);
});
