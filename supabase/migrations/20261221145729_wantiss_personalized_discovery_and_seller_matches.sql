-- Account-scoped product discovery, no raw search terms or new public table.
-- Existing search preference reset/opt-out applies to both discovery feeds.
alter table wantiss_import_private.general_product_detail_views add column last_viewed_at timestamptz;
create or replace function public.wantiss_general_record_product_view(p_market_id uuid,p_product_id uuid) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if p_market_id is null or p_product_id is null then return false; end if;
 if not exists(select 1 from wantiss_import_private.general_visible_catalogue_ids(p_market_id,u,array[p_product_id],null)) then return false; end if;
 if exists(select 1 from wantiss_import_private.general_catalogue c join public.business_members b on b.business_id=c.business_id and b.user_id=u where c.id=p_product_id) then return false; end if;
 insert into wantiss_import_private.general_product_detail_views(market_id,product_id,viewer_id,last_viewed_at)
 values(p_market_id,p_product_id,u,now()) on conflict(market_id,product_id,viewer_id) do update set last_viewed_at=excluded.last_viewed_at
 where coalesce(general_product_detail_views.last_viewed_at,general_product_detail_views.first_viewed_at)<now()-interval '5 minutes';
 return true;
end $$;

create function wantiss_import_private.general_discovery_noise(id uuid, seed uuid) returns double precision
language sql immutable strict set search_path='' as $$
 select ((hashtextextended(id::text||seed::text,19)%1000000+1000000)%1000000)::double precision/1000000
$$;
revoke all on function wantiss_import_private.general_discovery_noise(uuid,uuid) from public,anon,authenticated,service_role;

create function wantiss_import_private.general_discovery_affinity(m uuid,u uuid,anchor timestamptz)
returns table(category text,weight double precision)
language sql stable set search_path='' as $$
 with preference as (
  select greatest(anchor-interval '30 days',coalesce((select p.reset_at from wantiss_search_private.personalization_settings p where p.buyer_id=u and p.market_id=m),'-infinity'::timestamptz)) cutoff
  where not exists(select 1 from wantiss_search_private.personalization_settings p where p.buyer_id=u and p.market_id=m and not p.enabled)
 ), signals as (
  select v.product_id,case when v.last_viewed_at<=anchor then v.last_viewed_at else v.first_viewed_at end at_time,3.0 w
  from wantiss_import_private.general_product_detail_views v where v.viewer_id=u and v.market_id=m
  union all
  select s.product_id,s.created_at,5.0 from wantiss_import_private.general_saved_products s where s.buyer_id=u and s.market_id=m
  union all
  select r.product_id,coalesce(r.clicked_at,x.created_at),case when r.clicked_at is not null then 4.0 else 0.35 end
  from wantiss_search_private.search_sessions x join wantiss_search_private.search_results r on r.session_id=x.id
  where x.buyer_id=u and x.market_id=m and x.created_at<=anchor and x.created_at>=anchor-interval '30 days'
    and x.mode in ('products','browse','deals','content') and (r.clicked_at<=anchor or (r.clicked_at is null and r.ordinal<=3))
 ), per_product as (
  select s.product_id,least(12.0,sum(s.w*greatest(0.1,1-extract(epoch from (anchor-s.at_time))/2592000))) w
  from signals s cross join preference p where s.at_time between p.cutoff and anchor group by s.product_id
 )
 select c.category,sum(p.w)::double precision from per_product p join wantiss_import_private.general_catalogue c on c.id=p.product_id
 where not exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=u)
 group by c.category
$$;
revoke all on function wantiss_import_private.general_discovery_affinity(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- Return an ordered ID snapshot once; cards are authorized again on every page.
create function wantiss_search_private.general_discovery_ids(m uuid,seed uuid,category_id text)
returns uuid[] language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_search_private.search_actor(m); result uuid[];
begin
 if seed is null or (category_id is not null and not exists(
  with recursive lineage as (select id,parent_id,active from wantiss_import_private.general_categories where id=category_id union all select p.id,p.parent_id,p.active from wantiss_import_private.general_categories p join lineage l on p.id=l.parent_id)
  select 1 from lineage where parent_id is null and not exists(select 1 from lineage where not active)
 )) then raise exception 'GENERAL_INVALID_DISCOVERY' using errcode='22023';end if;
 with recursive branch as (
  select id from wantiss_import_private.general_categories where id=category_id
  union all select c.id from wantiss_import_private.general_categories c join branch b on b.id=c.parent_id where c.active
 ), affinity as materialized (select * from wantiss_import_private.general_discovery_affinity(m,u,now())),
 candidates as (
  select c.id,c.first_published_at,coalesce(a.weight/(a.weight+4),0) affinity,
   wantiss_import_private.general_discovery_noise(c.id,seed) noise
  from wantiss_import_private.general_visible_catalogue_ids(m,u,null,null) v join wantiss_import_private.general_catalogue c on c.id=v.id
  left join affinity a on a.category=c.category
  where (category_id is null or c.taxonomy_category_id in (select id from branch))
 ), ranked as (
  select id,case when noise<0.20 then 1 else 0 end lane,
   row_number() over(partition by (noise<0.20) order by
     case when noise>=0.20 then affinity*3+noise+case when first_published_at>=now()-interval '14 days' then 0.12 else 0 end else noise end desc,id) as pos
  from candidates
 )
 select coalesce(array_agg(id order by case when lane=1 then pos*5 else pos+(pos-1)/4 end,id),'{}'::uuid[]) into result from ranked;
 return result;
end $$;
revoke all on function wantiss_search_private.general_discovery_ids(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.general_discovery_ids(uuid,uuid,text) to authenticated;
create function public.wantiss_general_discovery_ids(p_market_id uuid,p_seed uuid,p_category_id text default null) returns uuid[]
language sql stable security invoker set search_path='' as $$
 select wantiss_search_private.general_discovery_ids(p_market_id,p_seed,p_category_id)
$$;
revoke all on function public.wantiss_general_discovery_ids(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_discovery_ids(uuid,uuid,text) to authenticated;

CREATE FUNCTION wantiss_search_private.general_favs_discovery(m uuid,p_offset integer,p_seed uuid,p_anchor timestamptz)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=wantiss_search_private.search_actor(m); result jsonb; f text:='all'; cat text:=null; seller uuid:=null;
begin
 if m is null or f is null or f not in ('all','new','activity','preview','seasonal','category','live','purchased','special','frequent','offers')
 or p_seed is null or p_anchor is null or p_anchor>now()+interval '5 minutes' or p_anchor<now()-interval '1 day' or p_offset is null or p_offset not between 0 and 50000 then raise exception 'GENERAL_INVALID_FEED';end if;
 with source as materialized (select * from wantiss_import_private.general_favs_sources(m,u)),
 affinity as materialized (select * from wantiss_import_private.general_discovery_affinity(m,u,p_anchor)),
 voucher_shops as materialized (select * from wantiss_import_private.general_eligible_merchant_voucher_shops(m,u)),
 auto_order as (
 select id,(row_number() over(partition by business_id order by published_at desc,id)-1)%4 as slot from source where not authored
 ), enriched as (
 select x.*,
  case when x.kind='merchant' then exists(select 1 from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u and s.business_id=x.business_id)
  else exists(select 1 from public.wantiss_follows s where s.follower_id=u and s.followed_id=x.author_id) end as following,
  exists(select 1 from wantiss_import_private.general_favs_preferences s where s.market_id=m and s.user_id=u and s.kind='special' and s.target=x.author_key) as special,
  (exists(select 1 from wantiss_import_private.general_product_promotions p where p.product_id=any(x.product_ids) and p.enabled and p.starts_at<=now() and p.ends_at>now()) or exists(select 1 from wantiss_import_private.general_catalogue c where c.id=any(x.product_ids) and c.compare_at_minor>c.price_minor) or exists(select 1 from wantiss_import_private.general_catalogue c join voucher_shops v on v.business_id=c.business_id and v.currency=c.currency where c.id=any(x.product_ids) and c.business_id=x.business_id)) as offer,
  exists(select 1 from wantiss_import_private.general_catalogue c join voucher_shops v on v.business_id=c.business_id and v.currency=c.currency where c.id=any(x.product_ids) and c.business_id=x.business_id) as voucher_offer,
  wantiss_import_private.general_favs_purchased(u,m,x.product_ids) as purchased,
  (select count(*) from wantiss_import_private.general_favs_visits s where s.market_id=m and s.user_id=u and s.business_id=x.business_id and s.visit_day>=current_date-30)>=2 as frequent
 from source x where (seller is null or x.business_id=seller)
 and not exists(select 1 from wantiss_import_private.general_favs_preferences p where p.market_id=m and p.user_id=u and
 ((p.kind='post' and p.target=x.id::text) or (p.kind='author' and p.target=x.author_key) or (p.kind='collection' and p.target=x.author_key||':'||x.category)))
 ), eligible as (
 select e.* from enriched e where case f
 when 'new' then e.published_at>=now()-interval '30 days'
 when 'activity' then e.authored
 when 'preview' then e.teaser
 when 'seasonal' then e.seasonal
 when 'category' then cat is null or e.category=cat
 when 'live' then e.live_url is not null
 when 'purchased' then e.purchased
 when 'special' then e.following and e.special
 when 'frequent' then e.frequent
 when 'offers' then e.offer
 else true end
 ), ranked as (
 select e.*,
 row_number() over(partition by coalesce(e.business_id::text,e.author_key) order by (e.following and e.special) desc,e.following desc,(coalesce(a.weight/(a.weight+4),0)*2 + wantiss_import_private.general_discovery_noise(e.id,p_seed)) desc,e.id) as shop_round,
 max(case when e.following and e.special then 2 when e.following then 1 else 0 end) over(partition by coalesce(e.business_id::text,e.author_key)) as shop_priority,
 coalesce(a.weight/(a.weight+4),0)*2+wantiss_import_private.general_discovery_noise(e.id,p_seed) as discovery_priority,
 md5(u::text||':'||m::text||':'||coalesce(e.business_id::text,e.author_key)||':'||p_seed::text) as shop_shuffle
 from eligible e left join affinity a on a.category=e.category
 ), page as (
 select r.* from ranked r order by r.shop_round,r.shop_priority desc,r.discovery_priority desc,r.shop_shuffle,r.business_id,r.id offset p_offset limit 20
 ), display as (
 select p.*,case when p.authored then p.layout
   when a.slot=1 and cardinality(r.ids)>=5 then 'mosaic3'
   when a.slot=2 and cardinality(r.ids)>=3 then 'mosaic2'
   when a.slot=3 and cardinality(r.ids)>=2 then 'prices'
   else 'portrait' end as display_layout,
  case when p.authored then p.product_ids else
   p.product_ids||coalesce(r.ids,'{}'::uuid[]) end as display_product_ids
 from page p left join auto_order a on a.id=p.id
 left join lateral (
  select coalesce(array_agg(q.id order by q.sort_key,q.id),'{}'::uuid[]) as ids from (
   select s.id,md5(s.id::text||p.id::text||p_seed::text) as sort_key from source s
   where not p.authored and not s.authored and s.id<>p.id
   and s.business_id=p.business_id and s.category is not distinct from p.category
   and not exists(select 1 from wantiss_import_private.general_favs_preferences h
     where h.market_id=m and h.user_id=u and
     ((h.kind='post' and h.target=s.id::text) or (h.kind='collection' and h.target=s.author_key||':'||s.category)))
   order by sort_key,s.id
   limit case a.slot when 1 then 8 when 2 then 3 when 3 then 5 else 1 end
  )q
 )r on not p.authored
 ), presentation as (
 select d.id,d.display_layout,
  case when d.authored then d.product_ids
   when d.display_layout='portrait' then d.display_product_ids[1:2]
   else d.display_product_ids end as display_product_ids
 from display d
 )
 select jsonb_build_object(
 'posts',coalesce((select jsonb_agg((to_jsonb(p)-'shop_round'-'shop_priority'-'shop_shuffle'-'discovery_priority')||jsonb_build_object(
  'display_layout',d.display_layout,'display_product_ids',d.display_product_ids,
  'views',(select count(*) from wantiss_import_private.general_favs_views v where v.market_id=m and v.post_id=p.id),
  'likes',(select count(*) from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id),
  'own',p.author_id=u,
  'liked',exists(select 1 from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id and v.user_id=u),
  'latest_comment',(select jsonb_build_object('body',v.body,'author',case when v.user_id=u then 'You' else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end)
    from wantiss_import_private.general_favs_comments v left join public.profiles pr on pr.id=v.user_id
    where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id) order by v.created_at desc,v.id desc limit 1),
  'comments',(select count(*) from wantiss_import_private.general_favs_comments v where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id))
 ) order by p.shop_round,p.shop_priority desc,p.discovery_priority desc,p.shop_shuffle,p.business_id,p.id) from page p join presentation d on d.id=p.id),'[]'::jsonb),
 'shops',case when p_offset=0 then coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at desc) from (
  select s.business_id,b.name,b.logo_url,s.created_at,(select x.product_ids[1] from source x where x.business_id=s.business_id order by x.published_at desc,x.id limit 1) product_id,
  (select count(*) from source x where x.business_id=s.business_id and not x.authored and x.published_at>=now()-interval '30 days') new_count,
  exists(select 1 from source x where x.business_id=s.business_id and x.live_url is not null) live,
  -- A shop qualifies when any authorized catalogue product has at least two ready photos.
  exists(select 1 from source x where x.business_id=s.business_id and not x.authored
   and exists(select 1 from wantiss_import_private.general_catalogue_media a
     join wantiss_import_private.general_media gm on gm.id=a.media_id and gm.state='ready'
     where a.product_id=x.id offset 1 limit 1)) photo_motion
  from wantiss_import_private.general_followed_shops s join public.businesses b on b.id=s.business_id
  where s.buyer_id=u and s.market_id=m and exists(select 1 from source x where x.business_id=s.business_id)
 ) z),'[]'::jsonb) else '[]'::jsonb end,
 'categories',case when p_offset=0 then coalesce((select jsonb_agg(t.category order by t.category) from (select distinct category from source)t),'[]'::jsonb) else '[]'::jsonb end,
 'moderator',public.wantiss_has_permission('importer.moderation.review','manage')
 ) into result;
 return result;
end $function$;

revoke all on function wantiss_search_private.general_favs_discovery(uuid,integer,uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.general_favs_discovery(uuid,integer,uuid,timestamptz) to authenticated;
create function public.wantiss_general_favs_discovery(p_market_id uuid,p_offset integer,p_seed uuid,p_anchor timestamptz) returns jsonb
language sql stable security invoker set search_path='' as $$
 select wantiss_search_private.general_favs_discovery(p_market_id,p_offset,p_seed,p_anchor)
$$;
revoke all on function public.wantiss_general_favs_discovery(uuid,integer,uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_favs_discovery(uuid,integer,uuid,timestamptz) to authenticated;

CREATE OR REPLACE FUNCTION public.wantiss_general_visual_query(p_actor uuid, p_market_id uuid, p_fingerprint text, p_red integer, p_green integer, p_blue integer, p_product_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; source_business uuid; source_taxonomy text; source_category text;
begin
 if not coalesce(wantiss_import_private.account_allowed(p_actor),false)
   or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 if p_fingerprint is null or p_fingerprint !~ '^[01]{64}$' or p_red is null or p_green is null or p_blue is null
    or p_red not between 0 and 255 or p_green not between 0 and 255 or p_blue not between 0 and 255
 then raise exception 'GENERAL_VISUAL_INVALID'; end if;
 if p_product_id is not null then
  perform wantiss_import_private.general_engagement_visible(p_actor,p_market_id,p_product_id);
  select business_id,taxonomy_category_id,category into source_business,source_taxonomy,source_category from wantiss_import_private.general_catalogue where id=p_product_id;

 end if;
 with visible as materialized (
   select c.id,c.business_id,c.taxonomy_category_id,c.category from wantiss_import_private.general_visible_catalogue_ids(p_market_id,p_actor,null,null) eligible join wantiss_import_private.general_catalogue c on c.id=eligible.id where c.id is distinct from p_product_id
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

 )
 select jsonb_build_object('product_ids',coalesce((select jsonb_agg(product_id order by category_priority,distance,product_id) from (select r.*,case when source_business is not null and (v.taxonomy_category_id=source_taxonomy or v.category=source_category) then 0 else 1 end category_priority from ranked r join visible v on v.id=r.product_id order by case when source_business is not null and (v.taxonomy_category_id=source_taxonomy or v.category=source_category) then 0 else 1 end,r.distance,r.product_id limit 30) ranked),'[]'::jsonb),
 'other_seller_product_ids',coalesce((select jsonb_agg(product_id order by distance,product_id) from (select r.* from ranked r join visible v on v.id=r.product_id where source_business is not null and v.business_id<>source_business and (v.taxonomy_category_id=source_taxonomy or v.category=source_category) order by r.distance,r.product_id limit 30) alternate),'[]'::jsonb),
 'index_pending',exists(select 1 from assets where fingerprint is null)) into result;
 return result;
end $function$;

-- Preserve all search eligibility and existing ranked-ID snapshots; only relevance Browse changes.
CREATE OR REPLACE FUNCTION wantiss_search_private.market_search_v6(p_market_id uuid, p_query text, p_mode text, p_sort text, p_category text, p_color text, p_stock boolean, p_recent boolean, p_offset integer, p_limit integer, p_deals boolean, p_attributes jsonb, p_min_price bigint, p_max_price bigint, p_currency text, p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=wantiss_search_private.search_actor(p_market_id);
 tokens text[];
 compact_query text;
 session_row wantiss_search_private.search_sessions%rowtype;
 fingerprint text;
 intent text;
 learning boolean:=false;
 cutoff timestamptz;
 ranked_snapshot uuid[];
 result jsonb;
 feedback_reason text;
 price_targets jsonb:='{}'::jsonb;
 bucket integer;

begin
 if u is null or not coalesce(wantiss_import_private.account_allowed(u),false) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_market_id is null or not exists(select 1 from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed)
 or p_query is null or length(btrim(p_query)) not between 1 and 96 or p_query ~ '[[:cntrl:]]'
 or p_mode is null or p_mode not in ('suggestions','products','shops','deals','browse','content')
 or p_sort is null or p_sort not in ('relevance','sales','newest','price_asc','price_desc')
 or p_offset is null or p_offset not between 0 and 10000 or p_limit is null or p_limit not between 1 and 30
 or p_attributes is null or jsonb_typeof(p_attributes)<>'object' or octet_length(p_attributes::text)>2000
 or exists(select 1 from jsonb_each(p_attributes) a where a.key not in ('size','design','material','occasion','style','audience','structure') or jsonb_typeof(a.value)<>'string' or length(a.value#>>'{}')>160)
 or (p_currency is not null and p_currency not in ('USD','HTG','DOP','PHP','CAD'))
 or (p_min_price is not null and (p_min_price<0 or p_min_price>10000000000 or p_currency is null))
 or (p_max_price is not null and (p_max_price<0 or p_max_price>10000000000 or p_currency is null))
 or (p_min_price is not null and p_max_price is not null and p_min_price>p_max_price)
 or (p_sort in ('price_asc','price_desc') and p_currency is null)
 or (p_category is not null and length(p_category)>160) or (p_color is not null and length(p_color)>160)
 then raise exception 'GENERAL_INVALID_MARKET_SEARCH' using errcode='22023'; end if;
 tokens:=array(select distinct regexp_replace(lower(word),'[[:space:][:punct:]]','','g')
  from regexp_split_to_table(btrim(p_query),'[[:space:]]+') word
  where regexp_replace(lower(word),'[[:space:][:punct:]]','','g')<>'');
 compact_query:=regexp_replace(lower(btrim(p_query)),'[[:space:][:punct:]]','','g');
 if cardinality(tokens)>8 then tokens:=array[compact_query]; end if;
 if cardinality(tokens)=0 then
  return jsonb_build_object('suggestions','[]'::jsonb,'products','[]'::jsonb,'categories','[]'::jsonb,'colors','[]'::jsonb,'has_more',false);
 end if;
 -- Explicit filters and sorts retain their exact v5 eligibility and ordering.
 fingerprint:=md5(jsonb_build_array(lower(btrim(p_query)),p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_deals,p_attributes,p_min_price,p_max_price,p_currency,p_limit)::text);
 intent:=md5(lower(btrim(regexp_replace(p_query,'[[:space:]]+',' ','g'))));
 if p_mode='suggestions' then
  return wantiss_search_private.market_search_v5(p_market_id,p_query,p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_offset,p_limit,p_deals,p_attributes,p_min_price,p_max_price,p_currency);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||p_market_id::text,0));
 select coalesce(reset_at,'-infinity') into cutoff from wantiss_search_private.personalization_settings where buyer_id=u and market_id=p_market_id;
 cutoff:=greatest(coalesce(cutoff,'-infinity'),now()-interval '30 days');
 if exists(select 1 from wantiss_search_private.personalization_settings where buyer_id=u and market_id=p_market_id and not enabled) then
  return wantiss_search_private.market_search_v5(p_market_id,p_query,p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_offset,p_limit,p_deals,p_attributes,p_min_price,p_max_price,p_currency);
 end if;
 if p_session_id is not null then
  select * into session_row from wantiss_search_private.search_sessions x
   where x.id=p_session_id and x.buyer_id=u and x.market_id=p_market_id and x.context_hash=fingerprint and x.created_at>now()-interval '1 day' and x.ranked_ids is not null;
  if not found then raise exception 'SEARCH_SESSION_UNAVAILABLE' using errcode='22023';end if;
  ranked_snapshot:=session_row.ranked_ids;
 elsif p_offset<>0 or (select count(*) from wantiss_search_private.search_sessions x where x.buyer_id=u and x.market_id=p_market_id and x.created_at>now()-interval '1 minute')>=30 then
  return wantiss_search_private.market_search_v5(p_market_id,p_query,p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_offset,p_limit,p_deals,p_attributes,p_min_price,p_max_price,p_currency);
 else
  bucket:=((hashtextextended(u::text||p_market_id::text,17)%100+100)%100)::integer;
  insert into wantiss_search_private.search_sessions(buyer_id,market_id,intent_hash,context_hash,mode,sort,treatment)
  values(u,p_market_id,intent,fingerprint,p_mode,p_sort,p_sort='relevance' and bucket<(select active_percent from wantiss_search_private.recommendation_rollout where singleton)) returning * into session_row;
 end if;
 learning:=session_row.treatment and ranked_snapshot is null;
 if learning then
  select f.reason into feedback_reason from wantiss_search_private.search_feedback f
   join wantiss_search_private.search_sessions x on x.id=f.session_id
   where x.buyer_id=u and x.market_id=p_market_id and x.intent_hash=intent and f.created_at>=cutoff and f.rating<=3
   order by f.created_at desc limit 1;
  if feedback_reason='price' then
   select coalesce(jsonb_object_agg(currency,median),'{}'::jsonb) into price_targets from (
    select r.currency,percentile_cont(0.5) within group(order by r.price_minor) median
    from wantiss_search_private.search_results r
    join wantiss_search_private.search_sessions x on x.id=r.session_id join wantiss_search_private.search_feedback f on f.session_id=x.id
    where x.buyer_id=u and x.market_id=p_market_id and x.intent_hash=intent and f.reason='price' and f.rating<=3 and f.created_at>=cutoff and r.first_impression_at is not null
    group by r.currency) t;
  end if;
 end if;
 -- Candidate selection precedes price/SKU hydration. All responses (including
 -- autocomplete and facet names) are restricted by the existing visibility gate.
 result := (
 with candidates as materialized (
  select c.id,c.business_id,c.title,c.category,c.first_published_at,c.currency,c.compare_at_minor,b.name merchant_name,
   greatest(wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query),case when lower(c.title)=lower(btrim(p_query)) then 4
        when position(compact_query in regexp_replace(lower(c.title),'[[:space:][:punct:]]','','g'))=1 then 3
        when position(compact_query in regexp_replace(lower(c.title),'[[:space:][:punct:]]','','g'))>0 then 2
        when position(compact_query in regexp_replace(lower(b.name),'[[:space:][:punct:]]','','g'))>0 then 1 else 0 end) relevance
  from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
  join wantiss_import_private.settings setting on setting.singleton
  where c.status='published'
    and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets m where m.draft_id=c.draft_id and m.market_id=p_market_id))
    and (not exists(select 1 from unnest(tokens) t where position(t in regexp_replace(lower(concat_ws(' ',c.title,c.category,b.name)),'[[:space:][:punct:]]','','g'))=0) or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
    and wantiss_import_private.catalogue_visible(c.id,p_market_id,u)
    -- Campaign-free deals: a current real promotion or catalogue comparison
    -- price, and an active in-stock variant. Never synthesize discounts.
    and ((p_mode<>'deals' and not coalesce(p_deals,false)) or exists (
      select 1 from wantiss_import_private.general_buyer_skus k
      where k.product_id=c.id and k.active and k.stock>0
      and (p_color is null or exists(select 1 from jsonb_each_text(coalesce(k.option_values,'{}'::jsonb)) v where lower(v.key) in ('color','colour','couleur','koulè','颜色','色','cor') and v.value=p_color))
      and (c.compare_at_minor>k.price_minor or coalesce((wantiss_import_private.general_price(c.id,k.price_minor,setting.general_commission_bps)->>'discount')::bigint,0)>0)
    ))
    and (p_mode not in ('browse','content') or exists (
      select 1 from wantiss_import_private.general_catalogue_media a
      join wantiss_import_private.general_media m on m.id=a.media_id and m.state='ready'
      where a.product_id=c.id
    ))
 ), suggestions as (
  select distinct on (lower(term)) term,relevance
  from (
   select left(array_to_string((regexp_split_to_array(btrim(regexp_replace(value,'[[:cntrl:]]',' ','g')),'[[:space:]]+'))[1:8],' '),96) term,v.relevance
   from candidates v cross join lateral(select value from (values(v.title),(v.category),(v.merchant_name)) raw(value) union select l.title from wantiss_import_private.general_product_localizations l join wantiss_import_private.general_catalogue source on source.id=l.product_id where l.product_id=v.id and l.source_title=source.title and l.source_description is not distinct from source.description) q(value)
   where p_mode='suggestions' and value is not null
  ) terms where btrim(term)<>'' and not exists(select 1 from regexp_split_to_table(btrim(p_query),'[[:space:]]+') word where wantiss_import_private.general_search_compact(word)<>'' and position(wantiss_import_private.general_search_compact(word) in wantiss_import_private.general_search_compact(term))=0)
  order by lower(term),relevance desc,term
 ), suggestion_page as (
  select term from suggestions order by (lower(term) like lower(btrim(p_query))||'%') desc,relevance desc,length(term),term limit p_limit
 ), colors as materialized (
  select distinct x.id,v.value color
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  cross join lateral jsonb_each_text(coalesce(k.option_values,'{}'::jsonb)) v
  where p_mode<>'suggestions' and lower(v.key) in ('color','colour','couleur','koulè','颜色','色','cor') and btrim(v.value)<>'' and length(v.value)<=160
 ), variant_inputs as materialized (
  select x.id,k.id sku_id,k.stock,k.option_values,k.price_minor regular_price
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  where p_mode<>'suggestions'
 ), distinct_prices as materialized (
  select distinct id,regular_price from variant_inputs
 ), priced_variants as materialized (
  select d.id,d.regular_price,
   d.regular_price-coalesce((wantiss_import_private.general_price(d.id,d.regular_price,setting.general_commission_bps)->>'discount')::bigint,0) price
  from distinct_prices d join wantiss_import_private.settings setting on setting.singleton
 ), variants as materialized (
  select v.id,v.sku_id,v.stock,v.option_values,v.regular_price,p.price
  from variant_inputs v join priced_variants p on p.id=v.id and p.regular_price=v.regular_price
 ), attributes as materialized (
  select distinct v.id,v.sku_id,lower(a.key) key,a.value
  from variants v cross join lateral jsonb_each_text(coalesce(v.option_values,'{}'::jsonb)) a
  where lower(a.key) in ('size','design','material','occasion','style','audience','structure') and length(btrim(a.value)) between 1 and 160
 ), prices as materialized (
  select id,min(price) price from variants group by id
 ), scoped as materialized (
  select x.*,pr.price from candidates x join prices pr on pr.id=x.id where p_mode<>'suggestions'
   and (p_currency is null or x.currency=p_currency)
   and (p_min_price is null or pr.price>=p_min_price)
   and (p_max_price is null or pr.price<=p_max_price)
   and exists(select 1 from variants v where v.id=x.id
     and (not coalesce(p_stock,false) or v.stock>0)
     and ((p_mode<>'deals' and not coalesce(p_deals,false)) or (v.stock>0 and (x.compare_at_minor>v.regular_price or v.regular_price>v.price)))
     and (p_color is null or exists(select 1 from jsonb_each_text(coalesce(v.option_values,'{}'::jsonb)) color where lower(color.key) in ('color','colour','couleur','koulè','颜色','色','cor') and color.value=p_color))
     and not exists(select 1 from jsonb_each_text(p_attributes) a where not exists(select 1 from attributes av where av.sku_id=v.sku_id and av.key=a.key and av.value=a.value)))
   and (p_category is null or x.category=p_category)
   and (p_color is null or exists(select 1 from colors co where co.id=x.id and co.color=p_color))
   and (not coalesce(p_stock,false) or exists(select 1 from wantiss_import_private.general_buyer_skus k where k.product_id=x.id and k.active and k.stock>0
    and (p_color is null or exists(select 1 from jsonb_each_text(coalesce(k.option_values,'{}'::jsonb)) v where lower(v.key) in ('color','colour','couleur','koulè','颜色','色','cor') and v.value=p_color))))
   and (not coalesce(p_recent,false) or x.first_published_at>=now()-interval '30 days')
 ), sales as (
  select k.product_id,sum(l.quantity) units from scoped x
   join wantiss_import_private.general_catalogue_skus k on k.product_id=x.id
   join wantiss_import_private.general_order_lines l on l.sku_id=k.id
   join wantiss_import_private.general_orders o on o.id=l.order_id
  where p_sort='sales' and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered' and o.delivered_at>=now()-interval '30 days'
  group by k.product_id
 ), personal_events as (
  select c.category,1.0 * exp(-extract(epoch from (now()-v.first_viewed_at))/2592000) weight
   from wantiss_import_private.general_product_detail_views v join wantiss_import_private.general_catalogue c on c.id=v.product_id
   where learning and v.market_id=p_market_id and v.viewer_id=u and v.first_viewed_at>=cutoff
  union all
  select c.category,3.0 * exp(-extract(epoch from (now()-v.created_at))/2592000)
   from wantiss_import_private.general_saved_products v join wantiss_import_private.general_catalogue c on c.id=v.product_id
   where learning and v.market_id=p_market_id and v.buyer_id=u and v.created_at>=cutoff
   and not exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=u)
  union all
  select c.category,5.0 * exp(-extract(epoch from (now()-o.delivered_at))/2592000)
   from wantiss_import_private.general_orders o join wantiss_import_private.general_order_lines l on l.order_id=o.id
   join wantiss_import_private.general_catalogue_skus k on k.id=l.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id
   where learning and o.market_id=p_market_id and o.customer_id=u and o.state='delivered' and o.payment_state='paid' and o.delivered_at>=cutoff
  union all
  select c.category,2.0 * exp(-extract(epoch from (now()-max(r.clicked_at)))/2592000)
   from wantiss_search_private.search_results r join wantiss_search_private.search_sessions x on x.id=r.session_id
   join wantiss_import_private.general_catalogue c on c.id=r.product_id
   where learning and x.buyer_id=u and x.market_id=p_market_id and r.clicked_at>=cutoff
   group by c.category,c.id
 ), affinity as (
  select category,sum(weight) w from personal_events where category is not null group by category
 ), market_saves as (
  select v.product_id,count(*) n from scoped c join wantiss_import_private.general_saved_products v on v.product_id=c.id
   where learning and v.market_id=p_market_id and v.created_at>=now()-interval '30 days'
   and not exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=v.buyer_id)
   group by v.product_id
 ), market_views as (
  select v.product_id,count(*) n from scoped c join wantiss_import_private.general_product_detail_views v on v.product_id=c.id
   where learning and v.market_id=p_market_id and v.first_viewed_at>=now()-interval '30 days' group by v.product_id
 ), sold_buyers as (
  select k.product_id,count(distinct o.customer_id) n from scoped c
   join wantiss_import_private.general_catalogue_skus k on k.product_id=c.id
   join wantiss_import_private.general_order_lines l on l.sku_id=k.id join wantiss_import_private.general_orders o on o.id=l.order_id
   where learning and o.market_id=p_market_id and o.state='delivered' and o.payment_state='paid' and o.delivered_at>=now()-interval '30 days'
   and not exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=o.customer_id)
   group by k.product_id
 ), quality as (
  select r.product_id,count(*) n,sum(r.rating) rating from scoped c join wantiss_import_private.general_customer_reviews r on r.product_id=c.id
   join wantiss_import_private.general_orders o on o.id=r.order_id
   where learning and r.state='approved' and o.state='delivered' and o.payment_state='paid' and o.market_id=p_market_id
   group by r.product_id
 ), browse_affinity as materialized (
  select * from wantiss_import_private.general_discovery_affinity(p_market_id,u,now()) where p_mode='browse' and p_sort='relevance' and ranked_snapshot is null
 ), scored as (
  select x.*,coalesce(s.units,0) units,
   coalesce(ba.weight/(ba.weight+4),0)*2 + wantiss_import_private.general_discovery_noise(x.id,session_row.id) as browse_score,
   case when learning then
    0.50*(x.relevance/4.0)
    +0.20*(0.7*coalesce(a.w/(a.w+5),0.5)+0.3*case when f.buyer_id is not null then 1.0 else 0.5 end)
    +0.15*((coalesce(sb.n,0)*3.0+coalesce(ms.n,0)*1.5+coalesce(mv.n,0)*0.25+5.0)/(coalesce(sb.n,0)*3.0+coalesce(ms.n,0)*1.5+coalesce(mv.n,0)*0.25+10.0))
    +0.10*((coalesce(q.rating,0)+17.5)/(coalesce(q.n,0)+5.0)-1)/4
    +0.05*greatest(0,1-extract(epoch from (now()-x.first_published_at))/2592000)
    +case when feedback_reason='price' and price_targets ? x.currency then 0.08*greatest(0,1-x.price/nullif((price_targets->>x.currency)::numeric,0)) else 0 end
    +case when feedback_reason in ('irrelevant','wrong_category') then 0.08*x.relevance/4.0 else 0 end
    +case when feedback_reason='unavailable' and exists(select 1 from variants v where v.id=x.id and v.stock>0) then 0.08 else 0 end
    else 0 end score,
    -- Stable per-session exploration; no invented popularity.
    case when learning and ((hashtextextended(x.id::text||session_row.id::text,31)%100+100)%100)<10 then 0.03 else 0 end explore
   from scoped x left join sales s on s.product_id=x.id
   left join affinity a on a.category=x.category left join browse_affinity ba on ba.category=x.category
   left join wantiss_import_private.general_followed_shops f on learning and f.buyer_id=u and f.market_id=p_market_id and f.business_id=x.business_id and f.created_at>=cutoff
   left join sold_buyers sb on sb.product_id=x.id left join market_saves ms on ms.product_id=x.id left join market_views mv on mv.product_id=x.id left join quality q on q.product_id=x.id
 ), ranked as (
  select x.*,row_number() over(partition by business_id order by case when p_sort='sales' then units else 0 end desc,
   case when p_sort='newest' then first_published_at end desc,case when p_sort='price_asc' then price end asc,case when p_sort='price_desc' then price end desc,
   score+explore desc,relevance desc,first_published_at desc,id) shop_rank
  from scored x
 ), new_order as (
  select id from ranked where (p_mode<>'shops' or shop_rank=1) and ranked_snapshot is null
  order by case when p_sort='sales' then units else 0 end desc,
   case when p_sort='newest' then first_published_at end desc,case when p_sort='price_asc' then price end asc,case when p_sort='price_desc' then price end desc,
   case when p_mode='browse' and p_sort='relevance' then relevance end desc,
   case when p_mode='browse' and p_sort='relevance' then browse_score else case when learning then score+explore - least(shop_rank-1,10)*case when feedback_reason='variety' then 0.04 else 0.015 end else 0 end end desc,
   relevance desc,first_published_at desc,id limit 10031
 ), snapshot as materialized (
  select coalesce(ranked_snapshot,array(select id from new_order)) ordered
 ), stored as (
  update wantiss_search_private.search_sessions set ranked_ids=(select ordered from snapshot)
   where id=session_row.id and ranked_snapshot is null returning id
 ), page as materialized (
  select item.id,item.ordinal from snapshot cross join lateral unnest(ordered) with ordinality item(id,ordinal)
   join scoped eligible on eligible.id=item.id
   where item.ordinal>p_offset and item.ordinal<=p_offset+p_limit
  order by item.ordinal
 ), ids as (
  select coalesce(array_agg(id order by ordinal),'{}'::uuid[]) product_ids from (select * from page order by ordinal limit p_limit) p
 )
 select jsonb_build_object(
  'suggestions',coalesce((select jsonb_agg(term) from suggestion_page),'[]'::jsonb),
  'products',case when p_mode='suggestions' then '[]'::jsonb else public.wantiss_general_product_cards(p_market_id,(select product_ids from ids)) end,
  'categories',case when p_mode='suggestions' then '[]'::jsonb else coalesce((select jsonb_agg(category order by category) from (select distinct category from candidates where btrim(category)<>'' order by category limit 60) c),'[]'::jsonb) end,
  'colors',coalesce((select jsonb_agg(color order by color) from (select distinct color from colors order by color limit 60) co),'[]'::jsonb),
  'attributes',coalesce((select jsonb_object_agg(key,vals) from (select key,jsonb_agg(value order by value) vals from (select key,value from (select key,value,row_number() over(partition by key order by value) ordinal from (select distinct key,value from attributes) d) q where ordinal<=60) a group by key) q),'{}'::jsonb),
  'price_ranges',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'min',lo,'max',hi) order by currency) from (select c.currency,min(pr.price) lo,max(pr.price) hi from candidates c join prices pr on pr.id=c.id group by c.currency) q),'[]'::jsonb),
  'content',case when p_mode='content' then coalesce((
    select jsonb_object_agg(t.product_id,jsonb_build_object('rating',t.rating,'body',t.body))
    from (
      select distinct on (r.product_id) r.product_id,r.rating,r.body
      from wantiss_import_private.general_customer_reviews r
      join wantiss_import_private.general_orders o on o.id=r.order_id
      where r.product_id in (select unnest(product_ids) from ids) and r.state='approved'
        and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'
      order by r.product_id,r.created_at desc,r.id
    ) t
   ),'{}'::jsonb) else '{}'::jsonb end,
  'metadata',coalesce((select jsonb_object_agg(c.id,jsonb_build_object(
    'units_30d',coalesce((select sum(l.quantity) from wantiss_import_private.general_catalogue_skus k
      join wantiss_import_private.general_order_lines l on l.sku_id=k.id
      join wantiss_import_private.general_orders o on o.id=l.order_id
      where k.product_id=c.id and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered' and o.delivered_at>=now()-interval '30 days'),0),
    'review_count',coalesce(rv.n,0),'rating',rv.rating,
    'photo_count',(select count(*) from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id and m.state='ready' where a.product_id=c.id),
    'recent',coalesce(c.first_published_at>=now()-interval '30 days',false)
   )) from wantiss_import_private.general_catalogue c
   left join lateral (select count(*) n,round(avg(r.rating),1) rating from wantiss_import_private.general_customer_reviews r
    join wantiss_import_private.general_orders o on o.id=r.order_id
    where r.product_id=c.id and r.state='approved' and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered') rv on true
   where c.id in (select unnest(product_ids) from ids)),'{}'::jsonb),
  'has_more',(select cardinality(ordered)>p_offset+p_limit from snapshot),
  'search_session_id',session_row.id
 ));
 -- Record only server-returned cards, never client claims of result IDs.
 insert into wantiss_search_private.search_results(session_id,product_id,ordinal,price_minor,currency)
 select session_row.id,(item->>'id')::uuid,array_position(x.ranked_ids,(item->>'id')::uuid),(item->>'price_minor')::bigint,item->>'currency'
 from jsonb_array_elements(result->'products') item join wantiss_search_private.search_sessions x on x.id=session_row.id
 on conflict(session_id,product_id) do nothing;
 return result;
end $function$;
