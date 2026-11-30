\set ON_ERROR_STOP on
-- Disposable fixture assertions only; never execute this file against production.
create function pg_temp.assert_true(condition boolean,message text)returns void language plpgsql as $$begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;
create function pg_temp.expect_error(statement text,expected text)returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlerrm like expected then return;end if;raise exception 'Unexpected failure: %',sqlerrm;end;raise exception 'Incorrectly accepted: %',statement;end $$;
select id as pid,details as original_details,hourly_price as original_hourly from public.stayz_listings where name='Real test property' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_property(:'pid')->'fields' as property_fields \gset
select pg_temp.expect_error(format('select public.stayz_save_property(%L::uuid,''00000000-0000-0000-0000-000000000020'',%L::jsonb,false)',:'pid',(:'property_fields'::jsonb||'{"guests":1}')::text),'Capacity conflicts%');
reset role;
update public.stayz_listings set hourly_price=10,details=details||'{"timezone":"Asia/Kathmandu"}'where id=:'pid';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_prepare_quote(:'pid','hourly',((current_date+289)::text||' 10:00')::timestamp at time zone 'Asia/Kathmandu',((current_date+289)::text||' 13:00')::timestamp at time zone 'Asia/Kathmandu',2,null,false)as fractional_zone_quote \gset
select pg_temp.assert_true((:'fractional_zone_quote'::jsonb->>'total')::numeric=38.50,'property-local whole hours in fractional UTC zone');
reset role;
update public.stayz_listings set details=:'original_details'::jsonb where id=:'pid';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_prepare_quote(:'pid','hourly',((current_date+290)::text||' 10:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+290)::text||' 13:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false) as hourly_quote \gset
select public.stayz_book_quote((:'hourly_quote'::jsonb->>'id')::uuid,'')as hourly_booking \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.stayz_merchant_action((:'hourly_booking'::jsonb#>>'{booking,id}')::uuid,'accept');
reset role;
update public.stayz_listings set details=details||jsonb_build_object('blocked',jsonb_build_array((current_date+290)::text))where id=:'pid';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select pg_temp.expect_error(format('select public.stayz_prepare_extension(%L::uuid,1)',:'hourly_booking'::jsonb#>>'{booking,id}'),'Dates unavailable');
reset role;
update public.stayz_listings set details=:'original_details'::jsonb where id=:'pid';
select id as long_booking from public.stayz_reservations where listing_id=:'pid' and mode='overnight'and status='confirmed'and metadata->>'doorCode'='fixture-access'\gset
update public.stayz_listings set details=details||'{"maxNights":1}'where id=:'pid';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select pg_temp.expect_error(format('select public.stayz_prepare_extension(%L::uuid,30)',:'long_booking'),'Stay length unavailable');
reset role;
update public.stayz_listings set details=:'original_details'::jsonb,hourly_price=:'original_hourly'where id=:'pid';
-- Existing generic Storage permissions cannot bypass Stayz photo moderation.
grant update on storage.objects to authenticated;
create policy fixture_listing_read on storage.objects for select to authenticated using(bucket_id='listing-photos');
create policy fixture_listing_delete on storage.objects for delete to authenticated using(bucket_id='listing-photos');
create policy fixture_listing_update on storage.objects for update to authenticated using(bucket_id='listing-photos')with check(bucket_id='listing-photos');
select details#>>'{photoPaths,0}' as protected_photo from public.stayz_listings where id=:'pid'\gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
delete from storage.objects where bucket_id='listing-photos'and name=:'protected_photo';
update storage.objects set name=name||'.replaced'where bucket_id='listing-photos'and name=:'protected_photo';
reset role;
select pg_temp.assert_true(exists(select 1 from storage.objects where bucket_id='listing-photos'and name=:'protected_photo'),'approved photo protected against direct mutation');
update public.stayz_listings set published=false,moderation_status='draft'where id=:'pid';
set role authenticated;
delete from storage.objects where bucket_id='listing-photos'and name=:'protected_photo';
reset role;
update public.stayz_listings set moderation_status='in_review'where id=:'pid';
set role authenticated;
select pg_temp.expect_error(format('select public.stayz_admin_property_decision(%L::uuid,true)',:'pid'),'Property is not ready%');
reset role;
insert into storage.objects(bucket_id,name)values('listing-photos',:'protected_photo');
update public.stayz_listings set published=true,moderation_status='published'where id=:'pid';
-- A restriction between quote and checkout prevents any new debit, but still permits refund.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_prepare_quote(:'pid','overnight',((current_date+291)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+292)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false)as restriction_quote \gset
select public.stayz_prepare_quote(:'pid','overnight',((current_date+293)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+294)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false)as before_restriction_quote \gset
select public.stayz_book_quote((:'before_restriction_quote'::jsonb->>'id')::uuid,'')as before_restriction_booking \gset
reset role;
select balance as restricted_balance from public.wallets where user_id='00000000-0000-0000-0000-000000000002'\gset
update public.businesses set verification='restricted'where id='00000000-0000-0000-0000-000000000020';
select pg_temp.assert_true(not public.stayz_listing_is_bookable(:'pid')and not exists(select 1 from public.stayz_listings_view where id=:'pid'),'restricted listing hidden');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.stayz_book_quote((:'restriction_quote'::jsonb->>'id')::uuid,'')as rejected_quote \gset
select pg_temp.assert_true(:'rejected_quote'::jsonb->>'reason'='unavailable','restriction rechecked at charge');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select pg_temp.expect_error(format('select public.stayz_merchant_action(%L::uuid,''accept'')',:'before_restriction_booking'::jsonb#>>'{booking,id}'),'Business unavailable');
select public.stayz_merchant_action((:'before_restriction_booking'::jsonb#>>'{booking,id}')::uuid,'decline');
reset role;
select pg_temp.assert_true((select balance=:'restricted_balance'::numeric+(:'before_restriction_quote'::jsonb->>'total')::numeric from public.wallets where user_id='00000000-0000-0000-0000-000000000002'),'restricted merchant can refund without extra debit');
update public.businesses set verification='verified'where id='00000000-0000-0000-0000-000000000020';
-- Failed legacy records do not starve a later verified expired request.
insert into public.stayz_reservations(listing_id,user_id,status,mode,start_at,end_at,guests,total,currency)
select :'pid','00000000-0000-0000-0000-000000000001','pending','overnight',now()-interval '3 days',now()-interval '2 days',1,1,'USD'from generate_series(1,100);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.stayz_prepare_quote(:'pid','overnight',((current_date+300)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince',((current_date+301)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince',2,null,false)as new_expiry_quote \gset
select public.stayz_book_quote((:'new_expiry_quote'::jsonb->>'id')::uuid,'')as new_expiry_booking \gset
reset role;
update public.stayz_reservations set start_at=now()-interval '1 hour'where id=(:'new_expiry_booking'::jsonb#>>'{booking,id}')::uuid;
set role service_role;
select public.stayz_maintenance_refresh();
select public.stayz_maintenance_refresh();
reset role;
select pg_temp.assert_true((select status='cancelled'from public.stayz_reservations where id=(:'new_expiry_booking'::jsonb#>>'{booking,id}')::uuid),'verified expiry not starved by legacy failures');
select pg_temp.assert_true((select count(*)=100 from public.stayz_maintenance_alerts),'legacy expiry failures visible for reconciliation');
select 'Restriction, capacity, media moderation, extension/calendar and expiry starvation checks passed'as result;
