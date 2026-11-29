\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean, message text) returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$
begin begin execute statement; exception when others then if sqlerrm like expected then return; end if; raise exception 'Unexpected failure: %',sqlerrm; end; raise exception 'Incorrectly accepted: %',statement; end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','overnight',now()+interval '3 days',now()+interval '4 days',2,null,false) as quote \gset
select (:'quote'::jsonb->>'id') as quote_id \gset
select public.stayz_book_quote(:'quote_id'::uuid,'Quiet room') as result \gset
select (:'result'::jsonb#>>'{booking,id}') as booking_id \gset
select public.stayz_book_quote(:'quote_id'::uuid,'Quiet room') as retry \gset
select pg_temp.assert_true((:'result'::jsonb=:'retry'::jsonb),'idempotent');
select public.stayz_booking(:'booking_id'::uuid) as dto \gset
select pg_temp.expect_error($q$select public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','bad',now()+interval '3 days',now()+interval '4 days',2,null,false)$q$,'Invalid stay');
select pg_temp.expect_error($q$select public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','overnight',now()+interval '3 days',now()+interval '4 days',50,null,false)$q$,'Invalid stay');
select pg_temp.expect_error($q$select public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','overnight',now()+interval '3 days',now()+interval '4 days',2,'invented-room',false)$q$,'Unsupported stay option');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.expect_error(format('select public.stayz_booking(%L::uuid)',:'booking_id'),'Booking unavailable');
select pg_temp.expect_error(format('select public.stayz_merchant_action(%L::uuid,%L)',:'booking_id','accept'),'Not authorized');
select public.stayz_book_quote(:'quote_id'::uuid,'') as foreign_result \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action(:'booking_id'::uuid,'request_unavailable');
select public.stayz_merchant_action(:'booking_id'::uuid,'accept');
select public.stayz_merchant_bookings('00000000-0000-0000-0000-000000000020') as merchant;
select public.stayz_merchant_notices('00000000-0000-0000-0000-000000000020') as merchant_notices;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_cancel_booking(:'booking_id'::uuid);
select public.stayz_cancel_booking(:'booking_id'::uuid);
reset role;
do $$begin
 if (select balance from public.wallets where user_id='00000000-0000-0000-0000-000000000001')<>1000 then raise exception 'Incorrect refund balance'; end if;
 if (select count(*) from public.wallet_transactions where direction='debit')<>1 then raise exception 'Duplicate debit'; end if;
 if (select count(*) from public.wallet_transactions where direction='credit')<>1 then raise exception 'Duplicate refund'; end if;
 if (select amount from public.wallet_transactions where direction='debit')<>112.20 then raise exception 'Incorrect quote charge'; end if;
 if not exists(select 1 from public.stayz_notices where business_id is not null and body like '%Quiet room%Subject to availability%') then raise exception 'Missing merchant special-request notice'; end if;
end $$;
select 'Atomic payment, repeat recovery, access control, request visibility and single-refund checks passed' as result;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error($q$select public.stayz_admin_dashboard(null)$q$,'Not authorized');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_admin_dashboard(null) as admin_records;
reset role;
insert into public.stayz_reservations(id,listing_id,user_id,status,start_at,end_at,total,metadata)
values('00000000-0000-0000-0000-000000000050','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001','pending',now()+interval '30 days',now()+interval '31 days',999,'{}');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error($q$select public.stayz_cancel_booking('00000000-0000-0000-0000-000000000050')$q$,'Verified payment required');
reset role;
update public.wallets set balance=0 where user_id='00000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select (public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','overnight',now()+interval '6 days',now()+interval '7 days',2,null,false)->>'id') as insufficient_quote \gset
select public.stayz_book_quote(:'insufficient_quote'::uuid,'') as insufficient \gset
reset role;
select pg_temp.assert_true((:'insufficient'::jsonb->>'reason'='insufficient_balance' and (:'insufficient'::jsonb->>'needed')::numeric=112.20),'insufficient_not_charged');
update public.wallets set balance=1000 where user_id='00000000-0000-0000-0000-000000000002';
update public.stayz_checkout_quotes set expires_at=now()-interval '1 minute' where id=:'insufficient_quote'::uuid;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_book_quote(:'insufficient_quote'::uuid,'') as expired \gset
reset role;
select pg_temp.assert_true((:'expired'::jsonb->>'reason'='unavailable'),'expired_not_charged');
