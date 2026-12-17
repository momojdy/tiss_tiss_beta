-- Synthetic Goodies actors and listings. No rows are retained.
begin;
set local statement_timeout='35s';

do $test$
declare
  merchant uuid:=gen_random_uuid();
  outsider uuid:=gen_random_uuid();
  operator uuid:=gen_random_uuid();
  business uuid:=gen_random_uuid();
  product uuid;
  empty_product uuid;
begin
  insert into auth.users(id,email,email_confirmed_at,aud,role,created_at,updated_at,raw_user_meta_data,raw_app_meta_data)
  select u,'goodies-publication-'||u||'@example.invalid',now(),'authenticated','authenticated',now(),now(),'{}','{}'
  from unnest(array[merchant,outsider,operator]) u;
  insert into public.businesses(id,name,verification) values(business,'Synthetic Goodies merchant','setup');
  insert into public.business_members(business_id,user_id,role) values(business,merchant,'owner');
  insert into public.wantiss_admin_staff(user_id,display_name,role,status)
  values(operator,'Synthetic Goodies operator','staff','active');
  insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
  values(operator,'goodies.ops','manage',operator,'Synthetic Goodies publication fixture');

  perform set_config('request.jwt.claim.sub',merchant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
  product:=public.goodies_vendor_save_product(business,null,'Synthetic stocked lunch',null,12,'🍱',3,'none',null,'[]');
  empty_product:=public.goodies_vendor_save_product(business,null,'Synthetic unstocked lunch',null,12,'🍱',0,'none',null,'[]');
  if not exists(select 1 from public.goodies_products where id=product and not is_available and review_status='pending') then
    raise exception 'Saving a draft made it available';
  end if;
  if has_column_privilege('authenticated','public.goodies_products','merchant_published_at','UPDATE')
     or has_column_privilege('authenticated','public.goodies_products','merchant_published_at','INSERT') then
    raise exception 'Client can forge merchant publication metadata';
  end if;
  update public.goodies_products set is_available=true where id=product;
  if exists(select 1 from public.goodies_products where id=product and is_available) then
    raise exception 'Plain table update published a draft';
  end if;
  begin
    perform public.goodies_vendor_set_product_availability(business,empty_product,true);
    raise exception 'Unstocked draft was published' using errcode='XX000';
  exception when raise_exception then null; end;
  begin
    perform public.goodies_vendor_save_product(business,null,'Vodka',null,12,'🍱',3,'none',null,'[]');
    raise exception 'Existing alcohol restriction failed' using errcode='XX000';
  exception when invalid_parameter_value then null; end;

  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
  begin
    perform public.goodies_vendor_set_product_availability(business,product,true);
    raise exception 'Unrelated account published the listing';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub',merchant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
  set local role authenticated;
  if not public.goodies_vendor_set_product_availability(business,product,true) then
    raise exception 'The merchant publication RPC failed';
  end if;
  if not exists(
    select 1 from public.goodies_products where id=product and is_available and merchant_published_at is not null
      and reviewed_by is null and reviewed_at is null and review_status='approved'
  ) then raise exception 'Merchant could not publish directly with a real client role'; end if;
  perform public.goodies_vendor_set_product_availability(business,product,true);
  perform public.goodies_vendor_set_product_availability(business,product,false);
  perform public.goodies_vendor_set_product_availability(business,product,true);
  perform public.goodies_vendor_save_product(business,product,'Synthetic revised lunch',null,13,'🍱',3,'none',null,'[]');
  if not exists(select 1 from public.goodies_products where id=product and not is_available and review_status='pending') then
    raise exception 'A material edit skipped the explicit republish step';
  end if;
  perform public.goodies_vendor_set_product_availability(business,product,true);
  reset role;

  if exists(select 1 from public.goodies_store_schedules where business_id=business and is_live) then
    raise exception 'The product RPC enabled its store';
  end if;
  if exists(select 1 from public.notifications where metadata->>'product_id'=product::text
    and notification_type in ('goodies_admin_product_submission','goodies_vendor_product_review')) then
    raise exception 'Draft or merchant publication emitted an approval notification';
  end if;
  perform set_config('request.jwt.claim.sub',operator::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',operator,'role','authenticated')::text,true);
  perform public.goodies_admin_review_product(product,'rejected','Synthetic test restriction');
  if not exists(select 1 from public.wantiss_admin_audit_log where resource_id=product::text and action='goodies_product_rejected') then
    raise exception 'Staff restriction was not audited';
  end if;
  if not exists(select 1 from public.notifications where user_id=merchant and metadata->>'product_id'=product::text
    and notification_type='goodies_vendor_product_review') then
    raise exception 'Merchant did not receive the staff restriction notification';
  end if;

  perform set_config('request.jwt.claim.sub',merchant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
  perform public.goodies_vendor_save_product(business,product,'Synthetic corrected lunch',null,14,'🍱',3,'none',null,'[]');
  if not exists(select 1 from public.goodies_products where id=product and not is_available
    and review_status='rejected' and review_note='Synthetic test restriction') then
    raise exception 'Merchant edits cleared a staff restriction';
  end if;
  begin
    perform public.goodies_vendor_set_product_availability(business,product,true);
    raise exception 'Merchant republished a restricted product';
  exception when insufficient_privilege then null; end;
end;
$test$;

rollback;
select 'Goodies direct product publication rollback checks passed' as result;
