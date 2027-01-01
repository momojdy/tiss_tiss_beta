'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),BASE='77e991f4a7b386ca18e2de1a6dc293a0a0578309';
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const original=p=>process.env.FRENZIES_BASELINE_DIR?fs.readFileSync(path.join(process.env.FRENZIES_BASELINE_DIR,p),'utf8'):cp.execFileSync('git',['show',BASE+':'+p],{cwd:ROOT,encoding:'utf8'});
const names=['FrenziesHomeScreen','FrenziesRpsLobbyScreen','FrenziesDemoScreen','FrenziesRpsGameScreen','FrenziesOnlinePlayersScreen','FrenziesChallengeInboxScreen','FrenziesChallengeStatusScreen','FrenziesRankingScreen','FrenziesStreakShieldScreen','FrenziesGetStreakShieldScreen','FrenziesStreakShieldCheckoutScreen'];
const files=names.map(n=>'src/screens/Frenzies/'+n+'.tsx').concat(['FrenziesHeader','HeroBanner','GradientBox'].map(n=>'src/components/frenzies/'+n+'.tsx'));
const fonts={regular:'Inter_400Regular',medium:'Inter_500Medium',semibold:'Inter_600SemiBold',bold:'Inter_700Bold'},exports_={};
vm.runInNewContext(ts.transpileModule(read('src/theme/frenziesTypography.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exports_,require:()=>({fonts}),Number,Math});
const plain=v=>JSON.parse(JSON.stringify(v));
function sheetExpressions(source){const sf=ts.createSourceFile('screen.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),found=[];const walk=n=>{if(ts.isCallExpression(n)&&n.expression.getText(sf)==='StyleSheet.create')found.push(n.arguments[0].getText(sf));ts.forEachChild(n,walk);};walk(sf);return found;}
// Only the approved heading, stripe spacing and hairline changes may differ from the original styles.
function expectedStyles(file) {
  let baseline = original(file);
  if (file.endsWith('/FrenziesRpsGameScreen.tsx')) return sheetExpressions(baseline.replace(
    "backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginTop: 9, borderWidth: 1, borderColor: '#B8754F'",
    "backgroundColor: '#F4F6F2', alignItems: 'center', justifyContent: 'center', marginTop: 9"));
  if (file.endsWith('/HeroBanner.tsx')) {
    baseline = baseline.replace('    fontFamily: fonts.bold,\n    fontSize: 19,\n    lineHeight: 23,\n', '');
  } else if (file.endsWith('/FrenziesHomeScreen.tsx')) {
    baseline = baseline.replace('sectionTitle: { ...tx(17, fonts.bold), marginLeft: 18 }','sectionTitle: { marginLeft: 18 }');
  } else if (file.endsWith('/FrenziesRpsLobbyScreen.tsx')) {
    baseline = baseline.replace('content: { paddingHorizontal: 18, paddingBottom: 38', 'content: { paddingHorizontal: 18, paddingTop: 15, paddingBottom: 38');
  } else {
    baseline = baseline.replace(/((?:hero|intro|content): \{[^}]*?paddingTop: )(?:14|12|24|16)\b/, (_,prefix)=>prefix+'15');
  }
  return sheetExpressions(baseline.replace(/(border(?:Top|Bottom)?Width: )(?:1\.75|1\.5|2|1)\b/g,'$1StyleSheet.hairlineWidth'));
}
for(const file of files.filter(f=>!f.endsWith('/FrenziesHeader.tsx'))) {
  if (file.endsWith('/FrenziesRpsGameScreen.tsx')) {
    test('RPS redesign keeps original outcome styles and uses illustrated controls',()=>{
      const source=read(file);
      const resultStyles=styles=>styles.map(sheet=>sheet.slice(sheet.indexOf('  overlay:')));
      assert.deepEqual(resultStyles(sheetExpressions(source)),resultStyles(expectedStyles(file)));
      assert.match(source,/<ArenaBackground dark=/);
      assert.match(source,/<MoveIcon /);
      assert.match(source,/practiceCredits/);
    });
    continue;
  }
  test('preserved layout with Wantiss header refinements: '+path.basename(file),()=>assert.deepEqual(sheetExpressions(read(file)),expectedStyles(file)));
}
test('shared header keeps the controls clear of points and reserves the stripe for details',()=>{
  const source=read('src/components/frenzies/FrenziesHeader.tsx');
  assert.match(source,/Math.max\(50, top \+ 4\)/);
  assert.match(source,/menuSpace: \{ paddingRight: 49 \+ 10/);
  assert.doesNotMatch(source,/borderWidth/);
  assert.match(source,/variant === 'detail' && <View testID="frenzies-stripe"/);
  assert.match(read('src/screens/Frenzies/FrenziesRpsGameScreen.tsx'),/FrenziesHeader variant="game"/);
  assert.match(read('src/screens/Frenzies/FrenziesHomeScreen.tsx'),/FrenziesHeader variant="home"/);
  assert.match(read('App.tsx'),/inbox=\{inbox\} onQuickMenuAction=\{action => openSettingsOrQrQuickMenu\(action, 'frenzies'\)/);
});
test('all Frenzies headers scroll with their page and only the home menu floats',()=>{
  const shared=read('src/components/frenzies/FrenziesHeader.tsx');
  assert.match(shared,/<ScrollView testID="frenzies-page"[^>]*>\s*\{header\}\s*<View style=\{contentStyle\}>/);
  const home=read('src/screens/Frenzies/FrenziesHomeScreen.tsx');
  assert.match(home,/<ScrollView testID="frenzies-page"[^>]*>\s*<FrenziesHeader variant="home"/);
  assert.match(home,/<PassCard[^>]*>\s*<\/ScrollView>[\s\S]*<FrenziesMenuButton/);
  for(const name of names.slice(1)) {
    const page=read('src/screens/Frenzies/'+name+'.tsx');
    assert.match(page,/<FrenziesPage\s+header=\{<FrenziesHeader/);
    assert.doesNotMatch(page,/stickyHeaderIndices|FrenziesMenuButton/);
  }
});
test('eleven original screens render their own layouts, not replacement workspace',()=>{for(const name of names){const source=read('src/screens/Frenzies/'+name+'.tsx');assert.doesNotMatch(source,/FrenziesWorkspace|FrenziesHomeContent|PreviewLabel/);assert.match(source,/FrenziesText as Text/);}});
test('existing tiny and body text is not shrunk',()=>{for(let n=8;n<=14;n+=.5)assert.equal(exports_.compactFrenziesSize(n),n);});
test('large text is smaller without modifying layout',()=>{assert.equal(exports_.compactFrenziesSize(20),16);assert.equal(exports_.compactFrenziesSize(25),17.5);assert.equal(exports_.compactFrenziesSize(30),18);});
test('heavy headings use loaded Inter Medium and preserve body regular',()=>{assert.equal(exports_.compactFrenziesTypography({fontFamily:fonts.bold}).fontFamily,fonts.medium);assert.equal(exports_.compactFrenziesTypography({fontFamily:fonts.semibold}).fontFamily,fonts.medium);assert.deepEqual(plain(exports_.compactFrenziesTypography({fontFamily:fonts.regular})),{});assert.match(read('App.tsx'),/Inter_500Medium:\s*require/);});
test('typography adapter changes no geometry, colors or imagery',()=>{const source=Object.freeze({fontFamily:fonts.bold,fontSize:24,lineHeight:30,marginTop:20,padding:18,width:200,height:150,color:'#173A12',backgroundColor:'#FFFFFF',borderRadius:20});const patch=plain(exports_.compactFrenziesTypography(source));assert.deepEqual(Object.keys(patch).sort(),['fontFamily','fontSize','lineHeight']);assert.equal(source.fontSize,24);assert.equal(patch.fontSize,17);});
test('Text preserves accessibility and ref rather than adding a container',()=>{const text=read('src/components/frenzies/FrenziesText.tsx');assert.match(text,/forwardRef/);assert.match(text,/<NativeText ref=\{ref\} \{\.\.\.props\}/);assert.doesNotMatch(text,/allowFontScaling=\{false\}|<View/);});
test('original Battle icon, size, color and complete animation function retained',()=>{const file='src/screens/Frenzies/FrenziesHomeScreen.tsx';const extract=s=>s.slice(s.indexOf('const battleMotion ='),s.indexOf('export function FrenziesHomeScreen'));assert.equal(extract(read(file)),extract(original(file)));assert.match(read(file),/FontAwesome6 name="battle-net" brand size=\{52\} color="#EE6B2E"/);});
test('fine utility strokes and independent practice hands',()=>{
  assert.match(read('src/components/frenzies/FrenziesLineIcon.tsx'),/strokeWidth=\{1\.25\}/);
  const game=read('src/screens/Frenzies/FrenziesRpsGameScreen.tsx');
  const hand=read('src/features/frenzies/rps/IllustratedHand.tsx');
  for (const side of ['computer','player']) {
    assert.ok(game.includes('<IllustratedHand side="'+side+'" height={illustratedHeight}'));
    assert.ok(hand.includes("./"+side+".webp"));
  }
});

test('32-player pools and five rounds stay approved',()=>{const home=read('src/screens/Frenzies/FrenziesHomeScreen.tsx'),lobby=read('src/screens/Frenzies/FrenziesRpsLobbyScreen.tsx');assert.equal((home.match(/capacity: 32/g)||[]).length,6);assert.doesNotMatch(home,/capacity: (?:16|24)/);for(const fee of [1,5,20,50,100,500])assert.ok(home.includes(`fee: ${fee}, pool: ${fee * 32},`));assert.match(lobby,/32-player/);assert.doesNotMatch(lobby,/16 players|16-player/);assert.match(lobby,/\{tr\('Rounds'\)\}<\/Text><Text[^\n]*>5<\/Text>/);});
test('timer fix and real leaderboard mapping are not reverted',()=>{assert.match(read('src/screens/Frenzies/FrenziesRpsGameScreen.tsx'),/<TurnClock seconds=\{seconds\}/);assert.match(read('src/features/frenzies/TurnClock.tsx'),/formatTime\(seconds\)/);const home=read('src/screens/Frenzies/FrenziesHomeScreen.tsx');assert.match(home,/const leaderboardRows = rows;/);assert.doesNotMatch(home,/const testRows|const legacyTestRows/);});
test('restoration contains no backend operations or forced pushes',()=>{const source=read('scripts/frenzies-restore-original.py');assert.doesNotMatch(source,/apply_migration|execute_sql|REVOKE |GRANT |push.*--force/);});
test('superseded generator cannot reinstall replacement pages',()=>{assert.match(read('scripts/frenzies-finalize-flow.py'),/Retired:/);assert.doesNotMatch(read('scripts/frenzies-finalize-flow.py'),/git\('restore'/);});

test('RPS skews only the mode backgrounds and softens small labels',()=>{
  const lobby=read('src/features/frenzies/rps/RpsLobby.tsx');
  assert.match(lobby,/skewX: item.skew/);
  assert.match(lobby,/marginTop: compact \? -26 : -37/);
  assert.match(lobby,/onPlay\(false\)/);
  assert.equal(exports_.compactFrenziesTypography({fontFamily:fonts.medium,fontSize:12}).fontFamily,fonts.regular);
});
