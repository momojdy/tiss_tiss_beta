alter table wantiss_import_private.general_media add source_url text,add actor_id uuid,
 add operation_key uuid,add sha256 text,add bytes integer,add width integer,add height integer;
alter table wantiss_import_private.general_catalogue_pilot_grants add public_catalogue boolean default false;
create function wantiss_import_private.merchant_manager_allowed(uuid,uuid) returns boolean language sql as $$select wantiss_import_private.general_member($2,$1)$$;
create table wantiss_import_private.merchant_manager_sources(draft_id uuid,business_id uuid,apify_snapshot jsonb);
create function wantiss_import_private.general_pilot_gallery_allowed(uuid,uuid,uuid) returns boolean language sql as $$select false$$;
