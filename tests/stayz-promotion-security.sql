\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
select id as property_id from public.stayz_listings where name='Real test property' \gset
select ((current_date+220)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince' as first_start,((current_date+221)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince' as first_end,((current_date+222)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince' as second_start,((current_date+223)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince' as second_end \gset
update public.wallets set balance=10000;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_admin_save_promotion(null,'STAY10',:'property_id',10,now()-interval '1 hour',now()+interval '1 day',1,true) as promo_id \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error('select public.stayz_admin_promotions()','Not authorized');
select public.stayz_prepare_quote(:'property_id','overnight',:'first_start',:'first_end',2,null,false,'STAY10') as first_quote \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_prepare_quote(:'property_id','overnight',:'second_start',:'second_end',2,null,false,'STAY10') as second_quote \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.assert_true((:'first_quote'::jsonb->>'total')::numeric=124.30,'discount and tax computed by server');
select public.stayz_book_quote((:'first_quote'::jsonb->>'id')::uuid,'') as first_booking \gset
select public.stayz_book_quote((:'first_quote'::jsonb->>'id')::uuid,'') as retry_booking \gset
select pg_temp.assert_true(:'first_booking'::jsonb#>>'{booking,id}'=:'retry_booking'::jsonb#>>'{booking,id}','redemption retry booking unchanged');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.expect_error(format('select public.stayz_book_quote(%L::uuid,'''')',:'second_quote'::jsonb->>'id'),'Promotion unavailable');
reset role;
select pg_temp.assert_true((select (metadata->>'hostFeePercent')::numeric=9 from public.stayz_reservations where id=(:'first_booking'::jsonb#>>'{booking,id}')::uuid),'platform fee snapshot is 9 percent');
select pg_temp.assert_true((select count(*)=1 from public.stayz_promo_redemptions),'maximum usage atomic');
select pg_temp.assert_true((select balance=10000 from public.wallets where user_id='00000000-0000-0000-0000-000000000002'),'exhausted promo no debit');
select pg_temp.assert_true((select balance=9875.70 from public.wallets where user_id='00000000-0000-0000-0000-000000000001'),'discount charged once');
select 'Promotion server prices, tax, exhaustion rollback and retry checks passed' as result;
