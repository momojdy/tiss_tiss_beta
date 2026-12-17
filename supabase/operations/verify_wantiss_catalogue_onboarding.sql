-- Synthetic accounts and catalogue records. All changes roll back.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

do $test$
declare
  applicant uuid:=gen_random_uuid();
  returning_applicant uuid:=gen_random_uuid();
  denied_applicant uuid:=gen_random_uuid();
  application jsonb;
  existing_application uuid;
  denied_application uuid;
  workspace uuid;
  goodies_product uuid;
begin
  insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at,raw_user_meta_data,raw_app_meta_data)
  select u,'catalogue-onboarding-'||u||'@example.invalid','authenticated','authenticated',now(),now(),now(),'{}','{}'
  from unnest(array[applicant,returning_applicant,denied_applicant]) u;
  insert into public.account_modes(user_id,mode)
  select u,'business' from unnest(array[applicant,returning_applicant,denied_applicant]) u
  on conflict do nothing;

  perform set_config('request.jwt.claim.sub',applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',applicant,'role','authenticated')::text,true);
  application:=public.submit_business_application('Synthetic catalogue workspace');
  workspace:=(application->>'business_id')::uuid;
  if workspace is null or application->>'status' is distinct from 'pending'
    or not exists(select 1 from public.businesses where id=workspace and verification='pending' and catalogue_onboarding and not is_live)
    or public.open_my_catalogue_workspace((application->>'id')::uuid) is distinct from workspace
    or public.submit_business_application('Synthetic catalogue workspace')->>'business_id' is distinct from workspace::text
    or (select count(*) from public.business_members where user_id=applicant)<>1
  then raise exception 'First catalogue workspace provisioning or replay failed'; end if;

  begin
    perform public.create_business('Synthetic second workspace');
    raise exception 'The first provisional workspace unlocked another workspace';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.business_features(business_id,feature,status) values(workspace,'stayz','active');
    raise exception 'Direct feature writes escaped catalogue onboarding';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.activate_feature(workspace,'stayz');
    raise exception 'The activation RPC escaped catalogue onboarding';
  exception when insufficient_privilege then null;
  end;

  perform public.activate_feature(workspace,'general');
  perform public.activate_feature(workspace,'goodies');
  if public.wantiss_general_create_manual(workspace,gen_random_uuid())->>'id' is null then
    raise exception 'A merchant under review could not create a General draft';
  end if;
  goodies_product:=public.goodies_vendor_save_product(workspace,null,'Synthetic rice','Test only',4,'🍚',3,'none',null,'[]');
  if not public.goodies_vendor_set_product_availability(workspace,goodies_product,true) then
    raise exception 'Goodies did not accept merchant publication';
  end if;
  if not exists (
      select 1 from public.goodies_products
      where id=goodies_product and business_id=workspace and is_available
        and merchant_published_at is not null and reviewed_by is null
    ) then raise exception 'Merchant publication did not persist the expected Goodies state'; end if;

  insert into public.business_applications(user_id,business_name,status)
  values(returning_applicant,'Synthetic application already waiting','in_review')
  returning id into existing_application;
  insert into public.business_applications(user_id,business_name,status,final_rejection)
  values(denied_applicant,'Synthetic final rejection','rejected',true)
  returning id into denied_application;

  begin
    perform public.open_my_catalogue_workspace(existing_application);
    raise exception 'One merchant opened another customer’s application';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',denied_applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',denied_applicant,'role','authenticated')::text,true);
  begin
    perform public.open_my_catalogue_workspace(denied_application);
    raise exception 'A finally rejected application opened a workspace';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',returning_applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',returning_applicant,'role','authenticated')::text,true);
  if public.open_my_catalogue_workspace(existing_application) is null then
    raise exception 'An existing application under review could not open its workspace';
  end if;

  -- Exercise the existing application trigger, without testing real staff or approving real accounts.
  update public.business_applications set status='approved' where id=(application->>'id')::uuid;
  if (select verification from public.businesses where id=workspace) is distinct from 'verified'
    or (select business_id from public.business_applications where id=(application->>'id')::uuid) is distinct from workspace
    or (select count(*) from public.business_members where user_id=applicant)<>1
  then raise exception 'Verification replaced or duplicated the provisional workspace'; end if;
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',applicant,'role','authenticated')::text,true);
  perform public.activate_feature(workspace,'stayz');
  update public.businesses set verification='restricted' where id=workspace;
  if wantiss_import_private.general_member(workspace,applicant) or private.goodies_merchant_can_operate(workspace) then
    raise exception 'A restricted business retained posting access';
  end if;
  if has_function_privilege('anon','public.open_my_catalogue_workspace(uuid)','EXECUTE')
    or has_column_privilege('authenticated','public.businesses','catalogue_onboarding','UPDATE')
  then raise exception 'Workspace provisioning authority is too broad'; end if;
end $test$;
rollback;
select 'General and Goodies catalogue onboarding rollback checks passed' as result;
