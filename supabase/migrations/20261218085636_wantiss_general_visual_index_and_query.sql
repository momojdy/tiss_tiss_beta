-- Nonfinancial catalogue search. Worker credentials are generated in Vault, never returned to a client.
create table wantiss_import_private.general_visual_index_attempts (
 media_id uuid primary key references wantiss_import_private.general_media(id) on delete cascade,
 sha256 text not null,
 lease_until timestamptz not null,
 attempts integer not null default 1 check(attempts>0),
 lease_id uuid not null
);
alter table wantiss_import_private.general_visual_index_attempts enable row level security;
revoke all on wantiss_import_private.general_visual_index_attempts from public,anon,authenticated,service_role;

create function public.wantiss_general_visual_claim(p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; v_lease uuid:=gen_random_uuid();
begin
 if p_token is null or length(p_token)<>64 or not exists(select 1 from vault.decrypted_secrets where name='general_visual_worker_token' and decrypted_secret=p_token) then
  raise exception 'GENERAL_VISUAL_WORKER_DENIED' using errcode='42501';
 end if;
 -- Distinct media, published listings only, stale/failed work is retried after the lease/backoff.
 with pending as (
  select m.id,m.object_path,m.sha256
  from wantiss_import_private.general_media m
  left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
  left join wantiss_import_private.general_visual_index_attempts r on r.media_id=m.id
  where m.state='ready' and f.media_id is null
    and (r.media_id is null or r.sha256<>m.sha256 or r.lease_until<=now())
    and exists(select 1 from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_catalogue c on c.id=a.product_id
      where a.media_id=m.id and c.status='published')
  order by r.lease_until nulls first,m.id limit 6
  for update of m skip locked
 ), claimed as (
  insert into wantiss_import_private.general_visual_index_attempts(media_id,sha256,lease_until,lease_id)
  select id,sha256,now()+interval '5 minutes',v_lease from pending
  on conflict(media_id) do update set sha256=excluded.sha256,lease_until=excluded.lease_until,lease_id=v_lease,
    attempts=case when general_visual_index_attempts.sha256=excluded.sha256 then general_visual_index_attempts.attempts+1 else 1 end
  where general_visual_index_attempts.sha256<>excluded.sha256 or general_visual_index_attempts.lease_until<=now()
  returning media_id,sha256,lease_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'path',p.object_path,'sha256',p.sha256,'lease_id',c.lease_id)),'[]')
 into result from pending p join claimed c on c.media_id=p.id and c.sha256=p.sha256;
 return result;
end $$;

create function public.wantiss_general_visual_finish(p_media_id uuid,p_hash text,p_lease_id uuid,p_success boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_success and exists(select 1 from wantiss_import_private.general_visual_fingerprints where media_id=p_media_id and sha256=p_hash) then
  delete from wantiss_import_private.general_visual_index_attempts where media_id=p_media_id and sha256=p_hash and lease_id=p_lease_id;
 else
  update wantiss_import_private.general_visual_index_attempts
  set lease_until=now()+least(1440,5*power(2,least(attempts,8)))::integer*interval '1 minute'
  where media_id=p_media_id and sha256=p_hash and lease_id=p_lease_id;
 end if;
end $$;

-- Results are ranked by actual image pixels, and rechecked against the signed-in buyer's market.
-- One best matching photo per product, stable tie order, no source listing duplicates.
create function public.wantiss_general_visual_query(p_actor uuid,p_market_id uuid,p_fingerprint text,p_red integer,p_green integer,p_blue integer,p_product_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count integer; result jsonb;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false)
   or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 if p_fingerprint is null or p_fingerprint !~ '^[01]{64}$' or p_red is null or p_green is null or p_blue is null
    or p_red not between 0 and 255 or p_green not between 0 and 255 or p_blue not between 0 and 255
 then raise exception 'GENERAL_VISUAL_INVALID'; end if;
 if p_product_id is not null then
  perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
 else
  insert into wantiss_import_private.general_visual_rate(actor,window_start,requests) values(p_actor,now(),1)
  on conflict(actor) do update set window_start=case when general_visual_rate.window_start<=now()-interval '1 hour' then now() else general_visual_rate.window_start end,
  requests=case when general_visual_rate.window_start<=now()-interval '1 hour' then 1 else general_visual_rate.requests+1 end
  where general_visual_rate.window_start<=now()-interval '1 hour' or general_visual_rate.requests<12 returning requests into v_count;
  if v_count is null then raise exception 'GENERAL_VISUAL_RATE_LIMIT'; end if;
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

create function public.wantiss_general_visual_source_results(p_actor uuid,p_market_id uuid,p_product_id uuid,p_media_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare f wantiss_import_private.general_visual_fingerprints%rowtype;
begin
 perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
 select x.* into f from wantiss_import_private.general_visual_fingerprints x
 join wantiss_import_private.general_media m on m.id=x.media_id and m.sha256=x.sha256 and m.state='ready'
 join wantiss_import_private.general_catalogue_media a on a.media_id=m.id
 where a.product_id=p_product_id and m.id=p_media_id;
 if not found then raise exception 'GENERAL_VISUAL_NOT_INDEXED'; end if;
 return public.wantiss_general_visual_query(p_actor,p_market_id,f.fingerprint::text,f.red,f.green,f.blue,p_product_id);
end $$;

revoke all on function public.wantiss_general_visual_claim(text),public.wantiss_general_visual_finish(uuid,text,uuid,boolean),
 public.wantiss_general_visual_query(uuid,uuid,text,integer,integer,integer,uuid),public.wantiss_general_visual_source_results(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_visual_claim(text),public.wantiss_general_visual_finish(uuid,text,uuid,boolean),
 public.wantiss_general_visual_query(uuid,uuid,text,integer,integer,integer,uuid),public.wantiss_general_visual_source_results(uuid,uuid,uuid,uuid) to service_role;

-- New dedicated credential, kept inside Vault; the worker authenticates before it claims work.
do $$ begin
 if not exists(select 1 from vault.secrets where name='general_visual_worker_token') then
  perform vault.create_secret(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),'general_visual_worker_token');
 end if;
end $$;
-- Production project URL is nonsecret; no network call if there's nothing to index.
select cron.schedule('wantiss-general-visual-index','* * * * *',$job$
 select net.http_post(url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/wantiss-general-visual-index',
 headers:=jsonb_build_object('Content-Type','application/json','x-general-index-token',
   (select decrypted_secret from vault.decrypted_secrets where name='general_visual_worker_token')),
 body:='{}'::jsonb,timeout_milliseconds:=50000)
 where exists(select 1 from wantiss_import_private.general_media m
  left join wantiss_import_private.general_visual_fingerprints f on f.media_id=m.id and f.sha256=m.sha256
  left join wantiss_import_private.general_visual_index_attempts r on r.media_id=m.id
  where m.state='ready' and f.media_id is null and (r.media_id is null or r.sha256<>m.sha256 or r.lease_until<=now())
    and exists(select 1 from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_catalogue c on c.id=a.product_id
      where a.media_id=m.id and c.status='published'));
$job$);

create function public.wantiss_general_visual_cover(p_actor uuid,p_market_id uuid,p_product_id uuid) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare media uuid;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false) then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
 select m.id into media from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id and m.state='ready'
 where a.product_id=p_product_id order by a.position,m.id limit 1;
 return media;
end $$;
revoke all on function public.wantiss_general_visual_cover(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_visual_cover(uuid,uuid,uuid) to service_role;
