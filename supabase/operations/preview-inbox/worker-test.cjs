const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict');
const source=fs.readFileSync('supabase/functions/preview-inbox/index.ts','utf8');
let handler,claim=[],calls=[];
const Deno={serve:h=>handler=h,env:{get:key=>'test'}};
const fetch=async (url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>url.startsWith('https:')?{data:[{status:'ok'}]}:claim}};
Function('Deno','fetch',ts.transpile(source,{target:ts.ScriptTarget.ES2022}))(Deno,fetch);
async function run(job){
  const body=JSON.stringify({job});
  calls=[];
  await handler(new Request('https://example.org',{method:'POST',body,headers:{'content-length':String(body.length)}}));
}
(async()=>{
await run('junk');assert.equal(calls.length,0);
await run(crypto.randomUUID());assert.equal(calls.length,1);
for (const kind of ['message','notice','verify']) {
claim=[{kind,token:'synthetic',code:'ABC123'}];
await run(crypto.randomUUID());assert.equal(calls.length,2);
const [alert]=JSON.parse(calls[1].opts.body);
assert.equal(alert.to,'synthetic');assert.equal(alert.body.includes('ABC123'),kind==='verify');
assert.equal(alert.channelId,'wantiss-inbox');
}
console.log('Mock Edge claim and delivery passed');
})();
