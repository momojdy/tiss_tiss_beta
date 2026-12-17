create schema auth;
create schema private;
create schema wantiss_discovery_private;
create role anon;
create role authenticated;
create role service_role;
grant usage on schema private to authenticated;
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create table public.businesses(id uuid primary key);
create table public.business_members(business_id uuid, user_id uuid, role text, primary key(business_id,user_id));
create table public.stayz_listings(
  id uuid primary key default gen_random_uuid(), business_id uuid, name text not null,
  updated_at timestamptz not null default clock_timestamp(),
  published boolean not null default false, moderation_status text not null default 'draft'
);
create table private.fixture_stayz_permissions(user_id uuid, capability text, access_level text);

-- The workspace adapter is the tracked SQL under test. The three existing core
-- functions and staff/location authorities are represented by minimal fixtures.
create function public.wantiss_has_permission(capability text, access_level text)
returns boolean language sql stable as $$
  select exists(select 1 from private.fixture_stayz_permissions
    where user_id=auth.uid() and (capability,access_level)=($1,$2))
$$;
create function public.stayz_merchant_property(p_listing uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('id',id,'status',moderation_status,'fields',jsonb_build_object('name',name))
  from public.stayz_listings where id=p_listing
$$;
create function public.stayz_save_property(p_listing uuid,p_business uuid,p_fields jsonb,p_submit boolean)
returns uuid language plpgsql as $$
declare saved uuid;
begin
  if p_listing is null then
    insert into public.stayz_listings(business_id,name) values(p_business,p_fields->>'name') returning id into saved;
  else
    update public.stayz_listings set name=p_fields->>'name',updated_at=clock_timestamp(),
      moderation_status=case when p_submit then 'in_review' else 'draft' end
    where id=p_listing and business_id=p_business returning id into saved;
  end if;
  return saved;
end;
$$;
create function public.stayz_admin_property_decision(p_listing uuid,p_publish boolean) returns void language sql as $$
  update public.stayz_listings set published=p_publish,updated_at=clock_timestamp(),
    moderation_status=case when p_publish then 'published' else 'paused' end where id=p_listing
$$;
create function wantiss_discovery_private.stayz_location_version(listing public.stayz_listings)
returns text language sql stable as $$ select listing.updated_at::text $$;
