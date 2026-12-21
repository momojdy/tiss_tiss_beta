alter table public.wantiss_shopping_markets add column country_code text default 'US';
alter table wantiss_import_private.general_catalogue add column first_published_at timestamptz default now();
create table wantiss_import_private.general_listing_markets(draft_id uuid,market_id uuid);
create table wantiss_import_private.general_publications(product_id uuid,market_id uuid,browse_without_delivery boolean);
-- Empty synthetic product detail projection isolates the arrival calendar counts.
create function wantiss_import_private.catalogue_discover(uuid,uuid,int,int,text,boolean,timestamptz,timestamptz)
returns jsonb language sql as $$select '[]'::jsonb$$;
create function wantiss_import_private.general_card_engagement(uuid,uuid)
returns table(total int) language sql as $$select 0$$;
create function wantiss_import_private.catalogue_pilot_can_browse(uuid,uuid,uuid) returns boolean language sql as $$select false$$;
create function wantiss_import_private.general_has_delivery_rate(uuid,uuid,text) returns boolean language sql as $$select false$$;
