const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const m={exports:{}};new Function('module','exports',ts.transpileModule(read('src/lib/visualCrop.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {FULL_VISUAL_CROP,cropsClose,changeVisualCrop,visualCropPixels,visualSheetHeight}=m.exports;
test('actual crop is bounded, movable and converted into original image coordinates',()=>{
 const rect=changeVisualCrop(FULL_VISUAL_CROP,'nw',.25,.25);
 assert.deepEqual(visualCropPixels(rect,1000,800),{originX:250,originY:200,width:750,height:600});
 const inner=changeVisualCrop(rect,'se',-.25,-.25);
 assert.deepEqual(visualCropPixels(changeVisualCrop(inner,'move',.8,-.8),1000,800),{originX:500,originY:0,width:500,height:400});
 const tiny=changeVisualCrop(inner,'nw',100,100);assert.ok(tiny.width>=.119&&tiny.height>=.119);
 assert.deepEqual(visualCropPixels(FULL_VISUAL_CROP,4032,3024),{originX:0,originY:0,width:4032,height:3024});
});
test('sheet stays at arbitrary release heights and clamps at safe bounds',()=>{
 assert.equal(visualSheetHeight(431,844,47),431);assert.equal(visualSheetHeight(612,844,47),612);
 assert.equal(visualSheetHeight(999,844,47),789);assert.equal(visualSheetHeight(0,844,47),844*.30);
 assert.equal(visualSheetHeight(999,844,47,150),639);
 assert.ok(cropsClose(FULL_VISUAL_CROP,{...FULL_VISUAL_CROP,width:.997}));
});
test('crop release actually reruns the server visual search and controls scroll with results',()=>{
 const sheet=read('src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx');
 assert.match(sheet,/load\(selectedPhoto,gallery\?committedCrop:undefined\)/);
 assert.ok(sheet.indexOf('preview-gallery-similar-results')<sheet.indexOf('preview-screenshot-photo-'));
 assert.doesNotMatch(sheet,/catalogue indexing in progress|stickyHeaderIndices/);
 assert.match(read('src/screens/Main/home/GeneralProductPresentation.tsx'),/findGeneralPhoto\(marketId,await cropSearchPhoto\(fresh.url,crop\),product.id\)/);
 assert.match(read('src/lib/cropSearchPhoto.ts'),/\[\{crop\},\{resize\}\]/);
 assert.match(read('src/screens/Main/home/HomeSearchCapture.tsx'),/findGeneralPhoto\(marketId,jpeg\)/);
});
test('Me icon strokes and sizes stay shared; a thin outlined foot replaces the clock',()=>{
 const icon=read('src/components/me/MeActionIcon.tsx');
 assert.match(icon,/ME_ACTION_STROKE=1.2/);assert.match(icon,/strokeWidth=\{ME_ACTION_STROKE\}/);
 assert.doesNotMatch(icon,/M480,208H308|M3.1 10.3a9/);const feet=icon.split("name==='footprints'?<>")[1].split("name==='history'?<>")[0];assert.equal((feet.match(/<Circle /g)||[]).length,5);assert.match(feet,/M7.4 9.8/);assert.doesNotMatch(feet,/fill=|M9 2.5v6.2/);
 for(const file of ['MeQuickLinksRow','MeOrdersCard'])assert.match(read('src/components/me/'+file+'.tsx'),/<MeActionIcon[^>]+size=\{22\}/);
});

test('direct cropping uses white brackets and both result panels follow appearance',()=>{
 const editor=read('src/screens/Main/home/VisualCropEditor.tsx'),sheet=read('src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx'),home=read('src/screens/Main/home/HomeVisualSearchView.tsx');
 assert.match(editor,/stroke="#FFF"/);assert.doesNotMatch(editor,/#BF008E|s\.dot/);
 assert.doesNotMatch(sheet,/Reset crop|cropActions|Crop photo/);assert.match(sheet,/useMainAppearance/);assert.match(sheet,/MAIN_DARK.background/);
 assert.match(home,/home-visual-sheet-drag/);assert.doesNotMatch(home,/iconButton\('crop'/);assert.match(home,/MAIN_DARK.background/);
});

test('both live visual result sheets can reach the safe-area top, without reserving photo space',()=>{
 const files=['src/screens/Main/home/HomeVisualSearchView.tsx','src/screens/Main/home/discovery/PreviewScreenshotSearchSheet.tsx'];
 for(const file of files){
  const ui=read(file);
  assert.doesNotMatch(ui,/visualSheetHeight\([^;]*?,150\)/);
  assert.match(ui,/height-sheetHeight-insets.top>36/);
  assert.match(ui,/visualSheetHeight\(current,height,insets.top\)/);
  assert.match(ui,/<VisualResultControls/);
 }
 assert.equal(visualSheetHeight(2000,844,47),789);
 assert.equal(visualSheetHeight(2000,667,20),639);
});
