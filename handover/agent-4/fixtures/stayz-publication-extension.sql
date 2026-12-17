-- Add the minimum synthetic dependencies to Agent 1's Stayz workspace fixture.
drop function wantiss_discovery_private.stayz_location_version(public.stayz_listings);
alter table public.stayz_listings
  add column location text not null default 'Synthetic town',
  add column latitude numeric not null default 18,
  add column longitude numeric not null default -72,
  add column details jsonb not null default '{}',
  add column description text not null default '',
  add column photos jsonb not null default '[]',
  add column currency text not null default 'USD',
  add column overnight_price numeric;
create table public.wantiss_shopping_markets (
  market_id uuid primary key, country_code text, display_name text, is_listed boolean
);
create schema storage;
create table storage.buckets(id text primary key, public boolean);
create table storage.objects(id uuid primary key, bucket_id text, name text, version text, metadata jsonb);
create table wantiss_discovery_private.source_adapters (
  feature text, kind text, adapter_version integer, enabled boolean not null default true
);
create table private.fixture_stayz_release (market_id uuid, surface text, primary key(market_id,surface));
create function public.stayz_listing_is_bookable(p_listing uuid) returns boolean language sql stable as $$
  select exists(select from public.stayz_listings where id=p_listing and overnight_price > 0)
$$;
create function public.is_business_member(p_business uuid) returns boolean language sql stable as $$
  select exists(select from public.business_members where business_id=p_business and user_id=auth.uid())
$$;
create function wantiss_discovery_private.feed_context(p_market uuid)
returns table(error_code text, context_revision text, valid_until timestamptz) language sql stable as $$
  select case when exists(select from public.wantiss_shopping_markets where market_id=p_market and is_listed)
    then null else 'UNAVAILABLE' end, repeat('a',64), now()+interval '10 minutes'
$$;
create function wantiss_discovery_private.discovery_release_decision(p_feature text,p_market uuid,p_surface text)
returns table(allowed boolean, policy_revision text, policy_expires_at timestamptz) language sql stable as $$
  select p_feature='stayz' and exists(
    select from private.fixture_stayz_release where market_id=p_market and surface=p_surface),
    'synthetic-revision', now()+interval '10 minutes'
$$;
create function wantiss_discovery_private.search_normalize(p_text text) returns text language sql immutable as $$
  select lower(trim(p_text))
$$;
create function wantiss_discovery_private.feed_error(p_error text) returns jsonb language sql immutable as $$
  select jsonb_build_object('error',p_error)
$$;
create function wantiss_discovery_private.feed_utc(p_timestamp timestamptz) returns text language sql stable as $$
  select to_char(p_timestamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
