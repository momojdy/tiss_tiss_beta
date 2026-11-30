\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create or replace function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
select id as pid from public.stayz_listings where name='Real test property'\gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error(format('select public.stayz_save_room_type(%L,''{"name":"bad"}''::jsonb)',:'pid'),'Not authorized');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_save_room_type(:'pid','{"name":"Double","qty":2,"sleeps":2,"price":80,"hourlyPrice":10,"dayPrice":40,"extendedPrice":400,"active":true}')as rooms\gset
select :'rooms'::jsonb#>>'{0,id}' as room_id\gset
select pg_temp.expect_error(format('select public.stayz_save_room_type(%L,''{"name":"bad","price":3,"active":true}''::jsonb)',:'pid'),'Invalid room');
reset role;
update public.stayz_listings set published=true,moderation_status='published',type='Hotel room'where id=:'pid';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_room_quote(:'pid','overnight',((current_date+320)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+321)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,:'room_id',1,null)as q1\gset
select public.stayz_prepare_room_quote(:'pid','overnight',((current_date+320)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+321)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,:'room_id',1,null)as q2\gset
select public.stayz_prepare_room_quote(:'pid','overnight',((current_date+320)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+321)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,:'room_id',1,null)as q3\gset
select public.stayz_prepare_room_quote(:'pid','overnight',((current_date+325)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+326)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',4,:'room_id',2,null)as group_quote\gset
select pg_temp.assert_true((:'group_quote'::jsonb->>'total')::numeric=181.50,'two rooms use server room rates and one disclosed cleaning fee');
select public.stayz_book_quote((:'q1'::jsonb->>'id')::uuid,'quiet room')as b1\gset
select public.stayz_book_quote((:'q2'::jsonb->>'id')::uuid,'')as b2\gset
select public.stayz_book_quote((:'q3'::jsonb->>'id')::uuid,'')as b3\gset
select pg_temp.assert_true((:'b1'::jsonb->>'ok')::boolean and(:'b2'::jsonb->>'ok')::boolean and :'b3'::jsonb->>'reason'='unavailable','two rooms book; third cannot charge');
select pg_temp.assert_true(public.stayz_booking((:'b1'::jsonb#>>'{booking,id}')::uuid)->>'roomName'='Double','room snapshot reaches customer');
select pg_temp.expect_error(format('select public.stayz_prepare_room_quote(%L,''overnight'',%L::timestamptz,%L::timestamptz,5,%L,2,null)',:'pid',((current_date+322)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+323)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',:'room_id'),'Invalid stay');
select public.stayz_cancel_booking((:'b1'::jsonb#>>'{booking,id}')::uuid);
select public.stayz_book_quote((:'q3'::jsonb->>'id')::uuid,'')as retry\gset
select pg_temp.assert_true((:'retry'::jsonb->>'ok')::boolean,'cancellation releases one room');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error(format('select public.stayz_save_room_type(%L,%L::jsonb)',:'pid',jsonb_build_object('id',:'room_id','name','Double','qty',1,'sleeps',2,'price',80,'active',true)::text),'Quantity conflicts%');
select pg_temp.assert_true(public.stayz_merchant_booking('00000000-0000-0000-0000-000000000020',(:'b2'::jsonb#>>'{booking,id}')::uuid)->>'roomName'='Double','merchant sees room snapshot');
select public.stayz_merchant_action((:'b2'::jsonb#>>'{booking,id}')::uuid,'accept');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_change((:'b2'::jsonb#>>'{booking,id}')::uuid,((current_date+322)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+323)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince')as change_quote\gset
select public.stayz_request_change((:'b2'::jsonb#>>'{booking,id}')::uuid,(:'change_quote'::jsonb->>'id')::uuid);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_decide_adjustment((:'b2'::jsonb#>>'{booking,id}')::uuid,'change',true);
select pg_temp.assert_true(public.stayz_merchant_booking('00000000-0000-0000-0000-000000000020',(:'b2'::jsonb#>>'{booking,id}')::uuid)->>'roomName'='Double','date amendment retains room identity');
reset role;
select pg_temp.assert_true(not has_function_privilege('anon','public.stayz_save_room_type(uuid,jsonb)','execute'),'anonymous room mutation denied');
rollback;
select 'Room stock, capacity mutation, cancellation release and role isolation passed'as result;
