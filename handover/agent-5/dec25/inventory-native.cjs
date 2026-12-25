const assert=require('node:assert/strict');
module.exports=async({db,merchant,outsider,sql,rpc,business,market,id,source})=>{
 const {confirmsMerchantSave:ok}=await import(source+'/src/screens/businessSpace/generalSavedInventory.ts');
 // Install only the two pricing prerequisites and the scoped save routines on this disposable fixture.
 await db.query(sql('20261225123000').split('create function public.wantiss_general_set_quantity_price_tiers')[0]);
 await db.query(sql('20261226091500').split('CREATE OR REPLACE FUNCTION public.wantiss_general_publish')[0]);
 await db.query(sql('20261218135223').slice(sql('20261218135223').indexOf('CREATE OR REPLACE FUNCTION public.wantiss_general_save_product')));
 const d=await rpc(merchant,'create_manual',business,id(1989));
 const rows=Array.from({length:170},(_,i)=>({id:id(5000+i),name:'Variant '+i,stock:i,price_minor:2000,source_sku_id:'S'+i}));
 await db.query('update wantiss_import_private.general_drafts set source_facts=$1 where id=$2',[JSON.stringify({skus:rows.map(({source_sku_id})=>({source_sku_id}))}),d.id]);
 const input={p_revision:d.revision,p_stock:null,p_currency:'USD',p_price_minor:2000,p_compare_at_minor:null,p_draft_id:d.id,p_market_id:market,p_additional_market_ids:null,p_skus:rows};
 const read=()=>rpc(merchant,'get_draft',business,d.id);
 const save=list=>rpc(merchant,'save_product',business,d.id,d.revision,'Inventory','Fixture','USD',2000,null,null,JSON.stringify(list),'Tools',market,300,true,null);
 await merchant.query('begin');
 const short=await save(rows.slice(0,150));
 assert.equal(short.sku_rows.length,150);assert(!ok(input,short,await read()));
 await merchant.query('rollback');
 const receipt=await save(rows),saved=await read();
 assert(ok(input,receipt,saved));
 assert.equal(saved.sku_rows.reduce((sum,row)=>sum+row.stock,0),14365);
 for(const delta of [{id:rows[0].id},{stock:null},{price_minor:2001},{source_sku_id:'S3'},{name:'Other'}]){
  const changed=structuredClone(saved);Object.assign(changed.sku_rows[169],delta);assert(!ok(input,receipt,changed));
 }
 console.log('PASS 150-row partial write detected and rolled back, 170 SKU IDs, source links, prices, names and 14365 stock confirmed, five corruptions denied');
 for(const scope of ['product','sku']){
  const previous=await read();
  const tiers=[{minimum_quantity:2,unit_price_minor:2000},{minimum_quantity:8,unit_price_minor:1800}];
  const args=[business,d.id,previous.revision,scope,2,JSON.stringify(tiers)];
  const terms={p_draft_id:d.id,p_revision:previous.revision,p_scope:scope,p_minimum:2,p_tiers:tiers};
  await assert.rejects(rpc(outsider,'set_quantity_pricing',...args),{code:'42501'});
  const result=await rpc(merchant,'set_quantity_pricing',...args);
  const current=await read();
  assert(ok(terms,result,current));
  assert(!ok(terms,result,{...current,quantity_minimum_order:1}));
  assert(!ok(terms,result,{...current,quantity_price_tiers:tiers.slice(0,1)}));
  assert(!ok(terms,result,{...current,revision:previous.revision}));
  console.log('PASS',scope,'tiers and minimum, outsider denied, incorrect minimum, missing tier and stale revision rejected');
 }
};
