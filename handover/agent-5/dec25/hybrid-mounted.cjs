// Only local Chromium and the Agent 1 disposable PostgreSQL runner. No production URLs are contacted.
const {isolatedPostgres,read,id,op}=require('../../agent-1/dec25/evening/operators.cjs');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const [consumer,admin,out]=process.argv.slice(2);
const copy=JSON.parse(fs.readFileSync(path.join(out,'copy.json'),'utf8'));
const rows=[],failures=[],saves=[];
const example=Object.fromEntries(['glowz','gatherz'].map(f=>[f,require('../../agent-4/dec25-hybrid/fixtures/'+f+'.json').examples[0]]));
const who=(feature,role)=>example[feature].actors[role];
const fixture=(feature,kind)=>example[feature].contexts[kind];
const [g,w,t,v]=['glowz','gatherz'].flatMap(f=>['dualIndependent','business'].map(kind=>fixture(f,kind).operatorId));
const u=who('glowz','dual-role'),peer=who('glowz','unrelated'),staff=who('glowz','authorized-staff');
const context=(feature,operator,actor=u)=>({feature,operator,actor,name:feature==='glowz'?'Glowz':'Gatherz',
  owner:[g,t].includes(operator)?'independent':'business',workspace:[g,t].includes(operator)?null:fixture(feature,'business').workspaceId});
function log(message){console.log('PASS',message);}
const capture=(page,name)=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
isolatedPostgres(async(db,open)=>{
  for(const file of ['fixture.sql','operators.unversioned.sql','api.unversioned.sql','decisions.fixture.sql'])await db.query(read(file));
  const clients=new Map();
  for(const feature of ['glowz','gatherz']){
    const actor=who(feature,'dual-role');
    for(const user of [actor,who(feature,'unrelated')]){
      await db.query('insert into auth.users(id) values($1)',[user]);
      const c=await open(); await c.query('set role authenticated');
      await c.query("select set_config('test.uid',$1,false)",[user]);clients.set(user,c);
    }
    for(const kind of ['dualIndependent','business']){
      const {operatorId,workspaceId,reviewId}=fixture(feature,kind);
      const member=workspaceId? id(feature==='glowz'?301:302) : null;
      if(workspaceId){
        await db.query("insert into businesses values($1,'verified')",[workspaceId]);
        await db.query("insert into business_members values($1,$2,$3)",[member,actor,workspaceId]);
        await db.query("insert into business_features values($1,$2,'active')",[workspaceId,feature]);
      }
      await db.query('insert into '+op+'operators values($1,$2,$3,$4)',[operatorId,feature,workspaceId,workspaceId?null:actor]);
      await db.query('insert into synthetic.reviews values($1,$2,true)',[operatorId,reviewId]);
      await db.query("insert into synthetic.grants select $1,$2,$3,action,true from unnest(array['view','edit','create']) action",[operatorId,actor,member]);
    }
  }
  const a=clients.get(u);
  const list=async(c,f)=>(await c.query('select * from wantiss_operator_list_v1($1)',[f])).rows;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const servers=[];
  async function mounted(directory,initial){
    const server=serve(directory); servers.push(server);
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage({viewport:{width:414,height:860},serviceWorkers:'block'});
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>failures.push(e.message));
    await page.routeWebSocket('**/*',socket=>socket.close());
    await page.addInitScript(session=>{globalThis.session=session;},initial);
    return {origin,page,button:text=>page.getByRole('button',{name:text,exact:true})};
  }
  try {
    const grants=Object.fromEntries([g,w,t,v].map(id=>[id,['edit','create']]));
    const {page,origin,button}=await mounted(consumer,{actor:u,feature:'glowz',epoch:'1',grants});
    const accessRefresh=process.env.WANTISS_OPERATOR_REFRESH;
    const ownership=process.env.WANTISS_OPERATOR_OWNERSHIP;
    if(ownership)assert(['control','fixed'].includes(ownership));
    let conflictingOwner=null;
    let failList=false,holdList=false,unlockList,notifyList;
    const heldList=new Promise(r=>{unlockList=r;});
    const requestedList=new Promise(r=>{notifyList=r;});
    let actor=u,foreign=false,corrupt=false,late=false,release,started;
    const delayed=new Promise(r=>{release=r;});
    const reading=new Promise(r=>{started=r;});
    const client=()=>clients.get(actor);
    await page.route('**/*',async route=>{
      const request=route.request(), url=new URL(request.url()), endpoint=url.pathname;
      if(url.origin===origin || ['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!=='https://ycbirmgppwavorwudlrv.supabase.co')return route.abort();
      const reply=(json,status=200)=>route.fulfill({json,status}).catch(()=>undefined);
      try {
        if(endpoint==='/functions/v1/wantiss-public-content')return reply({content:copy,assets:[]});
        const args=request.postDataJSON();
        if(endpoint==='/rest/v1/rpc/wantiss_operator_list_v1'){
          assert.deepEqual(Object.keys(args),['p_feature']);
          if(holdList){notifyList();await heldList;}
          if(failList)return reply({code:'42501',message:'Fixture access revoked'},403);
          const contexts=await list(client(),args.p_feature);
          if(conflictingOwner){
            const selected=contexts.find(row=>row.scope===conflictingOwner);
            assert(selected);
            // Corrupt only the intercepted response. The schema forbids a second operator for this owner.
            contexts.push({...selected,operator_id:id(890)});
          }
          return reply(contexts);
        }
        const {p_expected_actor,p_feature,p_operator,p_resource,p_after,p_revision,p_title}=args;
        if(endpoint==='/rest/v1/rpc/wantiss_operator_drafts_v1'){
          assert.deepEqual(Object.keys(args).sort(),['p_after','p_expected_actor','p_feature','p_operator','p_resource']);
          const {rows}=await client().query('select * from wantiss_operator_drafts_v1($1,$2,$3,$4,$5)',
            [p_expected_actor,p_feature,p_operator,p_resource,p_after]);
          if(late){started();await delayed;}
          return reply(foreign?rows.map(r=>({...r,operator_id:w})):rows);
        }
        assert.equal(endpoint,'/rest/v1/rpc/wantiss_operator_save_v1');
        assert.deepEqual(Object.keys(args).sort(),['p_expected_actor','p_feature','p_operator','p_resource','p_revision','p_title']);
        saves.push(args);
        const result=await client().query('select * from wantiss_operator_save_v1($1,$2,$3,$4,$5,$6)',
          [p_expected_actor,p_feature,p_operator,p_resource,p_revision,p_title]);
        return reply(corrupt?result.rows.map(r=>({...r,resource_id:peer})):result.rows);
      } catch (error) {
        if(!['42501','PT409'].includes(error.code))failures.push(error.message);
        return reply({code:error.code,message:'Rejected fixture action'},409);
      }
    });
    const select=o=>page.getByRole('button').filter({hasText:o});
    const text=s=>page.getByText(s,{exact:true});
    const cms=s=>button(s+' · en');
    const success=()=>text('Changes confirmed. · en').waitFor();
    const field=page.getByRole('textbox');
    async function save(title) {
      await field.fill(title);await cms('Confirm change').click();
    }
    const rotate=async(feature,epoch,user=who(feature,'dual-role'))=>{
      actor=user;
      await page.evaluate(s=>globalThis.rotate(s),{feature,actor,epoch,grants});
    };
    await page.goto(origin);
    await text('Choose an operating context · en').waitFor();
    assert.equal(await cms('New service draft').count(),0);
    for(const [feature,individual,business,kind] of [['glowz',g,w,'service'],['gatherz',t,v,'event']]){
      if(feature==='gatherz')await rotate(feature,'2');
      if(ownership){
        const initialWrites=saves.length;
        await select(individual).waitFor();
        for(const owner of ['business','independent']){
          conflictingOwner=owner;
          await rotate(feature,feature+'-'+owner);
          if(ownership==='control'){
            await select(id(890)).waitFor();
            await select(individual).waitFor();await select(business).waitFor();
            console.log('CONTROL',feature,owner,'duplicate owner displayed as another selectable operator');
          }else{
            await text('Access changed. Select an authorized operator again. · en').waitFor();
            for(const operator of [individual,business,id(890)])assert.equal(await select(operator).count(),0);
            assert.equal(await cms('New '+kind+' draft').count(),0);
            log(feature+' rejected duplicate '+owner+' ownership and cleared the entire selector');
          }
          await capture(page,ownership+'-'+feature+'-'+owner);
          conflictingOwner=null;
          if(ownership==='fixed')await cms('Reload operators').click();
          else await rotate(feature,feature+'-valid-'+owner);
          await select(individual).waitFor();await select(business).waitFor();
          assert.equal(await select(id(890)).count(),0);
        }
        // Grant a second real workspace view only in this disposable database.
        const base=feature==='glowz'?900:910;
        const [shop,member,extra,approval]=[base,base+1,base+2,base+3].map(id);
        await db.query("insert into businesses values($1,'verified')",[shop]);
        await db.query("insert into business_members values($1,$2,$3)",[member,actor,shop]);
        await db.query("insert into business_features values($1,$2,'active')",[shop,feature]);
        await db.query('insert into '+op+'operators values($1,$2,$3,null)',[extra,feature,shop]);
        await db.query('insert into synthetic.reviews values($1,$2,true)',[extra,approval]);
        await db.query("insert into synthetic.grants values($1,$2,$3,'view',true)",[extra,actor,member]);
        await rotate(feature,feature+'-second');
        await select(extra).click();
        await text('No records for this operator. · en').waitFor();
        await select(individual).waitFor();await select(business).waitFor();
        assert.equal(await cms('New '+kind+' draft').count(),0);
        assert.equal(saves.length,initialWrites);
        await assert.rejects(client().query('select * from wantiss_operator_save_v1($1,$2,$3,null,null,$4)',[actor,feature,extra,'Denied']),{code:'42501'});
        await capture(page,ownership+'-'+feature+'-readonly');
        await db.query("update synthetic.grants set active=false where op=$1",[extra]);
        await rotate(feature,feature+'-revoke');
        await select(individual).waitFor();await select(business).waitFor();
        await select(extra).waitFor({state:'detached'});
        assert.equal((await db.query('select id from '+op+'drafts where operator_id=$1',[extra])).rowCount,0);
        log(feature+' second workspace stayed read-only, SQL creation denied, revocation retained only the original two operators');
      }
      for(const operator of [individual,business]){
        await select(operator).click();
        await cms('New '+kind+' draft').click();
        const seed=fixture(feature,operator===business?'business':'dualIndependent');
        // Pin only the disposable UUID default. The client must still send null ID and revision.
        assert.match(seed.draftId,/^[0-9a-f-]{36}$/);
        await db.query("alter table "+op+"drafts alter column id set default '"+seed.draftId+"'::uuid");
        const title=seed.title;
        await save(title); await success();
        const row=(await db.query('select id,title,revision from '+op+'drafts where operator_id=$1',[operator])).rows[0];
        assert.equal(row.id,seed.draftId);assert.equal(row.title,title); assert.equal(row.revision,'1');
        await cms('Edit title').click();await save(title+' revised');await success();
        assert.equal(saves.at(-1).p_resource,row.id);assert.equal(saves.at(-1).p_revision,'1');
        const record=(await db.query('select * from '+op+'drafts where id=$1 and operator_id=$2',[row.id,operator])).rows[0];
        assert.equal(record.title,title+' revised'); assert.equal(record.revision,'2');
        assert(!(await page.locator('body').innerText()).includes(fixture(feature,operator===business?'dualIndependent':'business').title+' revised'));
        rows.push({feature,operator,kind,resource:row.id,revision:'2',status:'draft',context:context(feature,operator,who(feature,'authorized-staff'))});
        if(operator===business)await capture(page,feature+'-workspace');
      }
      log(feature+' created and revised independent and workspace drafts on distinct operator IDs');
    }
    await rotate('glowz','3');await select(g).click();await cms('Edit title').click();
    await a.query("select * from wantiss_operator_save_v1($1,'glowz',$2,$3,2,'Concurrent title')",[u,g,rows[0].resource]);
    await save('Stale title');
    await text('The record changed. Review the latest version. · en').waitFor();
    assert((await page.locator('body').innerText()).includes('Concurrent title'));
    rows[0].revision='3';
    await cms('Edit title').click();
    await db.query("update synthetic.grants set active=false where op=$1 and action='edit'",[g]);
    await save('Unauthorized edit');await text('Access changed. Select an authorized operator again. · en').waitFor();
    assert.equal(await select(g).count(),0);
    grants[g]=['create'];await rotate('glowz','3a');await select(g).click();await page.getByText(/Concurrent title/).waitFor();
    assert.equal(await cms('Edit title').count(),0);
    foreign=true;await select(g).click();await text('Access changed. Select an authorized operator again. · en').waitFor();
    assert(!(await page.locator('body').innerText()).includes('Concurrent title'));
    foreign=false;await cms('Reload operators').click();
    await select(w).click();await cms('Edit title').click();corrupt=true;await save('Workspace title');
    await text('Could not confirm the update. Reload before trying again. · en').waitFor();
    rows[1].revision='3';
    assert.equal(saves.length,11);
    corrupt=false;
    await db.query("insert into "+op+"drafts(id,operator_id,feature,title,revision) select ('ffffffff-ffff-4fff-8fff-'||lpad(n::text,12,'0'))::uuid,$1,'glowz','Page test '||n,9007199254740993 from generate_series(1,50) n",[w]);
    await cms('Reload operators').click();await select(w).click();await cms('Next drafts').click();
    await page.getByText(/Page test 50$/).waitFor();
    assert((await page.locator('body').innerText()).includes('9007199254740993'));
    assert(!(await page.locator('body').innerText()).includes('Workspace title'));
    await cms('All drafts').click();await page.getByText(/Workspace title/).waitFor();
    log('UUID continuation page and decimal revision beyond safe JavaScript integer range');
    if(accessRefresh){
      assert(['control','fixed'].includes(accessRefresh));
      // The host refreshes the authorization projection without changing account or epoch.
      await cms('Edit title').first().click();
      await field.fill('Unsaved workspace title');
      const grant=enabled=>db.query("update synthetic.grants set active=$2 where op=$1 and action='view'",[w,enabled]);
      await grant(false);
      assert.deepEqual((await list(a,'glowz')).map(r=>r.operator_id),[g]);
      const sameAccount=()=>page.evaluate(()=>globalThis.rotate({...globalThis.session}));
      await sameAccount();
      await select(w).waitFor({state:'detached'});
      await select(g).waitFor();
      if(accessRefresh==='control'){
        assert((await page.locator('body').innerText()).includes('Workspace title'));
        assert.equal(await field.inputValue(),'Unsaved workspace title');
        await capture(page,'control-removed-business');
        console.log('CONTROL view grant removed in SQL and operator absent from refreshed list but old record and unsaved field still visible');
        assert.deepEqual(failures,[]);
        return;
      }
      const cleared=async()=>{
        assert(!(await page.locator('body').innerText()).includes('Workspace title'));
        assert.equal(await field.count(),0);
        assert.equal(await cms('Edit title').count(),0);
      };
      await cleared();
      await capture(page,'fixed-removed-business');
      await select(g).click();await page.getByText(/Concurrent title/).waitFor();
      assert.equal(await cms('Edit title').count(),0);
      failList=true;await sameAccount();
      await text('Access changed. Select an authorized operator again. · en').waitFor();
      assert.equal(await select(g).count(),0);
      assert(!(await page.locator('body').innerText()).includes('Concurrent title'));
      await cleared();
      failList=false;await grant(true);
      await cms('Reload operators').click();await select(w).waitFor();
      await cleared();
      await select(w).click();await page.getByText(/Workspace title/).waitFor();
      assert.equal(saves.length,11);
      log('same-account business view revocation cleared the open editor, independent view retained its own grants, denial cleared both and reload required a new selection');
      await rotate('gatherz','3b');await select(t).click();await cms('Edit title').click();
      const privateTitle=fixture('gatherz','dualIndependent').title+' revised';
      assert.equal(await field.inputValue(),privateTitle);
      const independent=enabled=>db.query("update synthetic.grants set active=$2 where op=$1 and action='view'",[t,enabled]);
      await independent(false);
      assert.deepEqual((await list(client(),'gatherz')).map(row=>row.operator_id),[v]);
      holdList=true;
      await sameAccount();
      await Promise.race([requestedList,page.waitForTimeout(6000).then(()=>{throw Error('List request did not start');})]);
      try {
        await text('Checking operator access… · en').waitFor();
        assert.equal(await field.count(),0);
        assert.equal(await select(t).count(),0);
        assert(!(await page.locator('body').innerText()).includes(privateTitle));
      } finally {holdList=false;unlockList();}
      await select(v).waitFor();
      assert.equal(await select(t).count(),0);
      assert.equal(await cms('New event draft').count(),0);
      await capture(page,'fixed-removed-independent');
      await select(v).click();await cms('Edit title').click();
      assert.equal(await field.inputValue(),fixture('gatherz','business').title+' revised');
      assert.equal(saves.length,11);
      await independent(true);
      await rotate('glowz','3c');await select(w).waitFor();
      log('Gatherz independent title hidden during delayed refresh, only the business remained, no automatic selection or writes');
    }
    late=true;await select(w).click();await reading;
    await rotate('glowz','4',peer);release();
    await text('No approved operators available. · en').waitFor();
    assert(!(await page.locator('body').innerText()).includes('Workspace title'));
    log('stale revision refreshed, edit revocation cleared access, wrong owner and malformed receipt denied, late account result discarded');
    await page.close();

    const review=await mounted(admin,{feature:'glowz',actor:staff,epoch:'1',grant:true});
    const screen=review.page;
    await screen.route('**/*',route=>new URL(route.request().url()).origin===review.origin?route.continue():route.abort());
    let wrong=false;
    await screen.exposeFunction('queueForReview',feature=>({actor:who(feature,'authorized-staff'),feature,rows:rows.filter(r=>r.feature===feature)}));
    await screen.exposeFunction('readForReview',async target=>{
      const row=rows.find(r=>r.resource===target.resource&&r.operator===target.operator&&r.kind===target.kind&&r.feature===target.feature);
      assert(row);
      const saved=(await db.query('select title, revision from '+op+'drafts where id=$1 and operator_id=$2 and feature=$3',[target.resource,target.operator,target.feature])).rows[0];
      return {...row,resource:wrong?id(401):row.resource,revision:saved.revision,title:saved.title};
    });
    await screen.goto(review.origin);
    const refresh=review.button('Refresh review queue');
    for(const feature of ['glowz','gatherz']){
      if(feature==='gatherz')await screen.evaluate(actor=>globalThis.rotate({...globalThis.session,actor,epoch:'2',feature:'gatherz'}),who(feature,'authorized-staff'));
      await refresh.click();
      for(const row of rows.filter(r=>r.feature===feature)){
        await screen.getByRole('button').filter({hasText:row.resource}).click();
        const title=(await db.query('select title from '+op+'drafts where id=$1',[row.resource])).rows[0].title;
        await screen.getByText(title,{exact:true}).waitFor();
        assert((await screen.locator('body').innerText()).includes(row.operator));
      }
      await capture(screen,feature+'-review');
    }
    wrong=true;
    await screen.getByRole('button').filter({hasText:rows[2].resource}).click();
    await screen.getByText('Could not confirm the review record. Refresh the queue.').waitFor();
    await screen.evaluate(()=>globalThis.rotate({...globalThis.session,epoch:'3',grant:false}));
    await refresh.waitFor({state:'detached'});
    assert.deepEqual(failures,[]);
    const audit=(await db.query('select record_id,revision from '+op+'history order by seq')).rows;
    assert.equal(audit.length,10);
    for (const row of rows) assert.equal(audit.filter(x=>x.record_id===row.resource).length,Number(row.revision));
    fs.writeFileSync(path.join(out,'scoped-records.json'),JSON.stringify({rows,audit},null,2)+'\n');
    log('same four database records in mounted staff projection, mismatched detail and revoked staff hidden, ten SQL audit entries');
  } finally {
    await browser.close();await Promise.all(servers.map(server=>new Promise(r=>server.close(r))));
  }
}).catch(error=>{console.error(error);process.exitCode=1;});
