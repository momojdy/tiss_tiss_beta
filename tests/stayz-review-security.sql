\set ON_ERROR_STOP on
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then
   if sqlerrm like expected then return; end if;
   raise exception 'Unexpected failure: % (wanted %)',sqlerrm,expected;
 end;
 raise exception 'Statement incorrectly succeeded: %',statement;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error($q$insert into public.stayz_reservations(id) values(gen_random_uuid())$q$,'permission denied%');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',0,'','{}')$q$,'Invalid rating');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'',array['1','2','3','4','5','6'])$q$,'Invalid review');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000003',5,'','{}')$q$,'Only completed stays can be reviewed');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000004',5,'','{}')$q$,'Only completed stays can be reviewed');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'',array['other/booking/photo.jpg'])$q$,'Invalid review photo');
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'',array['x','x'])$q$,'Duplicate photos');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values('stayz-review-photos','other/booking/photo.jpg')$q$,'new row violates row-level security%');
insert into storage.objects(bucket_id,name)
select 'stayz-review-photos','00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/'||i||'.jpg' from generate_series(1,6) i;
select pg_temp.expect_error($q$insert into public.stayz_reviews(reservation_id,listing_id,user_id,rating) values('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001',5)$q$,'new row violates row-level security%');
select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'Five photos',array(select '00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/'||i||'.jpg' from generate_series(1,5) i));
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'duplicate','{}')$q$,'duplicate key value%');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false);
select pg_temp.expect_error($q$select public.stayz_submit_review('00000000-0000-0000-0000-000000000002',5,'foreign','{}')$q$,'Only completed stays can be reviewed');
do $$begin
 if (select count(*) from storage.objects)<>5 then raise exception 'Private draft photo leaked'; end if;
 if (select cardinality(photos) from public.stayz_reviews_view limit 1)<>5 then raise exception 'Five photos not available'; end if;
end $$;
reset role;
set role anon;
do $$begin if (select count(*) from storage.objects)<>5 then raise exception 'Anonymous visibility incorrect'; end if; end $$;
reset role;
select '13 negative-path checks and five-photo submission/read checks passed' as result;
