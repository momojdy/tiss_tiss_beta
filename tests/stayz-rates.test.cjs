const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);
let cache=null,writes=0;
require.cache[require.resolve('../src/screens/Stayz/stayzStorage.ts')]={exports:{readJSON:async()=>cache,writeJSON:async()=>{writes++}}};
const{loadRates,fallbackRates}=require('../src/screens/Stayz/stayzRates.ts');
test('valid fresh display rates do not need a network request',async()=>{const original=global.fetch;try{cache={at:Date.now(),rates:{USD:1,HTG:140,DOP:60}};global.fetch=()=>{throw new Error('Unexpected fetch')};assert.deepEqual(await loadRates(),cache.rates)}finally{global.fetch=original}});
test('invalid cached rates cannot render infinity or negative prices',async()=>{const original=global.fetch;try{cache={at:Date.now(),rates:{USD:1,HTG:Infinity,DOP:-1}};global.fetch=async()=>({ok:false});assert.deepEqual(await loadRates(),fallbackRates())}finally{global.fetch=original}});
test('invalid provider rates retain a valid cached estimate without saving bad data',async()=>{const original=global.fetch;try{writes=0;cache={at:Date.now()-86400000,rates:{USD:1,HTG:140,DOP:60}};global.fetch=async()=>({ok:true,json:async()=>({rates:{HTG:'invalid',DOP:60}})});assert.deepEqual(await loadRates(),cache.rates);assert.equal(writes,0)}finally{global.fetch=original}});
