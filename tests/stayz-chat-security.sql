\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean, message text) returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlerrm like expected then return; end if; raise exception 'Unexpected failure: %',sqlerrm; end; raise exception 'Incorrectly accepted: %',statement; end $$;
select id as property_id from public.stayz_listings where name='Real test property' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_start_thread(:'property_id','Ignore forged title') as thread_id \gset
select public.stayz_send_message(:'thread_id','Can I arrive late?','customer-message-key-001') as first_message \gset
select public.stayz_send_message(:'thread_id','Can I arrive late?','customer-message-key-001') as repeated_message \gset
select pg_temp.assert_true((:'first_message'::jsonb=:'repeated_message'::jsonb),'message_retry_idempotent');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.expect_error(format('select public.stayz_messages(%L::uuid)',:'thread_id'),'Not authorized');
select pg_temp.expect_error(format('select public.stayz_send_message(%L::uuid,%L,%L)',:'thread_id','intrusion','attacker-message-key-001'),'Not authorized');
select pg_temp.assert_true((select count(*)=0 from public.stayz_thread_messages),'other_customer_cannot_read');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_messages(:'thread_id') as merchant_history \gset
select public.stayz_send_message(:'thread_id','Yes, please let us know the time.','merchant-message-key-001');
select public.stayz_merchant_threads('00000000-0000-0000-0000-000000000020');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_messages(:'thread_id') as customer_history \gset
reset role;
select pg_temp.assert_true((jsonb_array_length(:'merchant_history'::jsonb)=1 and jsonb_array_length(:'customer_history'::jsonb)=2),'both_roles_share_thread');
do $$begin
 if(select count(*)from public.stayz_thread_messages)<>2 then raise exception 'Duplicate message inserted';end if;
 if(select count(*)from public.stayz_notices where thread_id is not null and business_id is not null)<>1 then raise exception 'Merchant notification duplicated or missing';end if;
 if(select count(*)from public.stayz_notices where thread_id is not null and business_id is null)<>1 then raise exception 'Customer notification missing';end if;
end $$;
delete from public.business_members where user_id='00000000-0000-0000-0000-000000000003';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error(format('select public.stayz_messages(%L::uuid)',:'thread_id'),'Not authorized');
select pg_temp.assert_true((select count(*)=0 from public.stayz_thread_messages),'former_member_cannot_read');
reset role;
select 'Shared customer/merchant chat, exactly-once retry, notifications and removed-member denial checks passed' as result;
insert into public.business_members(business_id,user_id)values('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000003');
