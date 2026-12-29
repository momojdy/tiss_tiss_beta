const {test}=require('node:test'),assert=require('node:assert/strict');
const {resolveShare}=require('../supabase/functions/konsoliss-sourcing-lookup/share.ts');
test('Taobao, Tmall and 1688 direct links require no network request',async()=>{
 for(const link of ['item.taobao.com/item.htm?id=123','detail.tmall.com/item.htm?id=123','detail.1688.com/offer/123.html'])
  assert.equal((await resolveShare('分享 https://'+link+' 。',()=>assert.fail())).source_product_id,'123');
});
test('short codes use fixed hosts, one hop, no credentials, no forwarding of user parameters',async()=>{
 for(const [code,end] of [['m.tb.cn/h.Abc123','item.taobao.com/item.htm?id=123'],['qr.1688.com/s/Abc123','detail.1688.com/offer/123.html']]){
  const source=await resolveShare('https://'+code+'?tracking=ignore',async(url,opts)=>{
   assert.equal(url,'https://'+code);assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');
   return Response.redirect('https://'+end);
  });
  assert.equal(source.source_product_id,'123');
 }
});
test('reject multiple, ambiguous, disallowed, chained and cross-market URLs',async()=>{
 let calls=0;
 for(const link of ['https://m.tb.cn.evil.test/h.Abc123','https://item.taobao.com/item.htm?id=1&id=2','https://m.tb.cn/h.Abc123 https://m.tb.cn/h.Other','http://m.tb.cn/h.Abc123','https://m.tb.cn/user']){
  await assert.rejects(resolveShare(link,async()=>{calls++;throw Error()}));
 }
 assert.equal(calls,0);
 for(const link of ['https://localhost/','https://m.tb.cn/h.Other','https://detail.1688.com/offer/99.html'])
  await assert.rejects(resolveShare('https://m.tb.cn/h.Abc123',async()=>Response.redirect(link)));
});
