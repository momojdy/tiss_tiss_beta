-- Synthetic profiles and workspaces are temporary. Run as database administrator.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

do $test$
declare
  applicant uuid := gen_random_uuid();
  other_owner uuid := gen_random_uuid();
  first_business uuid;
  applicant_first_application uuid;
  shared_name text := 'Rollback shop ' || left(applicant::text,12);
  created_id uuid;
  i integer;
begin
  insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at,raw_user_meta_data,raw_app_meta_data)
  select u,'workspace-limit-' || u || '@example.invalid','authenticated','authenticated',now(),now(),now(),
    '{"signup_mode":"business"}'::jsonb,'{}'::jsonb
  from unnest(array[applicant,other_owner]) u;

  insert into public.account_modes(user_id,mode) values (applicant,'business'),(other_owner,'business')
  on conflict do nothing;

  perform set_config('request.jwt.claim.sub',applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',applicant,'role','authenticated')::text,true);
  begin
    perform public.create_business(shared_name);
    raise exception 'Created a first business without approval';
  exception when insufficient_privilege then
    if sqlerrm <> 'Staff approval is required for your first business workspace' then raise; end if;
  end;

  -- Assert the existing application trigger can still provision the first approved workspace.
  insert into public.business_applications(user_id,business_name,status)
  values(applicant,shared_name,'approved') returning id,business_id into applicant_first_application,first_business;
  if first_business is null or not exists (
    select 1 from public.business_members where business_id=first_business and user_id=applicant and role='owner'
  ) then raise exception 'First workspace approval no longer provisions an owner'; end if;

  begin
    perform public.create_business('  ' || upper(replace(shared_name,' ','  ')) || '  ');
    raise exception 'Duplicate business accepted';
  exception when unique_violation then null;
  end;

  insert into public.business_applications(user_id,business_name,status)
  values(other_owner,shared_name,'approved');
  for i in 2..5 loop
    created_id := public.create_business(shared_name || ' branch ' || i);
    if not exists (
      select 1 from public.business_members where business_id=created_id and user_id=applicant and role='owner'
    ) then raise exception 'Allowed workspace has no owner'; end if;
  end loop;

  begin
    perform public.create_business(shared_name || ' branch six');
    raise exception 'Sixth business accepted';
  exception when raise_exception then
    if sqlerrm <> 'You can have up to 5 businesses' then raise; end if;
  end;
  if (select count(*) from public.business_members where user_id=applicant) <> 5
    or exists (select 1 from public.businesses where name=shared_name || ' branch six')
    or has_function_privilege('anon','public.create_business(text)','EXECUTE') then
    raise exception 'Workspace limit or function grants are incorrect';
  end if;
end
$test$;

select 'Business workspace approval, duplicate prevention and limit passed' as result;
rollback;
