-- Pixel-derived fingerprints are service generated only. No uploaded query images or supplier/provider calls.
create table wantiss_import_private.general_visual_fingerprints(
 media_id uuid primary key references wantiss_import_private.general_media(id) on delete cascade,
 sha256 text not null,
 fingerprint bit(64) not null,
 red smallint not null check(red between 0 and 255),
 green smallint not null check(green between 0 and 255),
 blue smallint not null check(blue between 0 and 255),
 indexed_at timestamptz not null default now()
);
create table wantiss_import_private.general_visual_rate(
 actor uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null,
 requests integer not null check(requests between 1 and 20)
);
alter table wantiss_import_private.general_visual_fingerprints enable row level security;
alter table wantiss_import_private.general_visual_rate enable row level security;
revoke all on wantiss_import_private.general_visual_fingerprints,wantiss_import_private.general_visual_rate from public,anon,authenticated,service_role;
create function public.wantiss_general_visual_batch(p_actor uuid,p_market_id uuid,p_product_id uuid,p_media_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_count integer; source jsonb;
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
 requests=case when general_visual_rate.window_start<=now()-interval '1 hour' then 1 else least(20,general_visual_rate.requests+1) end
 where general_visual_rate.window_start<=now()-interval '1 hour' or general_visual_rate.requests<12 returning requests into v_count;
 if v_count is null then raise exception 'GENERAL_VISUAL_RATE_LIMIT'; end if;
 return jsonb_build_object('source',source,'candidates',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select m.id,m.object_path path,m.sha256 from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id
 join wantiss_import_private.general_catalogue c on c.id=a.product_id
 left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
 where f.media_id is null and m.state='ready' and c.id<>p_product_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,p_actor)
 order by a.position,c.published_at desc,m.id limit 4)x),'[]'::jsonb));
end $$;
create function public.wantiss_general_visual_index(p_media_id uuid,p_sha256 text,p_fingerprint text,p_red integer,p_green integer,p_blue integer) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_fingerprint is null or p_fingerprint !~ '^[01]{64}$' or p_red is null or p_green is null or p_blue is null or p_red not between 0 and 255 or p_green not between 0 and 255 or p_blue not between 0 and 255 then raise exception 'GENERAL_VISUAL_INVALID'; end if;
 if not exists(select 1 from wantiss_import_private.general_media m where m.id=p_media_id and m.sha256=p_sha256 and m.state='ready') then return false; end if;
 insert into wantiss_import_private.general_visual_fingerprints(media_id,sha256,fingerprint,red,green,blue) values(p_media_id,p_sha256,p_fingerprint::bit(64),p_red,p_green,p_blue)
 on conflict(media_id) do update set sha256=excluded.sha256,fingerprint=excluded.fingerprint,red=excluded.red,green=excluded.green,blue=excluded.blue,indexed_at=now();
 return true;
end $$;
create function public.wantiss_general_visual_matches(p_actor uuid,p_market_id uuid,p_product_id uuid,p_media_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare source wantiss_import_private.general_visual_fingerprints%rowtype;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false) then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
 select f.* into source from wantiss_import_private.general_visual_fingerprints f join wantiss_import_private.general_media m on m.id=f.media_id and m.sha256=f.sha256 join wantiss_import_private.general_catalogue_media a on a.media_id=m.id where a.product_id=p_product_id and m.id=p_media_id and m.state='ready';
 if not found then raise exception 'GENERAL_VISUAL_NOT_INDEXED'; end if;
 return coalesce((select jsonb_agg(x.product_id order by x.distance,x.product_id) from (
 select a.product_id,min(bit_count(f.fingerprint # source.fingerprint)*4+(abs(f.red-source.red)+abs(f.green-source.green)+abs(f.blue-source.blue))/8) distance
 from wantiss_import_private.general_visual_fingerprints f join wantiss_import_private.general_media m on m.id=f.media_id and m.sha256=f.sha256 and m.state='ready' join wantiss_import_private.general_catalogue_media a on a.media_id=m.id
 where a.product_id<>p_product_id and wantiss_import_private.catalogue_visible(a.product_id,p_market_id,p_actor)
 group by a.product_id
 having min(bit_count(f.fingerprint # source.fingerprint)*4+(abs(f.red-source.red)+abs(f.green-source.green)+abs(f.blue-source.blue))/8)<=120
 order by distance,a.product_id limit 30)x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_visual_batch(uuid,uuid,uuid,uuid),public.wantiss_general_visual_index(uuid,text,text,integer,integer,integer),public.wantiss_general_visual_matches(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_visual_batch(uuid,uuid,uuid,uuid),public.wantiss_general_visual_index(uuid,text,text,integer,integer,integer),public.wantiss_general_visual_matches(uuid,uuid,uuid,uuid) to service_role;
