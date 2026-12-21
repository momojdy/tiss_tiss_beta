-- Synthetic shape only. No release or merchant record from any hosted environment.
set search_path=wantiss_import_private,public;
alter table general_drafts add column photo_order uuid[] not null default '{}';
create table settings(singleton boolean primary key,catalogue_enabled boolean not null);
create table general_catalogue_pilot_grants(business_id uuid,user_id uuid,market_id uuid,capability text,
 merchant_direct_publication boolean,revoked_at timestamptz,expires_at timestamptz);
create table general_catalogue(id uuid primary key default gen_random_uuid(),business_id uuid,draft_id uuid unique,
 approved_review_id uuid,market_id uuid,title text,description text,category text,currency text,price_minor bigint,
 compare_at_minor bigint,weight_grams int,pilot_only boolean,status text default 'published',published_at timestamptz,updated_at timestamptz);
create table general_catalogue_skus(id uuid primary key,product_id uuid references general_catalogue(id),name text,
 price_minor bigint,inventory int,active boolean default true);
create table general_catalogue_media(product_id uuid,media_id uuid,position int);
create table general_media(id uuid default gen_random_uuid(),draft_id uuid,state text,created_at timestamptz default now());
create table general_reviews(id uuid primary key default gen_random_uuid(),draft_id uuid,review_revision bigint,status text,decided_at timestamptz);
reset search_path;
