const {test}=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs');
const target={};
new Function('exports',ts.transpileModule(fs.readFileSync('src/features/konsoliss/generalSpaceCheck.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(target);
test('General checks booked space without granting shipping on missing data or account changes',async()=>{
 for(const data of ['book_space','space_booked'])assert.equal(await target.checkSpace('a',async()=>'a',async()=>({data})),data);
 let owner='a';
 await assert.rejects(target.checkSpace('a',async()=>owner,async()=>{owner='b';return {data:'space_booked'}}));
 await assert.rejects(target.checkSpace('a',async()=>'a',async()=>({data:null})));
 await assert.rejects(target.checkSpace('a',async()=>'a',async()=>({data:'space_booked',error:true})));
});
