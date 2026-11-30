\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean, message text) returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlerrm like expected then return; end if; raise exception 'Unexpected failure: %',sqlerrm; end; raise exception 'Incorrectly accepted: %',statement; end $$;
create function pg_temp.book(p_listing uuid,p_date date,p_nights integer) returns uuid language plpgsql as $$
declare q jsonb; result jsonb;
begin
 q:=public.stayz_prepare_quote(p_listing,'overnight',(p_date::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((p_date+p_nights)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false);
 result:=public.stayz_book_quote((q->>'id')::uuid,'');if not(result->>'ok')::boolean then raise exception 'Test booking failed: %',result;end if;return(result#>>'{booking,id}')::uuid;
end $$;
select id as property_id from public.stayz_listings where name='Real test property' \gset
update public.stayz_listings set details=details||'{"nightExtensionPrice":20,"hourlyExtensionPrice":10}',updated_at=now() where id=:'property_id';
select balance as baseline from public.wallets where user_id='00000000-0000-0000-0000-000000000001' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.book(:'property_id',current_date+70,1) as positive_booking \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action(:'positive_booking','accept');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_change(:'positive_booking',((current_date+70)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+72)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince') as positive_quote \gset
select (:'positive_quote'::jsonb->>'id') as positive_quote_id \gset
select public.stayz_book_quote(:'positive_quote_id','') as wrong_kind \gset
select pg_temp.assert_true((:'wrong_kind'::jsonb->>'reason'='unavailable'),'change_quote_cannot_create_booking');
select public.stayz_request_change(:'positive_booking',:'positive_quote_id');
select public.stayz_request_change(:'positive_booking',:'positive_quote_id');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment(:'positive_booking','change',true);
select public.stayz_decide_adjustment(:'positive_booking','change',true);
reset role;
select pg_temp.assert_true(((select total from public.stayz_reservations where id=:'positive_booking')=225.50 and (select count(*)from public.wallet_transactions where reference_id=:'positive_booking' and activity_type='stayz_change')=1),'positive_change_charged_once');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_cancel_booking(:'positive_booking');
reset role;
select pg_temp.assert_true(((select balance from public.wallets where user_id='00000000-0000-0000-0000-000000000001')=:'baseline'::numeric),'amended_booking_refunded_correctly');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.book(:'property_id',current_date+80,2) as negative_booking \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action(:'negative_booking','accept');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_change(:'negative_booking',((current_date+80)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+81)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince') as negative_quote \gset
select public.stayz_request_change(:'negative_booking',(:'negative_quote'::jsonb->>'id')::uuid);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment(:'negative_booking','change',true);
select public.stayz_decide_adjustment(:'negative_booking','change',true);
reset role;
select pg_temp.assert_true(((select total from public.stayz_reservations where id=:'negative_booking')=115.50 and (select count(*)from public.wallet_transactions where reference_id=:'negative_booking' and activity_type='stayz_change' and direction='credit')=1),'negative_change_refunded_once');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_cancel_booking(:'negative_booking');
reset role;
select pg_temp.assert_true(((select balance from public.wallets where user_id='00000000-0000-0000-0000-000000000001')=:'baseline'::numeric),'partial_plus_final_refunds_conserve_funds');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.book(:'property_id',current_date+90,1) as extension_booking \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action(:'extension_booking','accept');
reset role;
-- Time-travel only this isolated fixture to a currently occupied stay.
update public.stayz_reservations set start_at=now()-interval '1 hour',end_at=now()+interval '1 hour',metadata=metadata||jsonb_build_object('checkedInAt',now()) where id=:'extension_booking';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_extension(:'extension_booking',1) as extension_quote \gset
select public.stayz_request_extension(:'extension_booking',(:'extension_quote'::jsonb->>'id')::uuid);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment(:'extension_booking','extension',true);
select public.stayz_decide_adjustment(:'extension_booking','extension',true);
reset role;
select pg_temp.assert_true(((select total from public.stayz_reservations where id=:'extension_booking')=137.50 and(select count(*)from public.wallet_transactions where reference_id=:'extension_booking' and activity_type='stayz_extension')=1),'extension_charged_once');
select balance as funded_balance from public.wallets where user_id='00000000-0000-0000-0000-000000000001' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_extension(:'extension_booking',1) as second_extension \gset
select public.stayz_request_extension(:'extension_booking',(:'second_extension'::jsonb->>'id')::uuid);
reset role;
update public.wallets set balance=0 where user_id='00000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment(:'extension_booking','extension',true) as unfunded \gset
select public.stayz_decide_adjustment(:'extension_booking','extension',true);
reset role;
select pg_temp.assert_true((:'unfunded'::jsonb->>'reason'='insufficient_balance' and(select total from public.stayz_reservations where id=:'extension_booking')=137.50),'unfunded_extension_does_not_change_booking');
select pg_temp.assert_true(((select count(*)from public.stayz_notices where booking_id=:'extension_booking' and title='Wallet top-up needed')=1),'funding_notice_not_duplicated');
update public.wallets set balance=:'funded_balance'::numeric where user_id='00000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment(:'extension_booking','extension',true);
reset role;
select pg_temp.assert_true(((select total from public.stayz_reservations where id=:'extension_booking')=159.50),'approval_after_funding');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error('select metadata from public.stayz_reservations limit 1','permission denied%');
reset role;
select 'Quoted changes/extensions, retry safety, refunds after amendments, insufficient funds and raw-metadata denial checks passed' as result;
update public.stayz_reservations set start_at=now()+interval '3 hours',end_at=now()+interval '1 day',metadata=(metadata-'checkedInAt')||'{"doorCode":"fixture-access"}' where id=:'extension_booking';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_booking(:'extension_booking') as hidden_code \gset
select pg_temp.assert_true((:'hidden_code'::jsonb->>'doorCode' is null and (:'hidden_code'::jsonb->>'doorCodeConfigured')::boolean),'code_hidden_before_release');
reset role;
update public.stayz_reservations set start_at=now()+interval '1 hour' where id=:'extension_booking';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_booking(:'extension_booking') as released_code \gset
select pg_temp.assert_true((:'released_code'::jsonb->>'doorCode'='fixture-access'),'code_released_to_owner_in_window');
reset role;
select 'Timed access-code release is enforced in the server response; raw metadata remains denied' as result;
select balance as before_pending_cancel from public.wallets where user_id='00000000-0000-0000-0000-000000000001' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.book(:'property_id',current_date+260,1) as pending_cancellation \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action(:'pending_cancellation','accept');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_extension(:'pending_cancellation',1) as pending_cancel_quote \gset
select public.stayz_request_extension(:'pending_cancellation',(:'pending_cancel_quote'::jsonb->>'id')::uuid);
select public.stayz_cancel_booking(:'pending_cancellation') as cancelled_request \gset
select pg_temp.assert_true(:'cancelled_request'::jsonb->>'status'='Cancelled' and :'cancelled_request'::jsonb#>>'{extension,status}'='cancelled','cancellation closes uncharged pending extension');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error(format('select public.stayz_decide_adjustment(%L::uuid,''extension'',true)',:'pending_cancellation'),'Request unavailable');
reset role;
select pg_temp.assert_true((select balance=:'before_pending_cancel'::numeric from public.wallets where user_id='00000000-0000-0000-0000-000000000001'),'pending extension cancellation conserves wallet');
