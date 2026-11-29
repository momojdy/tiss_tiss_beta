\set ON_ERROR_STOP on
-- Disposable schema fixture only. All rows inserted here are rolled back.
begin;
create or replace function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create or replace function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
select id as pagination_property from public.stayz_listings where name='Real test property' \gset
insert into public.stayz_reservations(id,listing_id,user_id,status,mode,start_at,end_at,guests,subtotal,tax,cleaning_fee,discount,total,currency,metadata,created_at)
select ('90000000-0000-0000-0000-'||lpad(g::text,12,'0'))::uuid,:'pagination_property','00000000-0000-0000-0000-000000000001','cancelled','overnight',now()+interval '400 days',now()+interval '401 days',2,90,10,0,0,100,'USD',
 '{"special":"Quiet room if available","specialStatus":"unavailable","change":{"status":"cancelled"},"extension":{"status":"cancelled"},"refund":{"amount":100}}'::jsonb,
 '1000-01-01 00:00:00.123456+00'::timestamptz from generate_series(1,101)g;
insert into public.stayz_notices(id,user_id,business_id,booking_id,title,body,created_at)
select ('91000000-0000-0000-0000-'||lpad(g::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000020',('90000000-0000-0000-0000-'||lpad(g::text,12,'0'))::uuid,
 'Booking request','Quiet room if available','1000-01-01 00:00:00.123456+00'::timestamptz from generate_series(1,101)g;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error('select public.stayz_merchant_booking_page(''00000000-0000-0000-0000-000000000020'',null,null)','Not authorized');
select pg_temp.expect_error('select public.stayz_merchant_notice_page(''00000000-0000-0000-0000-000000000020'',null,null)','Not authorized');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error('select public.stayz_merchant_booking_page(''00000000-0000-0000-0000-000000000020'',null,''90000000-0000-0000-0000-000000000001'')','Invalid cursor');
select pg_temp.expect_error('select public.stayz_merchant_notice_page(''00000000-0000-0000-0000-000000000020'',''1000-01-01 00:00:00+00'',null)','Invalid cursor');
do $$
declare kind text;prefix text;boundary timestamptz:='1000-01-01 00:00:00.123456+00';first_page jsonb;second_page jsonb;third_page jsonb;exact_page jsonb;empty_page jsonb;cursor_at timestamptz;cursor_id uuid;actual text[];expected text[];
begin
 foreach kind in array array['booking','notice']loop
  prefix:=case kind when 'booking' then '90000000'else '91000000'end;
  if kind='booking'then first_page:=public.stayz_merchant_booking_page('00000000-0000-0000-0000-000000000020',boundary+interval '1 microsecond','ffffffff-ffff-ffff-ffff-ffffffffffff');
  else first_page:=public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020',boundary+interval '1 microsecond','ffffffff-ffff-ffff-ffff-ffffffffffff');end if;
  perform pg_temp.assert_true(jsonb_array_length(first_page)=51,kind||' first page has one look-ahead row');
  cursor_at:=(first_page#>>'{49,created_at}')::timestamptz;cursor_id:=(first_page#>>'{49,id}')::uuid;
  if kind='booking'then second_page:=public.stayz_merchant_booking_page('00000000-0000-0000-0000-000000000020',cursor_at,cursor_id);
  else second_page:=public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020',cursor_at,cursor_id);end if;
  perform pg_temp.assert_true(jsonb_array_length(second_page)=51,kind||' timestamp tie crosses page boundary');
  cursor_at:=(second_page#>>'{49,created_at}')::timestamptz;cursor_id:=(second_page#>>'{49,id}')::uuid;
  if kind='booking'then third_page:=public.stayz_merchant_booking_page('00000000-0000-0000-0000-000000000020',cursor_at,cursor_id);
  else third_page:=public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020',cursor_at,cursor_id);end if;
  perform pg_temp.assert_true(jsonb_array_length(third_page)=1,kind||' final short page');
  select array_agg(row->>'id'order by row->>'id')into actual from(
   select row from jsonb_array_elements(first_page)with ordinality as f(row,n)where n<=50
   union all select row from jsonb_array_elements(second_page)with ordinality as s(row,n)where n<=50
   union all select row from jsonb_array_elements(third_page)row
  )merged_rows;
  select array_agg(prefix||'-0000-0000-0000-'||lpad(g::text,12,'0')order by g)into expected from generate_series(1,101)g;
  perform pg_temp.assert_true(actual=expected,kind||' all 101 tied rows appear once');
  cursor_id:=(prefix||'-0000-0000-0000-000000000051')::uuid;
  if kind='booking'then exact_page:=public.stayz_merchant_booking_page('00000000-0000-0000-0000-000000000020',boundary,cursor_id);empty_page:=public.stayz_merchant_booking_page('00000000-0000-0000-0000-000000000020',boundary,(prefix||'-0000-0000-0000-000000000001')::uuid);
  else exact_page:=public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020',boundary,cursor_id);empty_page:=public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020',boundary,(prefix||'-0000-0000-0000-000000000001')::uuid);end if;
  perform pg_temp.assert_true(jsonb_array_length(exact_page)=50,kind||' exact 50-row terminal page has no look-ahead');
  perform pg_temp.assert_true(jsonb_array_length(empty_page)=0,kind||' exhausted cursor has no rows');
  if kind='booking'then
   perform pg_temp.assert_true(first_page->0?&array['special','specialStatus','change','extension','refund','created_at','start','end','mode','guests','total','currency'], 'booking detail contract preserved');
   perform pg_temp.assert_true(first_page#>>'{0,special}'='Quiet room if available'and first_page#>>'{0,refund,amount}'='100','special request and refund preserved');
  else perform pg_temp.assert_true(first_page->0?&array['bookingId','body','title','read','created_at'],'notice detail contract preserved');end if;
 end loop;
end $$;
select pg_temp.assert_true(public.stayz_merchant_booking('00000000-0000-0000-0000-000000000020','90000000-0000-0000-0000-000000000001')->>'special'='Quiet room if available','older booking lookup preserves special request');
select pg_temp.expect_error('select public.stayz_merchant_booking(''00000000-0000-0000-0000-000000000021'',''90000000-0000-0000-0000-000000000001'')','Not authorized');
select pg_temp.assert_true(public.stayz_merchant_unread_count('00000000-0000-0000-0000-000000000020')>=101,'unread count covers all pages');
reset role;
insert into public.business_members(business_id,user_id)values('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.assert_true(jsonb_array_length(public.stayz_merchant_notice_page('00000000-0000-0000-0000-000000000020','1000-01-01 00:00:00.123457+00','ffffffff-ffff-ffff-ffff-ffffffffffff'))=0,'notices stay recipient scoped');
reset role;
select pg_temp.assert_true(not has_function_privilege('anon','public.stayz_merchant_booking_page(uuid,timestamptz,uuid)','EXECUTE'),'anonymous booking pagination denied');
select pg_temp.assert_true(not has_function_privilege('anon','public.stayz_merchant_notice_page(uuid,timestamptz,uuid)','EXECUTE'),'anonymous notice pagination denied');
rollback;
select 'Merchant pagination, older booking lookup, unread totals and recipient authorization passed' as result;
