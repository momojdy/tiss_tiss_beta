-- First-time merchants can work on General and Goodies while their documents are reviewed.
alter table public.businesses add column catalogue_onboarding boolean not null default false;

create function public.open_my_catalogue_workspace(p_application_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  application public.business_applications%rowtype;
  workspace uuid;
begin
  if not wantiss_import_private.account_allowed(actor) or not exists (
    select 1 from auth.users
    where id=actor and (email_confirmed_at is not null or phone_confirmed_at is not null)
  ) or not exists (select 1 from public.account_modes where user_id=actor and mode='business') then
    raise exception 'A confirmed business account is required' using errcode='42501';
  end if;

  select * into application from public.business_applications
    where id=p_application_id and user_id=actor for update;
  if not found or application.final_rejection or application.status not in ('pending','in_review','needs_info') then
    raise exception 'An active business application is required' using errcode='42501';
  end if;
  if application.business_id is not null then
    if exists (
      select 1 from public.business_members bm join public.businesses b on b.id=bm.business_id
      where bm.business_id=application.business_id and bm.user_id=actor and bm.role='owner'
        and b.verification<>'restricted'
    ) then return application.business_id; end if;
    raise exception 'This workspace is unavailable' using errcode='42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('wantiss.business-workspace:'||actor::text,0)
  );
  if exists (select 1 from public.business_members where user_id=actor)
    or exists (
      select 1 from public.business_applications
      where user_id=actor and id<>application.id and final_rejection
    ) then
    raise exception 'This application cannot open a first workspace' using errcode='42501';
  end if;

  insert into public.businesses(name,verification,is_live,catalogue_onboarding)
    values(application.business_name,case when application.status='needs_info' then 'action' else 'pending' end,false,true)
    returning id into workspace;
  insert into public.business_members(business_id,user_id,role) values(workspace,actor,'owner');
  update public.business_applications set business_id=workspace where id=application.id;
  return workspace;
end $$;
revoke all on function public.open_my_catalogue_workspace(uuid) from public,anon,authenticated;
grant execute on function public.open_my_catalogue_workspace(uuid) to authenticated;

-- The existing registration entry point opens the same workspace for new applicants.
create or replace function public.submit_business_application(p_business_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  application jsonb;
  workspace uuid;
begin
  -- Existing workspace calls retain the linked-workspace submission contract.
  select a.business_id into workspace from public.business_applications a
  join public.businesses b on b.id=a.business_id and b.catalogue_onboarding
  join public.business_members bm on bm.business_id=b.id and bm.user_id=actor and bm.role='owner'
  where a.user_id=actor and a.status in ('pending','in_review','needs_info') and not a.final_rejection
    and b.verification<>'restricted'
  order by a.created_at desc limit 1;
  if found then
    return public.submit_business_application(p_business_name,workspace);
  end if;

  application:=public.submit_business_application(p_business_name,null::uuid);
  if application->>'status' in ('pending','in_review','needs_info')
    and wantiss_import_private.account_allowed(actor)
    and exists (
      select 1 from auth.users
      where id=actor and (email_confirmed_at is not null or phone_confirmed_at is not null)
    ) and exists (select 1 from public.account_modes where user_id=actor and mode='business') then
    workspace:=public.open_my_catalogue_workspace((application->>'id')::uuid);
    application:=application||jsonb_build_object('business_id',workspace);
  end if;
  return application;
end $$;

create function private.check_catalogue_onboarding_feature()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='business_features' then
    if new.feature in ('general','goodies') then return new; end if;
  end if;
  if exists (
    select 1 from public.businesses
    where id=new.business_id and catalogue_onboarding and verification<>'verified'
  ) then
    raise exception 'Business verification is required for this feature' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.check_catalogue_onboarding_feature() from public,anon,authenticated;
create trigger check_catalogue_onboarding_feature
before insert or update of business_id,feature,status on public.business_features
for each row execute function private.check_catalogue_onboarding_feature();

create trigger check_catalogue_onboarding_stayz_listing
before insert or update of business_id on public.stayz_listings
for each row execute function private.check_catalogue_onboarding_feature();

do $legacy$
begin
  if to_regclass('public.listings') is not null then
    create trigger check_catalogue_onboarding_legacy_listing
    before insert or update of business_id on public.listings
    for each row execute function private.check_catalogue_onboarding_feature();
  end if;
end $legacy$;

-- A first catalogue workspace does not qualify the account to open more workspaces.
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

  if v_memberships = 0 or not exists (
    select 1 from public.business_members bm join public.businesses b on b.id=bm.business_id
    where bm.user_id=v_user and (not b.catalogue_onboarding or b.verification='verified')
  ) then
    raise exception 'Business verification is required to create an additional workspace' using errcode = '42501';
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


-- General public browsing uses the named publication grant during business review.
create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=c.market_id
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.market_id=p_market and c.status='published'
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only then
        wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        or (
          p_actor is not null and wantiss_import_private.account_allowed(p_actor)
          and wantiss_import_private.catalogue_public_grant(b.id,p_market,exists (
            select 1 from wantiss_import_private.general_reviews r
            where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
          ))
        )
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;

-- Posting during review preserves the existing merchant and restriction checks.
create or replace function private.goodies_merchant_can_operate(p_business_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.business_members bm join public.businesses b on b.id=bm.business_id
    where bm.business_id=p_business_id and bm.user_id=(select auth.uid())
      and bm.role in ('owner','admin') and b.verification<>'restricted'
  ) and not exists (
    select 1 from public.wantiss_admin_account_restrictions r
    where r.target_user_id=(select auth.uid()) and r.scope in ('all','GoodiesMerchant')
      and r.status='active' and r.starts_at<=now() and (r.ends_at is null or r.ends_at>now())
  );
$$;
