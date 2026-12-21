const {id,isolatedPostgres}=require('../delivery3/tests/native-postgres.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const read=p=>readFileSync(p,'utf8');
const sql=(target,...args)=>execFileSync('python3',[__dirname+'/merchant-upgrade.py',target,...args],{encoding:'utf8'});
const migration=name=>read('supabase/migrations/'+name+'.sql');
const [biz,other,owner,limited,foreign,product,listing,reviewer]=[1,2,3,4,5,6,7,8].map(id);

test('restore existing authorities, enforce membership after waits and roll back',async()=>{
 await isolatedPostgres(async(db,open)=>{
  await db.query(read(__dirname+'/../dec17/merchant/stayz-workspace.fixture.sql'));
  await db.query('begin;'+migration('20261206170826_wantiss_stayz_publication_workspace')+'\ncommit;');
  await db.query(`
   alter table businesses add column verification text default 'verified';
   create table auth.users(id uuid primary key);
   create schema wantiss_import_private;
   create table wantiss_admin_account_restrictions(target_user_id uuid,status text,scope text,starts_at timestamptz,ends_at timestamptz);
   create table goodies_products(id uuid primary key default gen_random_uuid(),business_id uuid,name text,description text,
     price numeric,emoji text,aisle text,photo_url text,photo_urls jsonb,restriction text,stock integer,review_status text default 'pending',
     reviewed_by uuid,review_note text,reviewed_at timestamptz,is_available boolean,updated_at timestamptz);
   create function public.goodies_admin_assert() returns void language plpgsql as $$begin raise insufficient_privilege; end$$;
   insert into businesses(id) values('${biz}'),('${other}');
   insert into auth.users values('${owner}'),('${foreign}'),('${limited}');
   insert into business_members values('${biz}','${owner}','owner'),('${biz}','${limited}','staff'),('${other}','${foreign}','owner');
   insert into goodies_products(id,business_id,name,stock,is_available) values('${product}','${biz}','Mango',1,false);
   insert into stayz_listings(id,business_id,name) values('${listing}','${biz}','Lodge');
   insert into private.fixture_stayz_permissions values('${reviewer}','ecosystem','edit'),('${reviewer}','content.publish','manage');
  `);
  const imp=migration('20261217101239_wantiss_product_import_phase1_foundation');
  await db.query(imp.slice(imp.indexOf('create function wantiss_import_private.account_allowed'),imp.indexOf('-- Merchant capability/status')));
  const general=migration('20261217110401_wantiss_general_phase4_drafts');
  await db.query(`
    create table public.business_features(business_id uuid,feature text,status text);
    insert into public.business_features values('${biz}','general','active'),('${other}','general','active');
    create table public.wantiss_shopping_markets(market_id uuid primary key,is_listed boolean);
    create table wantiss_import_private.jobs(id uuid primary key);
    create table wantiss_import_private.source_snapshots(id uuid primary key);
  `);
  await db.query(general.slice(0,general.indexOf('create function wantiss_import_private.array_or_empty')));
  await db.query(general.slice(general.indexOf('create function wantiss_import_private.draft_view'),general.indexOf('create function public.wantiss_general_list_drafts')));
  await db.query(sql('general','--rollback'));
  await db.query('insert into wantiss_import_private.general_drafts(id,business_id,operation_key) values($1,$2,$3)',[product,biz,id(33)]);
  const onboarding=migration('20261217203133_wantiss_general_goodies_catalogue_onboarding');
  await db.query(onboarding.slice(onboarding.indexOf('create or replace function private.goodies_merchant_can_operate')));
  await db.query(migration('20261217174815_goodies_merchant_product_publication'));
  await db.query(sql('goodies','--rollback'));
  await db.query(`create trigger moderation before update on goodies_products for each row execute function goodies_products_enforce_update_moderation();
    revoke execute on function public.goodies_vendor_set_product_availability(uuid,uuid,boolean),
    public.goodies_vendor_save_product(uuid,uuid,text,text,numeric,text,integer,text,text,jsonb) from public;
    grant execute on function public.goodies_vendor_set_product_availability(uuid,uuid,boolean),
    public.goodies_vendor_save_product(uuid,uuid,text,text,numeric,text,integer,text,text,jsonb) to authenticated;`);
  const actor=async uid=>{const c=await open();await c.query("set role authenticated;set request.jwt.claim.sub='"+uid+"';set statement_timeout='6s'");return c;};
  const manager=await actor(owner),staff=await actor(limited),outside=await actor(foreign),admin=await actor(reviewer);
  const value=async(q,params=[])=>Object.values((await db.query(q,params)).rows[0])[0];
  const allowed=(u,only)=>value('select wantiss_import_private.member_allowed($1,$2,$3)',[biz,u,only]);
  assert.equal(await allowed(owner,true),true);assert.equal(await allowed(foreign,false),false);
  assert.equal(await allowed(limited,false),false);
  await db.query("update business_members set role='admin' where user_id=$1",[limited]);
  assert.equal(await allowed(limited,false),true);assert.equal(await allowed(limited,true),false);
  await db.query("insert into wantiss_admin_account_restrictions values($1,'active','importer',now(),null)",[owner]);
  assert.equal(await allowed(limited,false),false);
  await db.query("delete from wantiss_admin_account_restrictions;update business_members set role='staff' where role='admin'");
  const stock=(c,n,name='Mango',b=biz)=>c.query("select goodies_vendor_save_product($1,$2,$3,null,1,'fruit',$4,'none',null,'[]')",[b,product,name,n]);
  const publish=c=>c.query('select goodies_vendor_set_product_availability($1,$2,true)',[biz,product]);
  const save=()=>manager.query("select wantiss_stayz_vendor_save_v1($1,$2,null,(select current_setting('test.version'))::timestamptz,jsonb_build_object('name','Modified'),false)",[biz,listing]);
  const review=()=>admin.query("select wantiss_stayz_review_decision_v1($1,current_setting('test.version'),true)",[listing]);
  const revoke="delete from business_members where role='owner' and business_id='"+biz+"'";
  const restore=()=>db.query("insert into business_members values($1,$2,'owner')",[biz,owner]);
  async function race(table,c,op,remove){
    await db.query('begin');
    try {
      await db.query('select * from '+table+' for update');
      const pending=op().then(()=>null,e=>e.code);
      let blocked=false;
      for(let i=0;i<200;i++){
        if(await value('select pg_backend_pid()=any(pg_blocking_pids($1))',[c.processID])){blocked=true;break;}
        await new Promise(resolve=>setTimeout(resolve,5));
      }
      assert.ok(blocked,'writer did not wait on fixture row');
      await db.query(remove);await db.query('commit');
      return await pending;
    } finally {await db.query('rollback');}
  }
  const digest=()=>value("select md5(string_agg(pg_get_functiondef(oid),'' order by proname,pronamespace::regnamespace::text)) from pg_proc where proname in ('wantiss_general_save_draft','goodies_vendor_save_product','goodies_vendor_set_product_availability','wantiss_stayz_vendor_save_v1','wantiss_stayz_review_decision_v1')");
  const original=await digest();
  await assert.rejects(db.query(sql("goodies")),/Missing dependency/);await db.query("rollback");
  assert.equal(await race('goodies_products',manager,()=>stock(manager,5),revoke),null);
  assert.equal(await value('select stock from goodies_products'),5);
  await restore();
  await db.query(read(__dirname+'/manager-lock.unversioned.sql'));
  for(const target of ['goodies','stayz','general'])await db.query(sql(target));
  const draft=(c,n,rev=1,b=biz)=>c.query("select wantiss_general_save_draft($1,$2,$3,'Tea','Green','USD',250,null,$4,'[]','Tea',null,10,true) result",[b,product,rev,n]);
  await assert.rejects(draft(staff,2),{code:'42501'});
  await assert.rejects(draft(outside,2,1,other),{code:'P0002'});
  await assert.rejects(draft(manager,-1),{code:'23514'});
  assert.equal(await race('wantiss_import_private.general_drafts',manager,()=>draft(manager,9),revoke),'42501');
  await restore();
  assert.equal(await race('wantiss_import_private.general_drafts',manager,()=>draft(manager,9),"update public.business_features set status='inactive'"),'42501');
  await db.query("update public.business_features set status='active';update public.businesses set verification='pending'");
  assert.equal(await allowed(owner,true),false);
  const updated=(await draft(manager,3)).rows[0].result;
  assert.equal(updated.revision,2);assert.equal(updated.stock,3);assert.equal(updated.business_id,undefined);
  await assert.rejects(draft(manager,6),{code:'40001'});
  await db.query("update public.businesses set verification='verified'");
  await assert.rejects(manager.query('select private.wantiss_lock_workspace_manager($1)',[biz]),{code:'42501'});
  await assert.rejects(stock(staff,2),{code:'42501'});
  await assert.rejects(stock(outside,2,'Other',other),{code:'P0002'});
  await assert.rejects(stock(manager,-1),{code:'22023'});
  for(const op of [()=>stock(manager,8),()=>publish(manager)]){
    assert.equal(await race('goodies_products',manager,op,revoke),'42501');await restore();
  }
  assert.equal(await value('select stock=5 and not is_available from goodies_products'),true);
  await stock(manager,0);await assert.rejects(publish(manager),{code:'P0001'});
  await stock(manager,3);await publish(manager);
  assert.equal(await value("select is_available and review_status='approved' from goodies_products"),true);
  await stock(manager,3,'Pineapple');
  assert.equal(await value("select not is_available and review_status='pending' and merchant_published_at is null from goodies_products"),true);
  await db.query("update goodies_products set review_status='rejected'");
  await assert.rejects(publish(manager),{code:'42501'});
  const v=await value('select updated_at::text from stayz_listings');
  for(const c of [manager,admin])await c.query("select set_config('test.version',$1,false)",[v]);
  assert.equal(await race('stayz_listings',manager,save,revoke),'42501');
  await restore();assert.equal(await value('select name from stayz_listings'),'Lodge');
  await db.query("update stayz_listings set moderation_status='in_review'");
  assert.equal(await race('stayz_listings',admin,review,"delete from private.fixture_stayz_permissions where capability='content.publish'"),'42501');
  assert.equal(await value('select published from stayz_listings'),false);
  for(const target of ['general','stayz','goodies'])await db.query(sql(target,'--rollback'));
  await db.query('drop function private.wantiss_lock_workspace_manager(uuid)');
  assert.equal(await digest(),original);
  console.log('PASS importer scope, Goodies stock and moderation, General stock, six deterministic blocked writes, rollback function parity');
 });
});
