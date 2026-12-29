-- Controlled measurements only. No customer purchase, entitlement, ledger or payment records.
begin;
do $test$
declare buyer uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid(); box uuid:=gen_random_uuid();

begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[buyer,actor]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(actor,'Rollback only','super_admin','active');
 insert into public.konsoliss_containers(id,container_number,status) values(box,'QA-'||box,'filling');
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 set local role authenticated;
 begin perform public.konsoliss_admin_set_customer_load_progress(buyer,0.100001,0.100001,0,0,'Rollback only');raise exception 'Customer edited totals';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 begin perform public.konsoliss_admin_set_customer_load_progress(buyer,0.1000001,0.1000001,0,0,'Rollback only');
  raise exception 'Seventh decimal was accepted';
 exception when sqlstate '22023' then null;end;
 -- Never simulate paid rights. Even a super admin cannot invent valid progress.
 begin perform public.konsoliss_admin_set_customer_load_progress(buyer,0.100001,0.100001,0,0,'Rollback only');
  raise exception 'Unfunded progress accepted';
 exception when sqlstate '55000' then
  if sqlerrm not like 'Customer progress must reconcile%' then raise; end if;
 end;
 reset role;
 if exists(select from public.konsoliss_customer_load_progress where user_id=buyer) then raise exception 'Unexpected progress';end if;
 if exists(select from information_schema.columns where table_schema='public' and table_name in
 ('konsoliss_customer_load_breakdown','konsoliss_customer_load_progress','konsoliss_container_assignments')
 and column_name in ('reserved_cbm','sent_cbm','allocated_cbm','loaded_cbm','inbound_to_container_cbm') and numeric_scale<6) then raise exception 'Precision mismatch';end if;
 if has_table_privilege('anon','public.konsoliss_customer_load_breakdown','SELECT') or not exists(
 select from pg_class where oid='public.konsoliss_customer_load_breakdown'::regclass and reloptions @> array['security_invoker=true'])
 then raise exception 'Unexpected view grants or security';end if;
end $test$;
rollback;
