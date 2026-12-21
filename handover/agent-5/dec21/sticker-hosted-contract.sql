-- Read-only metadata. This probe reads no customer or content rows.
with signatures(signature) as (values
  ('public.wantiss_sticker_catalogue()'),
  ('public.wantiss_admin_publish_sticker_catalogue(uuid,integer)'),
  ('public.wantiss_admin_register_cms_asset(text,text,text,bigint,integer,integer,jsonb)')
)
select signature as item, to_regprocedure(signature) is not null as present from signatures
union all
select 'public.messages.wantiss_sticker_message_guard', exists (
  select 1 from pg_trigger
  where tgrelid = 'public.messages'::regclass and tgname = 'wantiss_sticker_message_guard' and not tgisinternal
)
union all
select 'public.wantiss_cms_assets.wantiss_sticker_asset_guard', exists (
  select 1 from pg_trigger
  where tgrelid = 'public.wantiss_cms_assets'::regclass and tgname = 'wantiss_sticker_asset_guard' and not tgisinternal
)
order by item;
