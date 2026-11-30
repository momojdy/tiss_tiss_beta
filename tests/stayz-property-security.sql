\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean, message text) returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
select (current_date+120)::text as quote_date,(current_date+121)::text as quote_end,(current_date+130)::text as arrival,(current_date+131)::text as departure,(current_date+132)::text as turnover_end \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_save_property(null,'00000000-0000-0000-0000-000000000020','{"title":"Real test property","desc":"A real property description with enough detail for guests to review.","ptype":"Villa","price":100,"taxPercent":10,"cleaning":5,"guests":4,"address":"12 Test Street","city":"Port-au-Prince","country":"Haiti","lat":18.59,"lng":-72.30,"photos":[],"timezone":"America/Port-au-Prince","checkin":"15:00","checkout":"11:00"}',false) as property_id \gset
reset role;
insert into storage.objects(bucket_id,name) select 'listing-photos','00000000-0000-0000-0000-000000000020/'||:'property_id'||'/photos/'||i||'.jpg' from generate_series(1,5)i;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_property(:'property_id') as draft \gset
select (:'draft'::jsonb->'fields')||jsonb_build_object('photos',(select jsonb_agg('00000000-0000-0000-0000-000000000020/'||:'property_id'||'/photos/'||i||'.jpg')from generate_series(1,5)i)) as fields \gset
select public.stayz_save_property(:'property_id','00000000-0000-0000-0000-000000000020',:'fields'::jsonb,true);
select public.stayz_admin_property_decision(:'property_id',true);
reset role;
do $$begin
 if exists(select 1 from public.stayz_listings_view where title='Test property' and attributes->>'lat' is not null) then raise exception 'Guessed coordinates remain'; end if;
 if not exists(select 1 from public.stayz_listings_view where title='Real test property' and (attributes->>'lat')::numeric=18.59 and (attributes->>'guests')::integer=4) then raise exception 'Property metadata disconnected'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_prepare_quote(:'property_id','overnight',(:'quote_date'||' 15:00')::timestamp at time zone 'America/Port-au-Prince',(:'quote_end'||' 11:00')::timestamp at time zone 'America/Port-au-Prince',4,null,false) as canonical_quote \gset
reset role;
select pg_temp.assert_true(((:'canonical_quote'::jsonb->>'total')::numeric=115.50),'canonical_price');
select 'Canonical property draft, owned-photo validation, admin approval, real location and guest/price checks passed' as result;
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlerrm like expected then return; end if; raise exception 'Unexpected failure: %',sqlerrm; end; raise exception 'Incorrectly accepted: %',statement; end $$;
insert into public.stayz_reservations(listing_id,user_id,status,mode,start_at,end_at,guests,total)
values(:'property_id','00000000-0000-0000-0000-000000000001','confirmed','overnight',(:'arrival'||' 15:00')::timestamp at time zone 'America/Port-au-Prince',(:'departure'||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,100);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_unavailable_dates(:'property_id','overnight') as blocked_dates \gset
select public.stayz_busy_hours(:'property_id',:'departure') as busy_hours \gset
select public.stayz_unavailable_listings('overnight',:'departure',:'turnover_end') as turnover \gset
select public.stayz_unavailable_listings('dayuse',:'departure',:'turnover_end') as day_use \gset
select pg_temp.expect_error(format('select public.stayz_save_property(%L::uuid,%L::uuid,%L::jsonb,false)',:'property_id','00000000-0000-0000-0000-000000000020',:'fields'),'Not authorized');
select pg_temp.expect_error(format('select public.stayz_admin_property_decision(%L::uuid,true)',:'property_id'),'Not authorized');
reset role;
do $$begin if has_function_privilege('anon','public.stayz_busy_hours(uuid,date)','EXECUTE') then raise exception 'Anonymous privileged API allowed'; end if; end $$;
select pg_temp.assert_true((:'arrival'=any(:'blocked_dates'::text[]) and not(:'departure'=any(:'blocked_dates'::text[]))),'same_day_turnover_dates');
select pg_temp.assert_true(('08:00'=any(:'busy_hours'::text[]) and not('15:00'=any(:'busy_hours'::text[]))),'overnight_hours');
select pg_temp.assert_true((not(:'property_id'::uuid=any(:'turnover'::uuid[])) and :'property_id'::uuid=any(:'day_use'::uuid[])),'cross_mode_search');
select 'Same-day turnover, cross-midnight hours, cross-mode search and authorization checks passed' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error(format('select public.stayz_save_property(%L::uuid,%L::uuid,%L::jsonb,false)',:'property_id','00000000-0000-0000-0000-000000000020',(:'fields'::jsonb||'{"price":"NaN"}'::jsonb)::text),'Invalid finite price');
select pg_temp.expect_error(format('select public.stayz_save_property(%L::uuid,%L::uuid,%L::jsonb,false)',:'property_id','00000000-0000-0000-0000-000000000020',(:'fields'::jsonb||'{"cleaning":"Infinity"}'::jsonb)::text),'Invalid finite price');
select pg_temp.expect_error(format('select public.stayz_save_property(%L::uuid,%L::uuid,%L::jsonb,false)',:'property_id','00000000-0000-0000-0000-000000000020',(:'fields'::jsonb||'{"hourlyExtensionPrice":-1}'::jsonb)::text),'Invalid property settings');
reset role;
select 'Non-finite pricing and negative extension rates rejected' as result;
