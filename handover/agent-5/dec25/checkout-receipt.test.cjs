// Behavioral client tests with no network and no payment SDK.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const root=process.env.HOME_CONSUMER_ROOT;
const ts=createRequire(path.resolve(root,'package.json'))('typescript');
const fixture=require('../evidence/dec25-community/receipt.json');
const {sku,market,address,business}=fixture;
const groups=[{business_id:business,items:[{sku_id:sku,quantity:2}],fulfillment_method:'delivery',address_id:address}];
const choices={merchant:{[business]:'EVENINGFIXTURE'}};
const operation='00000000-0000-4000-8000-000000001740';
const parent='00000000-0000-4000-8000-000000001743';
function client(reply){
  const source=fs.readFileSync(path.join(root,'src/lib/generalCommerce.ts'),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}};
  const imports={'./visualSearchLimit':{},'./generalShopChat':{},'./supabase':{supabase:{rpc:reply}}};
  new Function('require','module','exports',code)(key=>{
    assert(Object.hasOwn(imports,key),key);return imports[key];
  },mod,mod.exports);
  return mod.exports;
}
for(const vouchers of [false,true]){
  const label=vouchers?'merchant voucher':'plain cart';
  const total=vouchers?5525:5825;
  function context(){
    let response;
    const requests=[];
    const api=client(async(name,args)=>{requests.push({name,args});return response;});
    return {
      requests,
      call(rail,data,error=null){
        response={data,error};
        const quote={market_id:market,total_minor:total,currency:'USD',payment_methods:[rail]};
        return vouchers?api.beginGeneralVoucherCheckout(market,groups,rail,operation,quote,choices):
          api.beginGeneralCheckout(market,groups,rail,operation,quote);
      },
      receipt(rail,edits={}){return {id:parent,total_minor:total,payment_rail:rail,payment_state:'paid',currency:'USD',cancelled:false,...edits};},
    };
  }
  for(const rail of ['wallet','card']){
    test(label+' '+rail+' forwards exact terms and preserves supported parent replays',async()=>{
      const c=context();
      const states=['paid','partially_refunded','refunded',...(rail==='card'?['disputed','unpaid']:[])];
      for(const payment_state of states){
        const receipt=c.receipt(rail,{payment_state});
        assert.deepEqual(await c.call(rail,receipt),receipt);
        assert.deepEqual(c.requests.at(-1),{
          name:vouchers?'wantiss_general_begin_voucher_checkout':'wantiss_general_begin_checkout',
          args:{p_market_id:market,p_groups:groups,p_rail:rail,p_operation_key:operation,p_expected_total:total,
            p_expected_currency:'USD',...(vouchers?{p_choices:choices}:{})},
        });
      }
      if(rail==='card'){
        const cancelled=c.receipt(rail,{payment_state:'unpaid',cancelled:true});
        assert.deepEqual(await c.call(rail,cancelled),cancelled);
      }
    });
    test(label+' '+rail+' rejects malformed, mismatched and contradictory receipts without retry',async()=>{
      const c=context();
      const bad=[null,[],false,{},...[
        {id:'unbound'},{id:null},{payment_state:'success'},{payment_state:null},{cancelled:0},{cancelled:true},
        {total_minor:String(total)},{total_minor:total+1},{currency:'CAD'},
        {payment_rail:rail==='card'?'wallet':'card'},
        ...(rail==='wallet'?[{payment_state:'unpaid'},{payment_state:'disputed'}]:[]),
      ].map(value=>c.receipt(rail,value))];
      for(const receipt of bad)await assert.rejects(c.call(rail,receipt),/GENERAL_CHECKOUT_UNCONFIRMED/);
      assert.equal(c.requests.length,bad.length);
    });
    test(label+' '+rail+' preserves server rejection for existing checkout recovery',async()=>{
      const c=context();
      const failure={code:'40001',message:'GENERAL_QUOTE_CHANGED'};
      await assert.rejects(c.call(rail,null,failure),error=>error===failure);
      assert.equal(c.requests.length,1);
    });
  }
}
