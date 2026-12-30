const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript');
const screen=fs.readFileSync('src/screens/Konsoliss/KonsolissBookSpace.tsx','utf8');
const helpers=screen.slice(screen.indexOf('type HistoryEntry='),screen.indexOf("const R='#A90E02'"));
const mod={exports:{}};new Function('module','exports',ts.transpileModule(helpers,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
const {historyStart,historyCompare,mergeBookingHistory,bookingHistoryGroup,cursorFilter}=mod.exports;
const row=(i,t)=>({id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),created_at:t});
test('all 153 records appear once across tied and skewed streams',()=>{
 const orders=Array.from({length:96},(_,i)=>row(i,'2026-12-26T10:00:00.123456+00:00')).reverse();
 const quotes=Array.from({length:57},(_,i)=>row(i+100,'2026-12-25T10:00:00.123456+00:00')).reverse();
 let pos=historyStart(),all=[];
 const fetch=(rows,p)=>p.done?[]:rows.slice(p.cursor?rows.findIndex(r=>r.id===p.cursor.id)+1:0).slice(0,31);
 for(let n=0;!pos.order.done||!pos.quote.done;n++){assert.ok(n<10);const p=mergeBookingHistory(fetch(orders,pos.order),fetch(quotes,pos.quote),pos);all.push(...p.page);pos=p.next;}
 assert.equal(all.length,153);assert.equal(new Set(all.map(e=>e.kind+e.record.id)).size,153);assert.deepEqual(all.map(e=>e.record),[...orders,...quotes]);
});
test('empty, interleaved and submillisecond records',()=>{
 const a=row(1,'2026-12-26T10:00:00.123001+00:00'),b=row(2,'2026-12-26T10:00:00.123002+00:00');
 assert.equal(mergeBookingHistory([a],[b],historyStart()).page[0].kind,'quote');
 assert.ok(mergeBookingHistory([],[],historyStart()).next.order.done);
 const orders=Array.from({length:75},(_,i)=>row(i,new Date(Date.UTC(2026,11,26,0,0,i*2)).toISOString())).reverse();
 const quotes=Array.from({length:75},(_,i)=>row(i+100,new Date(Date.UTC(2026,11,26,0,0,i*2+1)).toISOString())).reverse();
 let pos=historyStart(),all=[];const fetch=(rows,p)=>p.done?[]:rows.slice(p.cursor?rows.findIndex(r=>r.id===p.cursor.id)+1:0).slice(0,31);
 for(let i=0;!pos.order.done||!pos.quote.done;i++){assert.ok(i<10);const p=mergeBookingHistory(fetch(orders,pos.order),fetch(quotes,pos.quote),pos);all.push(...p.page);pos=p.next;}
 assert.equal(all.length,150);assert.deepEqual(all,[...all].sort(historyCompare));assert.equal(new Set(all.map(e=>e.record.id)).size,150);
 assert.match(cursorFilter(a),/created_at\.lt\./);assert.throws(()=>cursorFilter({...a,id:'x,or(foo)'}));
});
test('relative dates use local calendar days',()=>{
 const now=new Date(2026,11,26,10),tx=(_k,f)=>f,at=n=>new Date(2026,11,26-n,23).toISOString();
 for(const [n,label] of [[0,'Today'],[1,'Yesterday'],[2,'Thursday'],[7,'Last week'],[14,'2 weeks ago'],[30,'Last month'],[60,'2 months ago'],[90,'Earlier']])assert.equal(bookingHistoryGroup(at(n),now,'en',tx).title,label);
});
test('screen syntax and wiring',()=>{
 assert.match(screen,/<SectionList/);assert.match(screen,/onEndReached=/);assert.match(screen,/<RefreshControl/);assert.doesNotMatch(screen,/accessibilityLabel="Refresh"/);
 assert.match(screen,/maxHeight:height\*\.86/);assert.match(screen,/cursorFilter\(pos\.order\.cursor\)/);
 const out=ts.transpileModule(screen,{fileName:'KonsolissBookSpace.tsx',reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
 assert.deepEqual(out.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);
});
test('support history does not lose the 51st request at a timestamp tie',()=>{
 const input=Array.from({length:101},(_,i)=>row(101-i,'2026-12-26T10:00:00.123456+00:00'));
 const all=[];
 let left=input;
 while(left.length){
  const result=mod.exports.supportPage(left.slice(0,51));
  all.push(...result.items);
  if(!result.next)break;
  assert.ok(cursorFilter(result.next).includes(result.items.at(-1).id));
  left=left.filter(r=>r.id<result.next.id);
 }
 assert.deepEqual(all,input);
 assert.equal(mod.exports.supportPage(input.slice(0,50)).next,null);
 assert.throws(()=>mod.exports.supportPage(null));
});
