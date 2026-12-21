const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {id,isolatedPostgres}=require('../delivery3/tests/native-postgres.cjs');
const read=p=>readFileSync(p,'utf8');
const [{body}]=JSON.parse(read(process.env.WANTISS_STAYZ_BODY));
assert.equal(createHash('sha256').update(body).digest('hex'),'3336926a6e5db2a17ef8442708224ab2ad654ef16df49cd2f05c43bff8b2312d');

test('Stayz rechecks wall time after waiting on Wallet without blocking recovery',async()=>{
 await isolatedPostgres(async(db,open)=>{
  const [buyer,foreign,shop,listing]=[1,2,3,4].map(id);
  await db.query(`
    create schema auth;create schema stayz_private;create role authenticated;create role anon;
    create function auth.uid() returns uuid stable language sql as $$select current_setting('test.uid')::uuid$$;
    create table businesses(id uuid,verification text);
    create table stayz_listings(id uuid primary key,business_id uuid,published boolean,updated_at timestamptz,currency text,name text,host_fee_percent numeric);
    create table stayz_checkout_quotes(id uuid primary key,user_id uuid,input jsonb,quote jsonb,listing_id uuid,listing_version timestamptz,
      reservation_id uuid,expires_at timestamptz);
    create table wallets(user_id uuid primary key,balance numeric,updated_at timestamptz);
    create table wallet_transactions(user_id uuid,amount numeric,direction text,status text,description text,feature_name text,
      activity_type text,reference_id text,metadata jsonb);
    create table stayz_reservations(id uuid primary key default gen_random_uuid(),listing_id uuid,user_id uuid,mode text,start_at timestamptz,
      end_at timestamptz,guests int,subtotal numeric,tax numeric,cleaning_fee numeric,discount numeric,total numeric,currency text,status text,metadata jsonb);
    create function stayz_private.stock_available(uuid,text,int,timestamptz,timestamptz) returns boolean language sql as $$select true$$;
    create function stayz_private.notify_booking(uuid,text,text,boolean) returns void language plpgsql as $$begin end$$;
    insert into businesses values('${shop}','verified');
    insert into stayz_listings values('${listing}','${shop}',true,now(),'USD','Synthetic',0);
    insert into wallets values('${buyer}',100,null);
    create function public.stayz_book_quote(p_quote uuid,p_special text) returns jsonb language plpgsql security definer set search_path='' as $body$${body}$body$;
    revoke execute on function public.stayz_book_quote(uuid,text) from public;
    grant execute on function public.stayz_book_quote(uuid,text) to authenticated;
  `);
  async function actor(uid){
    const c=await open();await c.query("set role authenticated;set test.uid='"+uid+"';set statement_timeout='6s'");return c;
  }
  const first=await actor(buyer),second=await actor(buyer),other=await actor(foreign);
  const book=async(c,k)=>(await c.query('select stayz_book_quote($1,null) r',[id(k)])).rows[0].r;
  const quote=k=>db.query(`insert into stayz_checkout_quotes
    select $1,$2,jsonb_build_object('mode','overnight','guests',1,'start',now()+interval '1 day','end',now()+interval '2 days'),
    '{"total":12.34,"base":12.34,"tax":0,"cleaning":0}',id,updated_at,null,clock_timestamp()+interval '30 seconds'
    from stayz_listings`,[id(k),buyer]);
  async function wait(k,deadline){
    await quote(k);
    await db.query('update stayz_checkout_quotes set '+deadline+' where id=$1',[id(k)]);
    await db.query('begin;select * from wallets for update');
    const pending=book(first,k);
    let blocked=false;
    for(let n=0;n<150;n++){
      if((await db.query('select pg_backend_pid()=any(pg_blocking_pids($1)) b',[first.processID])).rows[0].b){blocked=true;break;}
      await new Promise(resolve=>setTimeout(resolve,5));
    }
    await db.query('select pg_sleep(0.55);commit');
    assert.ok(blocked);
    return pending;
  }
  const expiry="expires_at=clock_timestamp()+interval '450 milliseconds'";
  assert.equal((await wait(10,expiry)).ok,true);
  await db.query('truncate stayz_reservations,wallet_transactions,stayz_checkout_quotes;update wallets set balance=100');
  const patch=s=>read(__dirname+'/stayz-deadline.'+s+'.sql');
  await db.query(patch('unversioned'));
  assert.equal((await wait(11,expiry)).reason,'unavailable');
  assert.equal((await wait(12,"input=input||jsonb_build_object('start',clock_timestamp()+interval '450 milliseconds')")).reason,'unavailable');
  await quote(13);assert.equal((await book(other,13)).reason,'unavailable');
  const [a,b]=await Promise.all([book(first,13),book(second,13)]);
  assert.equal(a.ok,true);assert.deepEqual(a,b);
  await db.query('update stayz_checkout_quotes set expires_at=now()');
  assert.deepEqual(await book(second,13),a);
  assert.deepEqual((await db.query('select balance::text,(select count(*)::int from wallet_transactions) debits,(select count(*)::int from stayz_reservations) bookings from wallets')).rows,[{balance:'87.66',debits:1,bookings:1}]);
  await db.query(patch('rollback'));
  const result=(await db.query("select prosrc,has_function_privilege('anon',oid,'execute') exposed from pg_proc where proname='stayz_book_quote'")).rows[0];
  assert.equal(result.prosrc,body);assert.equal(result.exposed,false);
  console.log('PASS reproduced wait past deadline, guarded expiry and start time, owner denial, concurrent retries, exact debit, recovery and rollback');
 });
});
