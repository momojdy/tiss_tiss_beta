const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async({sql,race,root})=>{
 const operation=fs.readFileSync(path.join(root,'supabase/operations/goodies-enable-usd-htg-refresh.sql'),'utf8');
 const snapshot=()=>sql("select jsonb_build_object('orders',(select jsonb_agg(to_jsonb(o) order by id) from public.goodies_orders o),'wallets',(select jsonb_agg(to_jsonb(w) order by id) from public.wallets w),'walletTransactions',(select jsonb_agg(to_jsonb(t) order by id) from public.wallet_transactions t),'settlements',(select jsonb_agg(to_jsonb(s) order by order_id) from private.goodies_order_settlements s),'payouts',(select jsonb_agg(to_jsonb(p) order by id) from private.goodies_vendor_payouts p),'stock',(select jsonb_agg(jsonb_build_object('id',id,'stock',stock) order by id) from public.goodies_products))");
 const before=snapshot();
 const approvedMultiplier=1.0077;
 const body=operation.replace(/^begin;$/m,'').replace(/^commit;$/m,'');
 assert.throws(()=>sql(`begin;update private.goodies_fx_refresh_config set enabled=false,wantiss_multiplier=null,multiplier_source_rate_id=null;update public.exchange_rates set is_active=false;${body}commit;`),/approved existing Wantiss rate adjustment is required/);
 assert.throws(()=>sql(`begin;update private.goodies_fx_refresh_config set enabled=true,wantiss_multiplier=0,multiplier_source_rate_id=null;${body}commit;`),/adjustment requires financial review/);
 assert.throws(()=>sql(`begin;set local role authenticated;${body}commit;`),/Privileged deployment connection required/);
 assert.equal(snapshot(),before);
 // The Goodies fixture predates the named currency constraint needed by the FX upgrade.
 sql("alter table public.exchange_rates add constraint exchange_rates_to_currency_check check (to_currency in ('USD','HTG','DOP'))");
 // Upgrade only the FX fixture here. Earlier races retain their recorded quote basis.
 for(const migration of ['20261216082649_standardize_wantiss_exchange_margin.sql','20261216083120_allow_php_and_cad_exchange_quotes.sql']){
  sql(fs.readFileSync(path.join(root,'supabase/migrations',migration),'utf8'));
 }
 assert.equal(snapshot(),before);
 assert.throws(()=>sql('update private.goodies_fx_refresh_config set wantiss_multiplier=1.010101010101 where singleton'),/goodies_fx_refresh_standard_margin/);
 sql('update private.goodies_fx_refresh_config set enabled=false,wantiss_multiplier=null,multiplier_source_rate_id=null where singleton');
 const basis=sql("insert into public.exchange_rates(from_currency,to_currency,market_rate,wantiss_rate,is_active,expires_at) values('USD','HTG',150,151.5151515152,true,now()-interval '2 months') returning id");
 // The legacy input is intentional. The database must normalize it to the approved margin.
 const storedBasis=JSON.parse(sql(`select to_jsonb(r) from public.exchange_rates r where id='${basis}'`));
 assert.equal(Number(storedBasis.market_rate),150);
 assert.equal(Number(storedBasis.wantiss_rate).toFixed(10),(150*approvedMultiplier).toFixed(10));
 sql(operation);
 const cfg=JSON.parse(sql('select to_jsonb(c) from private.goodies_fx_refresh_config c where singleton'));
 assert.equal(cfg.enabled,true);assert.equal(cfg.multiplier_source_rate_id,basis);
 assert.equal(Number(cfg.wantiss_multiplier).toFixed(12),approvedMultiplier.toFixed(12));
 sql(operation);assert.equal(sql("select count(*) from public.wantiss_admin_audit_log where action='goodies_exchange_rate_refresh_enabled'"),'1');
 console.log('PASS: FX activation uses the approved 0.77% Wantiss margin, requires an approved basis and replays without duplicate audit.');
 const published="select public.goodies_publish_usd_htg_quote((now() at time zone 'UTC')::date,131.29)";
 for(const role of ['anon','authenticated'])for(const call of [published,"select public.goodies_fx_refresh_status()","select public.goodies_record_fx_refresh_failure('provider_unavailable')"])
  assert.throws(()=>sql(`begin;set local role ${role};${call};rollback;`));
 assert.equal(sql("select has_table_privilege('authenticated','private.goodies_fx_refresh_config','select')::int"),'0');
 assert.equal(sql("select has_table_privilege('service_role','private.goodies_fx_refresh_config','update')::int"),'0');
 console.log('PASS: ordinary/anonymous clients cannot inspect or publish FX configuration, and server access uses scoped RPC grants.');
 const viewer=sql("insert into auth.users(id,email_confirmed_at) values(gen_random_uuid(),now()) returning id");
 const readStatus=()=>sql(`begin;set local role authenticated;set local "request.jwt.claim.sub"='${viewer}';select public.goodies_admin_fx_refresh_status();rollback;`);
 assert.throws(readStatus,/Not authorized/);
 sql(`insert into public.wantiss_admin_staff(user_id,display_name,role,status) values('${viewer}','Synthetic FX reviewer','staff','active')`);
 assert.throws(readStatus,/Not authorized/);
 const grant=sql(`insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason) values('${viewer}','finance.view','view','${viewer}','Synthetic scoped financial visibility check') returning id`);
 assert.equal(JSON.parse(readStatus()).enabled,true);
 sql(`update public.wantiss_admin_permission_grants set revoked_at=now() where id='${grant}'`);assert.throws(readStatus,/Not authorized/);
 sql(`update public.wantiss_admin_permission_grants set revoked_at=null where id='${grant}';update public.wantiss_admin_staff set status='inactive' where user_id='${viewer}'`);assert.throws(readStatus,/Not authorized/);
 assert.equal(snapshot(),before);
 console.log('PASS: FX status requires active finance.view permission; ordinary accounts, restricted, revoked and inactive staff are denied.');
 const count=Number(sql('select count(*) from public.exchange_rates'));
 const actor={role:'service_role',user:''};const results=await race(published,published,'fx_refresh',[actor,actor]);
 assert.equal(results.filter(result=>result.code===0).length,2,JSON.stringify(results));
 assert.equal(Number(sql('select count(*) from public.exchange_rates')),count+1);
 const rate=JSON.parse(sql('select to_jsonb(r) from public.exchange_rates r join private.goodies_fx_refresh_config c on c.last_rate_id=r.id'));
 assert.equal(Number(rate.market_rate),131.29);assert.equal(Number(rate.wantiss_rate).toFixed(10),(131.29*approvedMultiplier).toFixed(10));
 assert.equal(sql("select count(*) from public.wantiss_admin_audit_log where action='goodies_exchange_rate_refreshed'"),'1');
 assert.equal(snapshot(),before);
 console.log('PASS: simultaneous FX refreshes publish one reference quote, preserve the adjustment and never revalue existing cash reservations or change money/stock.');
 const quoteSnapshot=()=>sql('select to_jsonb(r) from public.exchange_rates r join private.goodies_fx_refresh_config c on c.last_rate_id=r.id');
 const quoteBefore=quoteSnapshot();
 for(const args of ["(now() at time zone 'UTC')::date,0","(now() at time zone 'UTC')::date,-1","(now() at time zone 'UTC')::date,'NaN'::numeric","(now() at time zone 'UTC')::date,'Infinity'::numeric","(now() at time zone 'UTC')::date,1000000001","(now() at time zone 'UTC')::date-5,131.29","(now() at time zone 'UTC')::date+1,131.29","(now() at time zone 'UTC')::date-1,131.29","(now() at time zone 'UTC')::date,1"])
  assert.throws(()=>sql(`begin;set local role service_role;select public.goodies_publish_usd_htg_quote(${args});rollback;`));
 assert.equal(quoteSnapshot(),quoteBefore);
 console.log('PASS: SQL independently rejects stale/future/backdated, non-finite, invalid and outlier quotes without modifying the cached quote.');
 sql("begin;set local role service_role;select public.goodies_record_fx_refresh_failure('provider_unavailable');select public.goodies_record_fx_refresh_failure('provider_unavailable');commit;");
 assert.equal(quoteSnapshot(),quoteBefore);
 assert.equal(sql("select count(*) from public.wantiss_admin_audit_log where action='goodies_exchange_rate_refresh_failed'"),'1');
 sql(`begin;set local role service_role;${published};commit;`);
 assert.equal(Number(sql('select count(*) from public.exchange_rates')),count+1);
 assert.equal(sql('select consecutive_failures from private.goodies_fx_refresh_config where singleton'),'0');
 assert.equal(quoteSnapshot(),quoteBefore);
 console.log('PASS: provider outages and lost-response retries preserve the original expiry and quote; recovery clears the incident without another quote.');
 sql('update private.goodies_fx_refresh_config set enabled=false where singleton');
 assert.throws(()=>sql(`begin;set local role service_role;${published};rollback;`));
 assert.equal(quoteSnapshot(),quoteBefore);sql(operation);
 assert.equal(snapshot(),before);
 console.log('PASS: pausing FX publication preserves all existing quotes, orders, settlement snapshots, balances and inventory.');
 for(const [currency,market,expected] of [['CAD',1.42,'1.4309340000'],['DOP',60,'60.4620000000'],['PHP',58,'58.4466000000']]){
  const publish=`select public.wantiss_publish_wallet_reference_quote('${currency}',(now() at time zone 'UTC')::date,${market})`;
  assert.throws(()=>sql(`begin;set local role authenticated;${publish};rollback;`),/permission denied/);
  assert.equal(sql(`begin;set local role service_role;${publish};commit;`),'updated');
  assert.equal(sql(`begin;set local role service_role;${publish};commit;`),'unchanged');
  const quote=JSON.parse(sql(`select to_jsonb(r) from public.exchange_rates r where from_currency='USD' and to_currency='${currency}' and is_active`));
  assert.equal(Number(quote.market_rate),market);
  assert.equal(Number(quote.wantiss_rate).toFixed(10),expected);
 }
 assert.equal(snapshot(),before);
 console.log('PASS: CAD, DOP and PHP reference quotes apply the approved margin once and preserve financial state.');
 const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261122070253_goodies_usd_htg_rate_refresh.sql'),'utf8');
 const structure=()=>sql("select jsonb_build_object('config',(select to_jsonb(c) from private.goodies_fx_refresh_config c),'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'definition',md5(pg_get_functiondef(p.oid)),'acl',p.proacl) order by p.proname) from pg_proc p where p.proname in ('goodies_publish_usd_htg_quote','goodies_record_fx_refresh_failure','goodies_fx_refresh_status','goodies_admin_fx_refresh_status')))");
 const same=structure();sql(migration);assert.equal(structure(),same);
 assert.throws(()=>sql(migration.replace("select cron.schedule('goodies-usd-htg-refresh'","select cron.synthetic_missing_schedule('goodies-usd-htg-refresh'")));
 assert.equal(structure(),same);assert.equal(quoteSnapshot(),quoteBefore);
 console.log('PASS: FX migration replay and an injected scheduled-job failure preserve exact grants/configuration and roll back atomically.');
};
