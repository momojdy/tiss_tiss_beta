-- Synthetic identities and rows. Run as database administrator.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

do $test$
declare
  fixture_owner uuid := gen_random_uuid();
  fixture_other_owner uuid := gen_random_uuid();
  foreign_business uuid;
  business uuid;
  i integer;
begin
  insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at,raw_user_meta_data,raw_app_meta_data)
  select id,'ownership-limit-' || id || '@example.invalid','authenticated','authenticated',now(),now(),now(),
    '{"signup_mode":"business"}'::jsonb,'{}'::jsonb
  from unnest(array[fixture_owner,fixture_other_owner]) id;
  insert into public.account_modes(user_id,mode) values (fixture_owner,'business')
  on conflict do nothing;

  insert into public.business_applications(user_id,business_name,status)
  values (fixture_owner,'Rollback ownership ' || fixture_owner,'approved');
  insert into public.business_applications(user_id,business_name,status)
  values (fixture_other_owner,'Rollback other owner ' || fixture_other_owner,'approved')
  returning business_id into foreign_business;

  perform set_config('request.jwt.claim.sub',fixture_owner::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',fixture_owner,'role','authenticated')::text,true);
  for i in 2..5 loop
    business := public.create_business('Rollback owned store ' || i || ' ' || fixture_owner);
  end loop;

  -- A different path granting direct ownership may not bypass the creation RPC.
  begin
    insert into public.business_members(business_id,user_id,role)
    values (foreign_business,fixture_owner,'owner');
    raise exception 'Sixth ownership unexpectedly allowed';
  exception when raise_exception then
    if sqlerrm <> 'An account can own up to 5 businesses' then raise; end if;
  end;

  insert into public.business_members(business_id,user_id,role)
  values (foreign_business,fixture_owner,'admin');
  begin
    update public.business_members set role='owner'
    where business_id=foreign_business and user_id=fixture_owner;
    raise exception 'Sixth ownership via promotion unexpectedly allowed';
  exception when raise_exception then
    if sqlerrm <> 'An account can own up to 5 businesses' then raise; end if;
  end;

  insert into public.business_members(business_id,user_id,role)
  values (business,fixture_owner,'owner')
  on conflict (business_id,user_id) do update set role=excluded.role;

  update public.business_members set role='admin'
  where business_id=business and user_id=fixture_owner;
  update public.business_members set role='owner'
  where business_id=foreign_business and user_id=fixture_owner;

  if (select count(*) from public.business_members where user_id=fixture_owner and role='owner')<>5
    or (select count(*) from public.business_members where user_id=fixture_other_owner and role='owner')<>1
    or has_function_privilege('authenticated','private.enforce_business_ownership_limit()','execute') then
    raise exception 'Ownership or trigger permissions are incorrect';
  end if;
end
$test$;

select 'Business ownership ceiling and membership changes passed' as result;
rollback;
