begin;
set local lock_timeout='2s';
do $test$
declare stamp timestamptz;actor uuid:=gen_random_uuid();box uuid:=gen_random_uuid();customer uuid:=gen_random_uuid();d timestamptz:=now()+interval '8 days';result jsonb;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select id,'authenticated','authenticated','ks-rollback-'||id||'@example.invalid',now(),'{}','{}' from unnest(array[actor,customer]) id;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(actor,'Rollback only','super_admin','active');
 insert into public.konsoliss_containers(id,container_number,status) values(box,'QA-'||box,'filling');
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 begin
  perform public.konsoliss_admin_konso_save_schedule(box,d+interval '1 day',d+interval '2 days',false,0,'Rollback only',d);
  raise exception 'Customer wrote schedule';
 exception when insufficient_privilege then null;end;
 perform public.konsoliss_konso_snapshot();
 begin
  perform public.konsoliss_confirm_no_match(gen_random_uuid(),1,'No supplier qualified');
  raise exception 'Customer authorized refund';
 exception when insufficient_privilege then null;end;
 begin
  perform public.konsoliss_booking_refund_window(gen_random_uuid());
  raise exception 'Foreign order readable';
 exception when insufficient_privilege then null;end;
 begin perform public.konsoliss_review_route('QA',true,now(),'Rollback');raise exception 'Customer verified route';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform public.konsoliss_admin_add_booking_route('ZZ','ROLLBACK','LCL','pickup','Rollback only');
 select updated_at into strict stamp from public.konsoliss_booking_routes where code='ZZ-ROLLBACK-LCL-PICKUP';
 perform public.konsoliss_review_route('ZZ-ROLLBACK-LCL-PICKUP',true,stamp,'Rollback only');
 if not exists(select from public.konsoliss_booking_routes where code='ZZ-ROLLBACK-LCL-PICKUP' and service_verified and not checkout_enabled and not requests_enabled) then raise exception 'Wrong route flags';end if;
 begin perform public.konsoliss_review_route('ZZ-ROLLBACK-LCL-PICKUP',false,stamp,'Rollback only');raise exception 'Accepted stale route';exception when serialization_failure then null;end;
 result:=public.konsoliss_admin_konso_save_schedule(box,d+interval '1 day',d+interval '2 days',false,0,'Rollback only',d);
 if (result->>'fill_deadline_at')::timestamptz is distinct from d then raise exception 'Wrong date';end if;
 if not exists(select 1 from jsonb_array_elements(public.konsoliss_admin_konso_list()) x where x->>'id'=box::text and (x->>'fill_deadline_at')::timestamptz=d) then raise exception 'Missing draft'; end if;
 begin
  perform public.konsoliss_admin_konso_save_schedule(box,d,d,false,0,'Stale edit',d);
  raise exception 'Stale schedule accepted';
 exception when serialization_failure then null;end;
 begin
  perform public.konsoliss_admin_konso_save_schedule(box,d,d,true,1,'Missing deadline',null);
  raise exception 'Invalid deadline accepted';
 exception when invalid_parameter_value then null;end;
 reset role;
 if private.konsoliss_money_movement_allowed() then raise exception 'Release gate open';end if;
 if exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename in ('konsoliss_hub_support_messages','konsoliss_sourcing_messages') and 'body'=any(attnames)) then raise exception 'Unexpected payload';end if;
end $test$;
do $$
declare t timestamptz:=now(); f timestamptz:=now()+interval '20 days';
begin
 if private.konsoliss_refund_window(38.76,68,t,f,t+interval '288 hours')<>'within_window'
 or private.konsoliss_refund_window(38.760001,68,t,f,t)<>'fill_closed'
 or private.konsoliss_refund_window(38,68,t,f,t+interval '288 hours 1 second')<>'time_closed'
 or private.konsoliss_refund_window(67.999999,68,t,f,f)<>'missed_fill'
 or private.konsoliss_refund_window(68,68,t,f,f)<>'time_closed'
 or private.konsoliss_refund_window(null,68,t,f,f)<>'review' then raise exception 'Incorrect refund boundary';end if;
 if has_function_privilege('anon','public.konsoliss_confirm_no_match(uuid,integer,text)','execute') then raise exception 'Anonymous access'; end if;
end$$;
rollback;
