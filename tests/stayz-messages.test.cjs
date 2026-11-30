const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);
const{mergeStayzMessages}=require('../src/screens/Stayz/stayzMessageMerge.ts');
const message=(id,time)=>({id,createdAt:time,body:id,mine:true});
test('a stale poll cannot erase a newly confirmed send',()=>{const older=message('a','2026-11-13T09:00:00Z'),newer=message('b','2026-11-13T09:00:01Z');assert.deepEqual(mergeStayzMessages([older,newer],[older]),[older,newer]);});
test('polls and retries merge each message once in deterministic time order',()=>{const a=message('a','2026-11-13T09:00:00Z'),b=message('b','2026-11-13T09:00:00Z');assert.deepEqual(mergeStayzMessages([b],[a,b]),[a,b]);});
