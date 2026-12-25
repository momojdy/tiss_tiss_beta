// Only invoked by general-commerce-paired.test.cjs inside its disposable cluster.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const ids=require('../evidence/dec24-evening-cross-role/general-records.json');
const root=process.env.WANTISS_COMMUNITY_WEB, out=process.env.WANTISS_COMMUNITY_OUTPUT;
const staff='10100000-0000-4000-8000-000000000002';
const copy=JSON.parse(fs.readFileSync(path.join(out,'copy.json'),'utf8'));
const moderator='general.customer_feedback.manage';
const reference='Synthetic delivery reference';

exports.pin=async db=>{
  // Fix only generated UUIDs in the empty test database. All states and values
  // continue to come from the tracked functions. No SQL here is a migration.
  for(const [table,key,condition] of [
    ['catalogue','product','true'],['catalogue_skus','sku',"new.name='Blue'"],
    ['voucher_drafts','voucher',"new.code='EVENINGFIXTURE'"],['orders','order','true'],
    ['customer_reviews','feedback','true'],['product_questions','question','true'],['product_answers','answer','true'],
  ]){
    assert.match(ids[key],/^[a-f0-9-]{36}$/);
    await db.query(`create function public.fixture_pin_${table}() returns trigger language plpgsql as $$
       begin if ${condition} then new.id:='${ids[key]}'::uuid; end if; return new; end $$;
       create trigger fixture_identity before insert on wantiss_import_private.general_${table}
       for each row execute function public.fixture_pin_${table}();`);
  }
};

async function runBrowser(test){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[
    '--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const servers=[],errors=[];
  async function open(build,init,handle){
    const server=serve(path.join(root,build));
    servers.push(server);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage({viewport:{width:425,height:900},serviceWorkers:'block'});
    page.setDefaultTimeout(8500);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(value=>Object.assign(globalThis,value),init);
    await page.routeWebSocket('**/*',socket=>socket.close());
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!=='https://ycbirmgppwavorwudlrv.supabase.co')return route.abort();
      if(url.pathname==='/functions/v1/wantiss-public-content')return route.fulfill({json:{content:copy,assets:[]}});
      const prefix='/rest/v1/rpc/wantiss_general_';
      if(!url.pathname.startsWith(prefix))return route.abort();
      let json;
      try{ json=await handle(url.pathname.slice(prefix.length),req.postDataJSON()); }
      catch(error){errors.push(error.message);return route.fulfill({status:400,json:{message:'Fixture rejected'}}).catch(()=>{});}
      return route.fulfill({json}).catch(()=>{});
    });
    await page.goto(origin);
    return {page,button:name=>page.getByRole('button',{name,exact:true}),label:name=>page.getByText(name,{exact:true}),
      capture:async name=>page.screenshot({path:path.join(out,name+'.png')})};
  }
  try{await test(open);assert.deepEqual(errors,[]);}
  catch(error){
    console.error(errors);
    for(const context of browser.contexts())for(const page of context.pages())
      console.error((await page.locator('body').innerText({timeout:1200}).catch(()=>'' )).slice(-450));
    throw error;
  }finally{
    await browser.close();
    for(const server of servers){server.closeAllConnections();await new Promise(r=>server.close(r));}
  }
}

exports.dispatch=async({merchant,rpc,order,business,crossRoleOrder})=>{
  assert.equal(order.id,ids.order);
  const writes=[];
  await runBrowser(async open=>{
    const {page,button,label,capture}=await open('orders',{},async(name,input)=>{
      if(name==='orders'){
        assert.deepEqual(input,{p_business_id:business,p_offset:0,p_limit:30});
        return rpc(merchant,name,business,0,30);
      }
      assert.equal(name,'order_action');
      const action=writes.length===0?'accept':'ship';
      assert.deepEqual(input,{p_action:action,p_order_id:order.id,p_reason:null,p_reference:action==='ship'?reference:null});
      const receipt=await rpc(merchant,name,order.id,action,null,input.p_reference);
      writes.push(receipt);
      return receipt;
    });
    await label(order.id).waitFor();
    await label('2 × Fixture jacket · Blue').waitFor();
    await button('Accept order').click();
    await label('accepted · paid').waitFor();
    assert.deepEqual(writes[0],await crossRoleOrder('accepted'));
    await page.getByLabel('Tracking or handoff reference',{exact:true}).fill(reference);
    await button('Mark dispatched / ready for pickup').click();
    await label('shipped · paid').waitFor();
    await label('Order update confirmed.').waitFor();
    assert.equal(writes.length,2);
    await capture('merchant-dispatched');
    console.log('PASS mounted 0075 accepted and dispatched the original paid order and Blue SKU, confirmed by all role reads');
  });
  return {accepted:writes[0],shipped:writes[1]};
};

exports.community=async({db,actor,rpc,merchant,customer,outsider,product,market,owner,business,order,sku,address,media,voucher})=>{
  assert.deepEqual([product,sku,media,voucher,order.id,order.total_minor,order.currency],
    [ids.product,ids.sku,ids.media,ids.voucher,ids.order,ids.totalMinor,ids.currency]);
  const review='Synthetic review of published SKU',question='Synthetic question for the published product',answer='Synthetic answer for the same product';
  const admin=await actor(staff);
  await db.query("insert into public.wantiss_admin_staff(user_id,display_name,status,role) values ($1,'Fixture moderator','active','staff')",[staff]);
  await db.query("insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values ($1,'general.orders.manage','view'),($1,$2,'manage')",[staff,moderator]);
  const read=identity=>rpc(identity,'community',market,product,0);
  const writes=[],attempts=[];
  let ordersRead=false;
  await runBrowser(async open=>{
    const init=view=>({communityFixture:{view,product,market,...(view==='merchant'?{owner,business}:{})}});
    const submitBuyer=async(name,input)=>{
      if(name==='community'||name==='reviewable'){
        assert.deepEqual(input,{p_market_id:market,p_product_id:product,...(name==='community'?{p_offset:0}:{})});
        if(name==='community')return read(customer);
        return rpc(customer,name,market,product);
      }
      if(name==='submit_customer_review'){
        assert.deepEqual(input,{p_order_id:order.id,p_sku_id:sku,p_rating:5,p_body:review,p_seller_rating:null});
        const saved=await rpc(customer,name,order.id,sku,5,review,null);
        assert.equal(saved,ids.feedback);
        return saved;
      }
      assert.equal(name,'ask_question');
      assert.deepEqual([input.p_market_id,input.p_product_id,input.p_body],[market,product,question]);
      const saved=await rpc(customer,name,market,product,input.p_operation_key,question);
      assert.equal(saved,ids.question);
      return saved;
    };
    const panel=await open('admin',{feedbackStaffId:staff},async(name,input)=>{
      if(name==='admin_orders'){
        assert.deepEqual(input,{p_offset:0,p_limit:30});
        const rows=await rpc(admin,name,0,30);
        assert.deepEqual(rows.map(row=>[row.id,row.items[0].sku_id,row.state]),[[ids.order,ids.sku,'delivered']]);
        ordersRead=true;
        return rows;
      }
      if(name==='feedback_queue'){
        assert.equal(input.p_offset,0);
        const rows=await rpc(admin,name,0);
        for(const row of rows){
          assert.equal(row.product_id,product);
          assert(!['buyer_id','author_id','order_id'].some(key=>key in row));
        }
        return rows;
      }
      assert.equal(name,'feedback_decide');
      const [kind,key]=[['review','feedback'],['question','question'],['answer','answer']][writes.length];
      assert.deepEqual(input,{p_kind:kind,p_id:ids[key],p_approve:true,p_reason:'Synthetic approval'});
      const saved=await rpc(admin,name,kind,input.p_id,true,input.p_reason);
      assert.equal(saved,true);writes.push({kind,id:input.p_id});
      return saved;
    });
    await panel.button('Open').click();
    await panel.page.getByText(/Fixture jacket/).first().waitFor();
    assert(ordersRead);
    await panel.button('Customer feedback').click();
    const empty=panel.label('No pending feedback on this page.');
    await empty.waitFor();
    async function approve(body,id){
      await panel.button('Refresh feedback').click();
      await panel.label(body).waitFor();
      await panel.button('Approve').click();
      await panel.page.getByText(new RegExp(id)).waitFor();
      await panel.page.getByLabel('Audit reason',{exact:true}).fill('Synthetic approval');
      if(id===ids.answer)await panel.capture('staff-answer');
      await panel.button('Confirm').click();
      await empty.waitFor();
      assert.equal(writes.at(-1).id,id);
    }
    const buyer=await open('fixed',init('reviews'),submitBuyer);
    await buyer.page.getByText(/^Blue · /).click();
    await buyer.page.getByRole('radio',{name:'5 stars'}).first().click();
    await buyer.page.getByLabel('Review',{exact:true}).fill(review);
    await buyer.button('Submit').click();
    await buyer.label(review).waitFor();
    assert.equal((await read(outsider)).reviews.length,0);
    await approve(review,ids.feedback);
    assert.equal((await read(outsider)).reviews[0].id,ids.feedback);
    await buyer.page.reload();
    await buyer.label(review).waitFor();
    assert.equal(await buyer.label('Review a delivered purchase').count(),0);
    await buyer.capture('buyer-verified');
    console.log('PASS mounted Buyer verified review tied to delivered order and exact SKU, pending invisible to peer, staff decision and Buyer readback');
    const qa=await open('fixed',init('questions'),submitBuyer);
    await qa.page.getByLabel('Question or answer',{exact:true}).fill(question);
    await qa.button('Submit').click();
    await qa.label(question).waitFor();
    assert.equal((await read(merchant)).questions.length,0);
    await approve(question,ids.question);
    const sellerPage=async control=>{
      const seller=await open(control?'control':'fixed',init('merchant'),async(name,input)=>{
        if(name==='community'){
          assert.deepEqual(input,{p_market_id:market,p_product_id:product,p_offset:0});
          return read(merchant);
        }
        assert.equal(name,'answer_question');
        assert.deepEqual([input.p_question_id,input.p_body],[ids.question,answer]);
        if(control)return ids.feedback;
        attempts.push(input);
        const actual=await rpc(merchant,name,ids.question,input.p_operation_key,answer);
        assert.equal(actual,ids.answer);
        return attempts.length===1?ids.feedback:actual;
      });
      const button=name=>seller.button(name+(control?'':' · en'));
      await button('Product questions').click();
      await seller.label(question).waitFor();
      await button('Answer as seller').click();
      await seller.page.getByRole('textbox').fill(answer);
      await button('Submit seller answer').click();
      return {seller,button};
    };
    const before=await sellerPage(true);
    await before.seller.label('Answer submitted for moderation').waitFor();
    assert.deepEqual((await read(merchant)).questions[0].answers,[]);
    await before.seller.page.close();
    console.log('CONTROL unrelated review UUID displayed seller submission success without an answer');
    const {seller,button}=await sellerPage(false);
    await seller.page.getByText(/^Could not confirm the answer/).waitFor();
    assert.equal(await seller.page.getByTestId('answer-notice').innerText(),'');
    assert.equal(await seller.page.getByRole('textbox').inputValue(),answer);
    await seller.capture('seller-unconfirmed');
    await button('Submit seller answer').click();
    await seller.label('Answer submitted for moderation · en').waitFor();
    await seller.label(answer).waitFor();
    assert.deepEqual(attempts[0],attempts[1]);
    assert.equal(attempts.length,2);
    assert.equal((await read(merchant)).questions[0].answers.length,1);
    await seller.capture('seller-pending');
    await qa.page.reload();
    await qa.label(question).waitFor();
    assert.equal(await qa.label(answer).count(),0);
    await db.query('delete from public.wantiss_admin_permission_grants where staff_user_id=$1 and permission_key=$2',[staff,moderator]);
    await assert.rejects(rpc(admin,'feedback_decide','answer',ids.answer,true,'Revoked fixture grant'),{code:'42501'});
    await assert.rejects(rpc(admin,'feedback_queue',0),{code:'42501'});
    await db.query("insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values ($1,$2,'manage')",[staff,moderator]);
    await approve(answer,ids.answer);
    await qa.page.reload();
    await qa.label(answer).waitFor();
    await qa.label('Seller').waitFor();
    await qa.capture('buyer-approved');
    assert.deepEqual((await read(customer)).questions[0].answers.map(a=>[a.id,a.author_kind,a.state]),[[ids.answer,'seller','approved']]);
    console.log('PASS same question, preserved retry key, one pending seller answer, revoked staff denied, scoped moderation and mounted Buyer readback');
  });
  fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify({product,sku,media,market,business,address,voucher,order:order.id,totalMinor:order.total_minor,
    currency:order.currency,rail:'isolated-wallet',moderator:staff,writes,sellerAttempts:attempts.length},null,2)+'\n');
  return {feedback:ids.feedback,question:ids.question,answer:ids.answer};
};
