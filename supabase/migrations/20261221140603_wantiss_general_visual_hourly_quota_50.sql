-- Owner-authorized 50 requests per account per one-hour window.
-- Preserve existing account, market, publication and service-role checks.
-- Keep the fixed window; denied attempts never increment or extend it.
alter table wantiss_import_private.general_visual_rate
 drop constraint general_visual_rate_requests_check,
 add constraint general_visual_rate_requests_check check(requests between 1 and 50);

create or replace function public.wantiss_general_visual_upload_permit(p_actor uuid,p_market_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_count integer; v_retry integer;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false)
  or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 insert into wantiss_import_private.general_visual_rate(actor,window_start,requests) values(p_actor,now(),1)
 on conflict(actor) do update set window_start=case when general_visual_rate.window_start<=now()-interval '1 hour' then now() else general_visual_rate.window_start end,
 requests=case when general_visual_rate.window_start<=now()-interval '1 hour' then 1 else general_visual_rate.requests+1 end
 where general_visual_rate.window_start<=now()-interval '1 hour' or general_visual_rate.requests<50 returning requests into v_count;
 if v_count is null then
  select greatest(1,least(3600,ceil(extract(epoch from (window_start+interval '1 hour'-clock_timestamp())))::integer))
   into v_retry from wantiss_import_private.general_visual_rate where actor=p_actor;
  raise exception 'GENERAL_VISUAL_RATE_LIMIT' using detail=v_retry::text;
 end if;
 return true;
end $$;

create or replace function public.wantiss_general_visual_batch(p_actor uuid,p_market_id uuid,p_product_id uuid,p_media_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_count integer; v_retry integer; source jsonb;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false) then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
 select jsonb_build_object('id',m.id,'path',m.object_path,'sha256',m.sha256,'indexed',f.media_id is not null) into source
 from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id
 left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
 where a.product_id=p_product_id and m.id=p_media_id and m.state='ready';
 if source is null then raise exception 'GENERAL_VISUAL_SOURCE_UNAVAILABLE' using errcode='42501';end if;
 insert into wantiss_import_private.general_visual_rate(actor,window_start,requests) values(p_actor,now(),1)
 on conflict(actor) do update set window_start=case when general_visual_rate.window_start<=now()-interval '1 hour' then now() else general_visual_rate.window_start end,
 requests=case when general_visual_rate.window_start<=now()-interval '1 hour' then 1 else general_visual_rate.requests+1 end
 where general_visual_rate.window_start<=now()-interval '1 hour' or general_visual_rate.requests<50 returning requests into v_count;
 if v_count is null then
  select greatest(1,least(3600,ceil(extract(epoch from (window_start+interval '1 hour'-clock_timestamp())))::integer))
   into v_retry from wantiss_import_private.general_visual_rate where actor=p_actor;
  raise exception 'GENERAL_VISUAL_RATE_LIMIT' using detail=v_retry::text;
 end if;
 return jsonb_build_object('source',source,'candidates',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select m.id,m.object_path path,m.sha256 from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id
 join wantiss_import_private.general_catalogue c on c.id=a.product_id
 left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
 where f.media_id is null and m.state='ready' and c.id<>p_product_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,p_actor)
 order by a.position,c.published_at desc,m.id limit 4)x),'[]'::jsonb));
end $$;
