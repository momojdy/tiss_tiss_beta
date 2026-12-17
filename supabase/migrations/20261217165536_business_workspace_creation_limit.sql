-- Apply the existing Business Space limit at the creation boundary.
create or replace function public.create_business(p_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(p_name);
  v_business uuid;
  v_memberships bigint;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.account_modes
    where user_id = v_user and mode = 'business'
  ) then
    raise exception 'A business account is required to create a business' using errcode = '42501';
  end if;
  if v_name is null or length(v_name) not between 2 and 160 then
    raise exception 'Business name must be between 2 and 160 characters' using errcode = '22023';
  end if;

  -- Serialize additional workspace requests from the same account.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('wantiss.business-workspace:' || v_user::text, 0)
  );
  select count(*) into v_memberships
  from public.business_members
  where user_id = v_user;

  if v_memberships = 0 then
    raise exception 'Staff approval is required for your first business workspace' using errcode = '42501';
  end if;
  if v_memberships >= 5 then
    raise exception 'You can have up to 5 businesses' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.business_members m
    join public.businesses b on b.id = m.business_id
    where m.user_id = v_user
      and lower(regexp_replace(trim(b.name), '[[:space:]]+', ' ', 'g')) =
          lower(regexp_replace(v_name, '[[:space:]]+', ' ', 'g'))
  ) then
    raise exception 'A business with this name is already linked to your account. Select it in Switch business.' using errcode = '23505';
  end if;

  -- The compatibility schema records the owner on the workspace as well.
  if exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.businesses'::regclass and attname = 'owner_user_id' and not attisdropped
  ) then
    insert into public.businesses(name,owner_user_id)
    values (v_name,v_user) returning id into v_business;
  else
    insert into public.businesses(name) values (v_name) returning id into v_business;
  end if;
  insert into public.business_members(business_id,user_id,role)
  values (v_business,v_user,'owner');
  return v_business;
end;
$$;

revoke all on function public.create_business(text) from public, anon;
grant execute on function public.create_business(text) to authenticated;
