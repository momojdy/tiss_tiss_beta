const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(name) {
  const file = path.join(__dirname, '../src/shared/featurePalette', name + '.ts');
  const {outputText} = ts.transpileModule(readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}});
  const module = {exports:{}};
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports);
  return module.exports;
}
const {
  DEFAULT_PALETTE, featureOrigin, decodePalette, decodePublishedPalette, aggregateIndicator, originIndicator,
  features, colorFields, menuBackground, featurePalette, contrastInk,
} = load('contract');
const {defaultMenu} = load('menuDefaults');
const document = features => ({schema:1, baseVersion:0, features});

test('all 22 origins round-trip every palette field independently in both appearances', () => {
  const keys = Object.keys(features);
  assert.equal(keys.length, 22);
  for (const [index, feature] of keys.entries()) {
    const light = Object.fromEntries(colorFields.map((field, i) => [field, '#' + (1000 + 25 * index + i).toString(16).padStart(6,'0')]));
    const dark = Object.fromEntries(colorFields.map((field, i) => [field, '#' + (2000 + 25 * index + i).toString(16).padStart(6,'0')]));
    const input = document({[feature]:{light:{...light,menuOpacity:.75},dark:{...dark,menuOpacity:0}}});
    assert.deepEqual(decodePalette(input), input);
    for (const [mode, value] of [['light',light],['dark',dark]]) {
      for (const field of colorFields) {
        assert.equal(originIndicator(input, feature, mode, field, '#FFFFFF'), value[field]);
        for (const other of keys.filter(key => key !== feature)) {
          assert.equal(originIndicator(input, other, mode, field, '#FFFFFF'), '#FFFFFF');
        }
      }
      const menu = featurePalette(input,feature,mode);
      assert.match(menuBackground(menu, defaultMenu(feature,mode).menuBackground), /^rgba\(/);
    }
  }
});

test('mixed and unknown origin retain the surface fallback even when configured colors match', () => {
  const input = document({
    goodies:{light:{messageIndicator:'#123456'}},
    stayz:{light:{messageIndicator:'#123456'}},
    general:{light:{messageIndicator:'#876543'}},
  });
  const badge = (...origins) => aggregateIndicator(input,origins.map(featureOrigin),'light','messageIndicator');
  assert.equal(badge('Goodies','Pumping Goodies'),'#123456');
  assert.equal(badge('Goodies','Stayz'),'#BD279F');
  assert.equal(badge('Goodies','unknown'),'#BD279F');
  assert.equal(badge('Friends'),'#876543');
  assert.equal(badge('unknown'),'#BD279F');
  assert.equal(featureOrigin('Arts & Lits'),'artslits');
  assert.equal(featureOrigin('arts'),'artslits');
  assert.equal(featureOrigin('Eventiss'),'gatherz');
  assert.equal(featureOrigin('constructor'),undefined);
});

test('invalid payloads and cache versions fail closed while zero opacity is valid', () => {
  for (const wrong of [[],null,{schema:2,baseVersion:0,features:{}},
    document({ghost:{}}),document({goodies:{night:{}}}),
    document({goodies:{light:{menuOpacity:1.1}}}),document({goodies:{light:{menuOpacity:'0.5'}}}),
    document({goodies:{light:{menuIcon:'#FFF'}}}),document({goodies:{light:{menuText:'red'}}}),document({goodies:{light:{menuText:'#ABCDEF\n'}}}),
    document({goodies:{light:{unknown:'#000000'}}}),document({goodies:{light:{menuOpacity:-.1}}}),
  ]) assert.equal(decodePalette(wrong),null);
  assert.equal(decodePublishedPalette({version:3,payload:{...document({}),baseVersion:3}}),null);
  assert.equal(decodePublishedPalette({version:0,payload:document({goodies:{}})}),null);
  assert.deepEqual(decodePublishedPalette(DEFAULT_PALETTE),DEFAULT_PALETTE);
  assert.ok(decodePalette(document({goodies:{light:{menuOpacity:0}}})));
  assert.equal(menuBackground({},'rgba(255,225,198,0.94)'),'rgba(255,225,198,0.94)');
  assert.equal(menuBackground({menuBackground:'#FFFFFF'},'rgba(255,225,198,0.94)'),'rgba(255,255,255,0.94)');
  assert.equal(menuBackground({menuOpacity:0},'#FFE1C6'),'rgba(255,225,198,0)');
});

test('white/black count text meets 4.5:1 on all audited defaults and sampled override colors', () => {
  function luminance(hex) {
    const linear = [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  }
  const backgrounds = [...Object.values(load('contract').originColors),'#BF008E','#BD279F','#2D5BFF','#4C73FF'];
  for(let i=0;i<16777216;i+=4093) backgrounds.push('#'+i.toString(16).padStart(6,'0'));
  for(const background of backgrounds) {
    const values=[luminance(background),luminance(contrastInk(background))].sort((a,b)=>a-b);
    assert.ok((values[1]+.05)/(values[0]+.05)>=4.5,background);
  }
});
