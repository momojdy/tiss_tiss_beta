import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {homePullPanelGeometry,HOME_PULL_CURVE_DEPTH} from '../src/lib/homePullPresentation.ts';
import {homePullStage,homePullAction,homePullReveal} from '../src/lib/homePullPolicy.ts';

test('curtain joins translated catalogue and shows proportionate shallow and deep feedback on phone sizes',()=>{
 for(const [height,header] of [[812,162],[667,144],[932,174]]){
  const geometry=distance=>homePullPanelGeometry(homePullReveal(distance,true,height-header),height,header);
  const first=geometry(120),second=geometry(207);
  assert.equal(homePullStage(120),'refreshArmed');
  assert.equal(homePullStage(207),'hubHint');
  assert.equal(homePullAction(207,true),'refresh');
  assert.equal(homePullAction(240,true),'hub');
  assert.ok(first.shown>header&&second.shown>first.shown);
  assert.ok(first.depth===HOME_PULL_CURVE_DEPTH&&second.depth===HOME_PULL_CURVE_DEPTH);
  assert.ok(first.previewScale>=.7&&first.previewScale<.85);
  assert.ok(first.previewOpacity>=.4&&first.previewOpacity<.7);
  assert.ok(-first.indicatorShift>=first.shown*.17);
  assert.equal(homePullPanelGeometry(0,height,header).shown,0);
  const open=homePullPanelGeometry(height-header,height,header);
  assert.deepEqual([open.shown,open.depth,open.previewScale,open.previewOpacity,open.previewShift],[height,0,1,1,0]);
  const reduced=homePullPanelGeometry(56,height,header,true);
  assert.equal(reduced.previewScale,1);assert.equal(reduced.previewShift,0);
  assert.ok(homePullPanelGeometry(height-header-10,height,header).depth<HOME_PULL_CURVE_DEPTH);
 }
});
test('the local owner logo, curved surface and distinct localized channel hint replace the placeholder',()=>{
 const source=fs.readFileSync('src/lib/HomePullSurface.tsx','utf8');
 assert.ok(fs.statSync('src/assets/wantiss-pull-logo.png').size<20000);
 assert.match(source,/require\('\.\.\/assets\/wantiss-pull-logo\.png'\)/);
 assert.doesNotMatch(source,/assets\/icon\.png/);
 assert.match(source,/Q187\.5 36 375 0/);
 assert.match(source,/previewOpacity,transform/);
 assert.match(source,/hintCopy/); assert.match(source,/chevrons-down/);
 const model=fs.readFileSync('src/lib/homeDirectoryModel.ts','utf8');
 for(const locale of ['en','fr','ht','es','zh-Hans'])assert.match(model,new RegExp(locale));
 assert.match(model,/usesHistory=recent\.length>=5/);
 assert.match(model,/new Set\(usesHistory\?recent:\[\.\.\.recent,\.\.\.suggested\]\)/);
 const layer=fs.readFileSync('src/screens/Main/home/HomeDirectoryLayer.tsx','utf8');
 assert.match(layer,/recent=preferences\.value\.recent\.filter\(id=>allowed\.has\(id\)\)/);
 assert.match(layer,/shortcuts\.usesHistory\?copy\.recent:directoryQuickAccess\(locale\)/);
});

test('Home and Favs refresh feedback remains stationary without obscuring touch handling',()=>{
 const source=fs.readFileSync('src/lib/HomePullSurface.tsx','utf8');
 const status=fs.readFileSync('src/lib/StaticHomeRefreshFeedback.tsx','utf8');
 const preview=fs.readFileSync('src/screens/Main/home/discovery/PreviewFollowingFeed.tsx','utf8');
 assert.doesNotMatch(source,/withRepeat|rotate:|turn\.set/);
 assert.doesNotMatch(status,/Animated|withTiming|rotate:|transform:/);
 assert.match(status,/pointerEvents="none"/);
 assert.match(status,/wantiss-pull-logo\.png/);
 assert.match(status,/accessibilityLiveRegion="polite"/);
 assert.match(source,/pull\.refreshing\?<StaticHomeRefreshFeedback/);
 assert.match(preview,/refreshing&&active\?<StaticHomeRefreshFeedback/);
 for(const host of [source,preview]){
  assert.match(host,/colors=\{\['transparent'\]\}/);
  assert.match(host,/progressBackgroundColor="transparent"/);
  assert.match(host,/label=\{directoryCopy\(locale\)\.refreshing\}/);
 }
});
