-- Validate actor and market, consume the shared rate allowance before image decoding.
create function public.wantiss_general_visual_upload_permit(p_actor uuid,p_market_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false)
  or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 insert into wantiss_import_private.general_visual_rate(actor,window_start,requests) values(p_actor,now(),1)
 on conflict(actor) do update set window_start=case when general_visual_rate.window_start<=now()-interval '1 hour' then now() else general_visual_rate.window_start end,
 requests=case when general_visual_rate.window_start<=now()-interval '1 hour' then 1 else general_visual_rate.requests+1 end
 where general_visual_rate.window_start<=now()-interval '1 hour' or general_visual_rate.requests<12 returning requests into v_count;
 if v_count is null then raise exception 'GENERAL_VISUAL_RATE_LIMIT';end if;
 return true;
end $$;
revoke all on function public.wantiss_general_visual_upload_permit(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_visual_upload_permit(uuid,uuid) to service_role;

create or replace function public.wantiss_general_visual_query(p_actor uuid,p_market_id uuid,p_fingerprint text,p_red integer,p_green integer,p_blue integer,p_product_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false)
   or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 if p_fingerprint is null or p_fingerprint !~ '^[01]{64}$' or p_red is null or p_green is null or p_blue is null
    or p_red not between 0 and 255 or p_green not between 0 and 255 or p_blue not between 0 and 255
 then raise exception 'GENERAL_VISUAL_INVALID'; end if;
 if p_product_id is not null then
  perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);

 end if;
 with visible as materialized (
   select c.id from wantiss_import_private.general_catalogue c where c.status='published'
    and c.id is distinct from p_product_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,p_actor)
 ), assets as materialized (
   select a.product_id,m.id,f.fingerprint,f.red,f.green,f.blue
    from visible v join wantiss_import_private.general_catalogue_media a on a.product_id=v.id
    join wantiss_import_private.general_media m on m.id=a.media_id and m.state='ready'
    left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
 ), ranked as (
  select product_id,min(bit_count(fingerprint # p_fingerprint::bit(64))*4+
    (abs(red-p_red)+abs(green-p_green)+abs(blue-p_blue))/8) distance
  from assets where fingerprint is not null group by product_id
  having min(bit_count(fingerprint # p_fingerprint::bit(64))*4+(abs(red-p_red)+abs(green-p_green)+abs(blue-p_blue))/8)<=120
  order by distance,product_id limit 30
 )
 select jsonb_build_object('product_ids',coalesce((select jsonb_agg(product_id order by distance,product_id) from ranked),'[]'::jsonb),
 'index_pending',exists(select 1 from assets where fingerprint is null)) into result;
 return result;
end $$;

