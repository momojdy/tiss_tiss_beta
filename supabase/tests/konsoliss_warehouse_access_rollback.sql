-- Run as a single rollback. No entitlement fabrication, charge calls or outbound delivery.
begin;
do $audit$
declare c uuid:=gen_random_uuid(); fake uuid:=gen_random_uuid(); payload jsonb; who text;
begin
 if exists(select from public.konsoliss_booking_routes where checkout_enabled)
  or exists(select from public.konsoliss_sourcing_pricing where wallet_enabled) then raise exception 'Collection gate changed';end if;
 foreach who in array array['anon','authenticated','service_role'] loop
  if exists(select from pg_proc p join pg_namespace n on p.pronamespace=n.oid where
   ((n.nspname='public' and p.proname in ('konsoliss_sourcing_pay_wallet','konsoliss_warehouse_pay_return','konsoliss_warehouse_pay_service','konsoliss_warehouse_pay_storage'))
    or (n.nspname='konsoliss_sourcing_private' and p.proname in ('pay_wallet','wallet_delta','close_refund')))
    and has_function_privilege(who,p.oid,'EXECUTE')) then raise exception 'Unexpected direct execution grant for %',who;end if;
 end loop;
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 values(c,'authenticated','authenticated','ks-rollback-'||c||'@example.invalid',now(),'{}','{}');
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 payload:=public.konsoliss_warehouse_list(false,100,0);
 if payload->'packages' is distinct from '[]'::jsonb or payload->'bookings' is distinct from '[]'::jsonb
  or payload->'warehouses' is distinct from '[]'::jsonb or jsonb_typeof(payload->'couriers') is distinct from 'array'
  or payload->'return_policy' ?|array['pickup_hours','pickup_contact','code_hours'] then raise exception 'New customer inventory mismatch';end if;
 begin perform public.konsoliss_warehouse_list(true,1,0); raise exception 'Unauthorized staff list';
 exception when insufficient_privilege then null;end;
 begin perform public.konsoliss_warehouse_list(false,101,0);raise exception 'Excessive page size accepted';
 exception when sqlstate '22023' then null;end;
 begin perform public.konsoliss_warehouse_register(fake,'test','ROLLBACK12345',0.02,null,'general',null);raise exception 'Unpaid intake accepted';
 exception when sqlstate '55000' then if sqlerrm<>'PAID_CBM_REQUIRED' then raise;end if;end;
 begin perform public.konsoliss_warehouse_allocate(fake,gen_random_uuid(),'load','Rollback isolation only');raise exception 'Customer loaded parcel';
 exception when insufficient_privilege then null;end;
 begin perform public.konsoliss_load_warehouse_list(fake,'allocated',30,0);raise exception 'Invalid order ownership';
 exception when insufficient_privilege then null;end;
 reset role;
end $audit$;
rollback;
