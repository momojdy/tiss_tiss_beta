-- Execute as a single transaction. Never publish an address, change rates or create a paid entitlement.
begin;
set local lock_timeout='2s';
do $qa$
declare
 staff uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid(); view_data jsonb; storage jsonb;
 rev uuid; stamp timestamptz; before_count bigint; before_audit bigint; check_id uuid;
begin
 select count(*) into before_count from private.konsoliss_warehouse_storage_policies;
 select count(*) into before_audit from public.konsoliss_booking_audit where operation in ('warehouse.storage_policy','warehouse.return_policy');
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[staff,customer]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(staff,'Rollback only','super_admin','active');
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 view_data:=public.konsoliss_warehouse_list(false,1,0);
 if (view_data->'storage_policy')?'revision' or (view_data->'return_policy')?|array['revision','pickup_hours','pickup_contact','code_hours'] then raise exception 'Staff policy data visible'; end if;
 begin perform public.konsoliss_warehouse_configure_storage(null,null,null,null,null);raise exception 'Customer policy change';exception when insufficient_privilege then null;end;
 begin perform public.konsoliss_warehouse_configure_returns(null,null,null,null,null,null);raise exception 'Customer pickup change';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 view_data:=public.konsoliss_warehouse_list(true,1,0);
 storage:=view_data->'storage_policy';rev:=(storage->>'revision')::uuid;stamp:=(view_data#>>'{return_policy,revision}')::timestamptz;
 if rev is null or stamp is null then raise exception 'Missing revision';end if;
 begin perform public.konsoliss_warehouse_configure_storage(null,null,null,null,gen_random_uuid());raise exception 'Stale storage edit passed';
 exception when sqlstate '40001' then if sqlerrm<>'STORAGE_POLICY_CHANGED' then raise;end if;end;
 begin perform public.konsoliss_warehouse_configure_returns(null,null,null,null,null,stamp-interval '1 second');raise exception 'Stale pickup edit passed';
 exception when sqlstate '40001' then if sqlerrm<>'RETURN_POLICY_CHANGED' then raise;end if;end;
 begin perform public.konsoliss_warehouse_configure_returns(null,null,null,null,null,stamp);raise exception 'Invalid pickup settings passed';
 exception when sqlstate '22023' then if sqlerrm<>'RETURN_POLICY_DETAILS_REQUIRED' then raise;end if;end;
 check_id:=public.konsoliss_warehouse_configure_storage((storage->>'enabled')::boolean,(storage->>'rate_cents_cbm_day')::numeric,(storage->>'minimum_cents_day')::integer,'Rollback idempotency check',rev);
 if check_id is distinct from rev then raise exception 'Unchanged rate generated a new revision';end if;
 reset role;
 if before_count<>(select count(*) from private.konsoliss_warehouse_storage_policies) or
  before_audit<>(select count(*) from public.konsoliss_booking_audit where operation in ('warehouse.storage_policy','warehouse.return_policy')) then
  raise exception 'Unchanged policy affected history';end if;
end $qa$;
rollback;
