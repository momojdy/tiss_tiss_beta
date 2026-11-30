\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
insert into storage.objects(bucket_id,name,created_at)values('stayz-review-photos','00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/abandoned.jpg',now()-interval '8 days'),('stayz-review-photos','00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/attached.jpg',now());
set role service_role;
select public.stayz_claim_abandoned_photos() as claimed \gset
reset role;
select pg_temp.assert_true(cardinality(:'claimed'::text[])=1,'only old abandoned photo claimed');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error('select public.stayz_claim_abandoned_photos()','permission denied%');
select pg_temp.expect_error('select public.stayz_submit_review(''00000000-0000-0000-0000-000000000002'',5,''Too old'',array[''00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/abandoned.jpg''])','Invalid review photo');
select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'Kept photo',array['00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/attached.jpg']);
reset role;
update storage.objects set created_at=now()-interval '10 days' where name like '%attached.jpg';
set role service_role;
select pg_temp.assert_true(cardinality(public.stayz_claim_abandoned_photos())=1,'attached photos never claimed');
select public.stayz_finish_photo_cleanup(:'claimed'::text[]);
reset role;
select pg_temp.assert_true((select count(*)=1 from public.stayz_photo_gc),'claim retained until Storage API succeeds');
-- Simulate a successful Storage HTTP delete only in this disposable database fixture.
delete from storage.objects where bucket_id='stayz-review-photos' and name=any(:'claimed'::text[]);
set role service_role;
select public.stayz_finish_photo_cleanup(:'claimed'::text[]);
reset role;
select pg_temp.assert_true((select count(*)=0 from public.stayz_photo_gc),'finished claim removed');
select 'Photo retention protects attachments, blocks late submissions and safely retries Storage cleanup' as result;
do $$declare unsafe text;begin
 select string_agg(p.proname,', ')into unsafe from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'stayz_%' and p.prosecdef and p.oid<>'public.stayz_listing_is_bookable(uuid)'::regprocedure and has_function_privilege('anon',p.oid,'EXECUTE');
 if unsafe is not null then raise exception 'Anonymous privileged Stayz functions: %',unsafe;end if;
 if has_schema_privilege('authenticated','stayz_private','USAGE')then raise exception 'Private helper schema exposed';end if;
end $$;
select id as expiry_property from public.stayz_listings where name='Real test property' \gset
select balance as before_expiry from public.wallets where user_id='00000000-0000-0000-0000-000000000001' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_quote(:'expiry_property','overnight',((current_date+280)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+281)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false) as expiry_quote \gset
select public.stayz_book_quote((:'expiry_quote'::jsonb->>'id')::uuid,'') as expiry_booking \gset
reset role;
update public.stayz_reservations set start_at=now()-interval '1 hour'where id=(:'expiry_booking'::jsonb#>>'{booking,id}')::uuid;
set role service_role;
select public.stayz_maintenance_refresh();
select public.stayz_maintenance_refresh();
reset role;
select pg_temp.assert_true((select status='cancelled'from public.stayz_reservations where id=(:'expiry_booking'::jsonb#>>'{booking,id}')::uuid),'unaccepted expired request cancelled');
select pg_temp.assert_true((select balance=:'before_expiry'::numeric from public.wallets where user_id='00000000-0000-0000-0000-000000000001'),'expired request refund exactly once');
select 'Expired unaccepted requests refund safely and are retry-safe' as result;
