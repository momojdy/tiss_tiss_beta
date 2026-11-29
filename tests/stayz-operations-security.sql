\set ON_ERROR_STOP on
create function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
select id as property_id,updated_at as property_version from public.stayz_listings where name='Real test property' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error('select public.stayz_admin_operations()','Not authorized');
select public.stayz_support_submit('Please help me check this booking.','test-support-key-0001',null) as ticket_id \gset
select public.stayz_support_submit('Please help me check this booking.','test-support-key-0001',null) as retry_ticket_id \gset
select pg_temp.assert_true(:'ticket_id'=:'retry_ticket_id','support submit retry');
select pg_temp.assert_true(jsonb_array_length(public.stayz_support_list())=1,'customer own ticket');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.assert_true(jsonb_array_length(public.stayz_support_list())=0,'other customer ticket isolation');
select pg_temp.expect_error(format('select public.stayz_admin_support_reply(%L::uuid,''Rejected unauthorized reply'',true)',:'ticket_id'),'Not authorized');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.assert_true(public.stayz_admin_operations()#>>'{settings,currency}'='USD','canonical settlement currency');
select public.stayz_admin_update_property(:'property_id',:'property_version','{"guests":5,"blocked":["2028-01-01"],"price":120}');
select pg_temp.expect_error(format('select public.stayz_admin_update_property(%L::uuid,%L::timestamptz,''{"price":130}''::jsonb)',:'property_id',:'property_version'),'Property changed%');
select public.stayz_admin_support_reply(:'ticket_id','We have checked your reservation.',true);
select pg_temp.assert_true(jsonb_array_length(public.stayz_admin_support())=1,'admin support queue');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.assert_true(public.stayz_support_list()#>>'{0,reply}'='We have checked your reservation.','reply delivered to customer');
reset role;
select pg_temp.assert_true((select count(*)=2 from public.stayz_operations_audit),'privileged operations audited');
select pg_temp.assert_true(not has_function_privilege('anon','public.stayz_admin_operations(integer,text,uuid)','EXECUTE'),'anonymous operations denied');
select 'Admin inventory, policy, audit and customer support isolation/retry/reply checks passed' as result;
