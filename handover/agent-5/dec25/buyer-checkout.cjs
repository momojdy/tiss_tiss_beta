// Loopback-only Buyer cart and orders in the same disposable cluster as community-mounted.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const ids=require('../evidence/dec24-evening-cross-role/general-records.json');
const mode=process.env.WANTISS_BUYER_MODE;
assert(['control','fixed','web','pickup'].includes(mode));
const out=process.env.WANTISS_COMMUNITY_OUTPUT;
const bridge=mode!=='web';
const pickup=mode==='pickup';
const total=pickup?5400:5525;
const calls=[];
async function mount(ctx,kind,run){
  const {db,customer,rpc,buyer,market,product,sku,address,business,voucher,groups,choices}=ctx;
  const server=serve(process.env.WANTISS_BUYER_WEB);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[
    '--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const errors=[],prompts=[],other=new Set();
  let peer=false;
  const state={writes:[],orders:[],receipts:[],quotes:[],confirmed:[],dialogs:prompts};
  const page=await browser.newPage({viewport:{width:430,height:920},serviceWorkers:'block'});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const button=name=>page.getByRole('button',{name,exact:true});
    const label=name=>page.getByText(name,{exact:true});
    const capture=name=>page.screenshot({path:path.join(out,name+'.png')});
    const expected=pickup?/^Confirm checkout\nUSD 54\.00 · wallet\nCancel\nConfirm$/:kind==='cart'?/^Confirm checkout\n.*55\.25.*wallet\nCancel\nConfirm$/:/^Confirm receipt\nOnly confirm if you received the goods.*\nNot received\nReceived$/;
    const pending=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),'wantiss.general.pending.v1.checkout.'+buyer+'.'+market);
    async function respond(action,accept){
      const event=page.waitForEvent('dialog');
      const click=action.click();
      const dialog=await event;
      prompts.push(dialog.message());
      if(!expected.test(dialog.message())){await dialog.dismiss();throw Error('Unexpected confirmation '+dialog.message());}
      if(accept)await dialog.accept();else await dialog.dismiss();
      await click;
    }
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(8500);
    await page.routeWebSocket('**/*',socket=>socket.close());
    await page.addInitScript(({value,peerId})=>{
      globalThis.buyerFixture=location.search==='?peer'?{...value,buyer:peerId}:value;
    },{value:{buyer,market,kind,bridge},peerId:ctx.other});
    const query=async(name,input)=>{
      calls.push(name);
      if(peer) {
        if(name==='hidden'||name==='discovery_ids')return [];
        assert(['cart','catalogue_state','preferences'].includes(name));
        assert.deepEqual(input,{p_market_id:market});
        const rows=await rpc(ctx.outsider,name,market);
        if(name==='cart')assert.deepEqual(rows,[]);
        return rows;
      }
      if(name==='orders'){
        assert.deepEqual(input,{p_business_id:null,p_offset:0,p_limit:30});
        const rows=await rpc(customer,name,null,0,30);
        assert(rows.every(row=>row.id===ids.order&&row.business_id===business&&row.items[0].sku_id===sku&&
          row.total_minor===total&&row.currency==='USD'&&!('merchant_net_minor' in row)));
        state.orders.push(rows);
        return rows;
      }
      if(name==='order_action'){
        assert.equal(kind,'orders');
        assert.deepEqual(input,{p_order_id:ids.order,p_action:'confirm_receipt',p_reason:null,p_reference:null});
        const row=await rpc(customer,name,input.p_order_id,input.p_action,null,null);
        state.confirmed.push(row);return row;
      }
      if(['cart','catalogue_state','preferences'].includes(name)){
        assert.deepEqual(input,{p_market_id:market});
        return rpc(customer,name,market);
      }
      if(name==='product_cards'){
        assert.deepEqual(input,{p_market_id:market,p_product_ids:[product]});
        const rows=await rpc(customer,name,market,[product]);
        assert(rows[0].skus.some(item=>item.id===sku&&item.price_minor===2700));
        return rows;
      }
      if(name==='variant_photos'){
        assert.deepEqual(input,{p_market_id:market,p_product_id:product});
        return rpc(customer,name,market,product);
      }
      if(name==='fulfillment_preview'){
        assert.equal(input.p_product_id,product);assert.equal(input.p_market_id,market);
        if(input.p_address_id!==null)assert.equal(input.p_address_id,address);
        const terms=await rpc(customer,name,market,product,input.p_address_id);
        if(input.p_address_id)assert.equal(terms.fee_minor,425);
        return terms;
      }
      if(name==='available_vouchers'){
        assert.deepEqual(input,{p_market_id:market,p_business_id:business,p_currency:'USD'});
        const rows=await rpc(customer,name,market,business,'USD');
        assert.deepEqual(rows.map(row=>row.id),[voucher]);return rows;
      }
      if(pickup&&(name==='cart_quote'||name==='begin_checkout')){
        const selected=[{business_id:business,items:[{sku_id:sku,quantity:2}],fulfillment_method:'store_pickup'}];
        assert.equal(input.p_market_id,market);
        assert.deepEqual(input.p_groups,selected);
        assert(!('p_choices' in input));
        if(name==='cart_quote'){
          const quote=await rpc(customer,name,market,JSON.stringify(selected));
          assert.deepEqual([quote.total_minor,quote.shipping_minor,quote.currency],[5400,0,'USD']);
          state.quotes.push(quote);return quote;
        }
        assert.deepEqual([input.p_rail,input.p_expected_total,input.p_expected_currency],['wallet',5400,'USD']);
        assert.equal((await pending()).key,input.p_operation_key);
        state.writes.push(input);
        const receipt=await rpc(customer,name,market,JSON.stringify(selected),'wallet',input.p_operation_key,5400,'USD');
        state.receipts.push(receipt);
        return state.writes.length===1?{...receipt,payment_rail:'card'}:receipt;
      }
      if(!pickup&&(name==='quote_vouchers'||name==='begin_voucher_checkout')){
        assert.equal(input.p_market_id,market);
        assert.deepEqual(input.p_groups,JSON.parse(groups));
        assert.deepEqual(input.p_choices,JSON.parse(choices));
        if(name==='quote_vouchers'){
          const quote=await rpc(customer,name,market,groups,choices);
          assert.deepEqual([quote.total_minor,quote.currency,quote.merchant_coupon_minor,quote.platform_coupon_minor],[5525,'USD',300,0]);
          assert(quote.payment_methods.includes('wallet'));
          state.quotes.push(quote);return quote;
        }
        assert.equal(kind,'cart');assert(bridge);
        assert.deepEqual([input.p_rail,input.p_expected_total,input.p_expected_currency],['wallet',5525,'USD']);
        assert.match(input.p_operation_key,/^[a-f0-9-]{36}$/);
        assert.equal((await pending()).key,input.p_operation_key);
        state.writes.push(input);
        if(mode==='control')return {id:ids.order,payment_state:'paid',payment_rail:'wallet',total_minor:5526,currency:'USD',cancelled:false};
        const receipt=await rpc(customer,name,market,groups,input.p_rail,input.p_operation_key,input.p_expected_total,input.p_expected_currency,choices);
        state.receipts.push(receipt);
        return state.writes.length===1?{...receipt,total_minor:5526}:receipt;
      }
      if(name==='discovery_ids'||name==='hidden')return []; // No ranked feed or personalization in this cart replay.
      throw Error('Unexpected General RPC '+name);
    };
    let chain=Promise.resolve();
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!=='https://ycbirmgppwavorwudlrv.supabase.co')return route.abort();
      const prefix='/rest/v1/rpc/wantiss_general_';
      let json;
      try{
        if(url.pathname==='/rest/v1/user_addresses'){
          const actor=peer?ctx.other:buyer;
          assert.equal(req.method(),'GET');assert.equal(url.searchParams.get('user_id'),'eq.'+actor);
          const {rows}=await db.query('select * from public.user_addresses where user_id=$1',[actor]);
          if(peer)assert(rows.every(row=>row.user_id===ctx.other&&row.id!==address));
          else assert.deepEqual(rows.map(row=>row.id),[address]);
          json=rows.map(row=>({...row,apartment:'',postal_code:'',delivery_notes:'',is_default:true}));
        }else if(url.pathname.startsWith(prefix)){
          const task=chain.then(()=>query(url.pathname.slice(prefix.length),req.postDataJSON()));
          chain=task.then(()=>{},()=>{});
          json=await task;
        }else{
          other.add(url.pathname);return route.abort();
        }
      }catch(err){
        errors.push(err.message);
        return route.fulfill({status:400,json:{message:'Rejected fixture action'}}).catch(()=>{});
      }
      return route.fulfill({json}).catch(()=>{});
    });
    await page.goto(origin);
    const switchActor=async otherAccount=>{
      peer=otherAccount;
      await page.goto(origin+(peer?'/?peer':'/'));
      await page.waitForLoadState('networkidle');
    };
    const result=await run({page,state,respond,button,label,pending,capture,switchActor});
    assert.deepEqual(errors,[]);
    return result;
  }catch(error){
    console.log('Fixture diagnostic',errors,[...other],calls);
    console.log((await page.locator('body').innerText().catch(()=>'' )).slice(-850));
    throw error;
  }finally{
    await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  }
}

exports.checkout=async ctx=>mount(ctx,'cart',async({page,state,respond,button,label,pending,capture,switchActor})=>{
  await label('Fixture jacket').first().waitFor();
  await page.getByTestId('general-cart-checkout').click();
  await page.getByTestId('general-checkout-screen').waitFor();
  if(pickup){
    await page.getByText(/^Pickup: Fixture street/).waitFor();
    await page.getByLabel('Store pickup',{exact:true}).click();
  }else{
    await label('Vouchers').click();
    await page.getByText(/off · EVENINGFIXTURE/).click();
    await label('Done').click();
  }
  await button('Get checkout total').click();
  await button('Pay now').waitFor();
  assert.equal(state.quotes.length,1);
  await page.getByText(pickup?/54\.00/:/55\.25/).first().waitFor();
  if(mode==='fixed'||pickup)await capture(mode+'-quote');
  if(!bridge){
    await button('Pay now').click();
    await page.waitForLoadState('networkidle');
    assert.equal(state.writes.length,0);assert.equal(await pending(),null);
    await button('Pay now').waitFor();
    console.log('CONTROL unmodified React Native Web Alert displayed no checkout confirmation and sent no payment request');
    return {control:true};
  }
  await respond(button('Pay now'),false);
  assert.equal(state.writes.length,0);assert.equal(await pending(),null);
  await respond(button('Pay now'),true);
  if(mode==='control'){
    await label('No General orders yet.').waitFor();
    assert.equal(state.writes.length,1);assert.equal(await pending(),null);
    assert.equal((await ctx.db.query('select count(*)::int as n from wantiss_import_private.general_orders')).rows[0].n,0);
    console.log('CONTROL mismatched USD 55.26 receipt cleared the pending USD 55.25 checkout and opened empty orders');
    return {control:true};
  }
  await button('Resume previous checkout').waitFor();
  assert.equal(state.writes.length,1);
  assert.equal((await pending()).key,state.writes[0].p_operation_key);
  await button('Resume previous checkout').scrollIntoViewIfNeeded();
  await page.getByTestId('general-checkout-screen').getByText(/Could not confirm/).waitFor();
  await capture(mode+'-retry');
  if(!pickup){
    await switchActor(true);
    await label('Your cart is empty').waitFor();
    assert.equal(await button('Resume previous checkout').count(),0);
    assert(!/Fixture jacket|55[.]25|EVENINGFIXTURE/.test(await page.locator('body').innerText()));
    assert.equal(state.writes.length,1);
    await switchActor(false);
    await button('Resume previous checkout').waitFor();
    assert.equal((await pending()).key,state.writes[0].p_operation_key);
    assert.equal(state.writes.length,1);
    await capture('buyer-resume');
    console.log('PASS same browser storage, unrelated account denied resume, original Buyer restored pending checkout after reload with no automatic write');
  }
  await respond(button('Resume previous checkout'),true);
  await label('Fixture merchant · awaiting acceptance').waitFor();
  assert.equal(await pending(),null);
  assert.equal(state.writes.length,2);assert.deepEqual(state.writes[0],state.writes[1]);
  assert.deepEqual(state.receipts[0],state.receipts[1]);
  assert.equal(state.orders.at(-1)[0].parent_id,state.receipts[0].id);
  await capture(mode+'-paid');
  if(pickup)console.log('PASS mounted plain pickup with no address or voucher, USD 54.00, rejected mismatched rail and replayed the same Wallet operation');
  else console.log('PASS mounted cart, delivery, merchant voucher, USD 55.25 quote, cancellation before submit, mismatched response retained retry key, same-operation Wallet recovery');
  return {result:state.receipts[0],operation:state.writes[0].p_operation_key};
});
exports.receive=async(ctx,shipped)=>mount(ctx,'orders',async({state,respond,button,label,capture})=>{
  await label('Fixture merchant · shipped').waitFor();
  assert.equal(state.orders.at(-1)[0].id,shipped.id);
  await label('2 × Fixture jacket · Blue').waitFor();
  await label('Synthetic delivery reference').waitFor();
  await respond(button('Confirm receipt'),false);
  assert.equal(state.confirmed.length,0);
  await respond(button('Confirm receipt'),true);
  await label('Fixture merchant · delivered').waitFor();
  assert.deepEqual(state.confirmed.map(row=>[row.id,row.state]),[[ids.order,'delivered']]);
  assert.equal(state.orders.at(-1)[0].state,'delivered');
  await capture('buyer-delivered');
  fs.writeFileSync(path.join(out,'buyer-readback.json'),JSON.stringify({order:shipped.id,sku:ctx.sku,
    product:ctx.product,market:ctx.market,address:ctx.address,business:ctx.business,voucher:ctx.voucher,
    totalMinor:shipped.total_minor,currency:shipped.currency,checks:state.orders.map(rows=>rows[0].state),
    checkoutRequests: calls.filter(name=>name==='begin_voucher_checkout').length,
    deliveryConfirmations:state.confirmed.length,fixtureDialog:true},null,2)+'\n');
  console.log('PASS mounted Buyer received dispatched SKU and reference, declined once, then confirmed delivery once');
});
