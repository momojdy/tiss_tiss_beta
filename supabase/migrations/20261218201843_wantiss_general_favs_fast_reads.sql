-- Batch the canonical catalogue authorization by business/market rather than repeating
-- owner, pilot, delivery and actor checks for every listing. No persisted visibility cache.
create function wantiss_import_private.general_visible_catalogue_ids(p_market uuid,p_actor uuid,p_ids uuid[] default null,p_business uuid default null)
returns table(id uuid) language sql stable set search_path='' as $$
 with candidates as materialized (
  select c.id,c.business_id,c.market_id,c.draft_id,c.currency,c.pilot_only,c.approved_review_id,
   p.product_id public_id,p.browse_without_delivery
  from wantiss_import_private.general_catalogue c
  left join wantiss_import_private.general_publications p on p.product_id=c.id and p.market_id=p_market
  where c.status='published' and (p_ids is null or c.id=any(p_ids)) and (p_business is null or c.business_id=p_business)
  and (c.market_id=p_market or (p_actor is not null and exists(
   select 1 from wantiss_import_private.general_listing_markets lm where lm.draft_id=c.draft_id and lm.market_id=p_market)))
 ), eligible_businesses as materialized (
  select b.id,settings.catalogue_enabled,
   case when x.has_pilot then wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor) else false end as pilot_browse,
   case when x.needs_direct then exists(select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=b.id and g.market_id=p_market and g.capability='publish'
    and wantiss_import_private.catalogue_pilot_can_publish_directly(b.id,p_market,g.user_id)) else false end as direct_publish
  from (select business_id,bool_or(pilot_only) has_pilot,
   bool_or(pilot_only and market_id<>p_market and public_id is null) needs_direct from candidates group by business_id) x
  join public.businesses b on b.id=x.business_id
  join public.wantiss_shopping_markets m on m.market_id=p_market and m.is_listed
  join wantiss_import_private.settings settings on settings.singleton
  where b.verification<>'restricted'
  and exists(select 1 from public.business_features f where f.business_id=b.id and f.feature='general' and f.status='active')
  and exists(select 1 from public.business_members bm where bm.business_id=b.id and bm.role='owner')
  and not exists(select 1 from public.business_members bm where bm.business_id=b.id and bm.role='owner' and not wantiss_import_private.account_allowed(bm.user_id))
 ), rates as materialized (
  select c.business_id,c.currency,wantiss_import_private.general_has_delivery_rate(c.business_id,p_market,c.currency) available
  from (select distinct business_id,currency from candidates where market_id<>p_market) c
 ), actor as materialized (select p_actor is not null and wantiss_import_private.account_allowed(p_actor) allowed)
 select c.id from candidates c join eligible_businesses b on b.id=c.business_id cross join actor a
 left join rates r on r.business_id=c.business_id and r.currency=c.currency
 where (c.market_id=p_market or (
  (r.available or (c.pilot_only and c.browse_without_delivery))
  and (not c.pilot_only or c.public_id is not null or exists(
   select 1 from wantiss_import_private.general_reviews rev where rev.id=c.approved_review_id and rev.draft_id=c.draft_id and rev.status='approved')
   or b.direct_publish)
 ))
 and case when c.pilot_only then b.pilot_browse or (c.public_id is not null and a.allowed) else b.catalogue_enabled end
$$;
revoke all on function wantiss_import_private.general_visible_catalogue_ids(uuid,uuid,uuid[],uuid) from public,anon,authenticated,service_role;

-- One canonical rule is kept for point and batch authorization.
create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from wantiss_import_private.general_visible_catalogue_ids(p_market,p_actor,array[p_product],null))
$$;

create or replace function wantiss_import_private.general_favs_sources(m uuid,u uuid)
returns table(id uuid,business_id uuid,author_id uuid,author_key text,author_name text,avatar_url text,kind text,layout text,caption text,product_ids uuid[],published_at timestamptz,seasonal boolean,teaser boolean,authored boolean,category text,live_url text)
language sql stable set search_path='' as $$
 with visible as materialized (select id from wantiss_import_private.general_visible_catalogue_ids(m,u,null,null))
 select c.id,c.business_id,null::uuid,'shop:'||c.business_id,b.name,b.logo_url,'merchant','portrait',
  c.title,array[c.id],coalesce(p.published_at,c.published_at),false,false,false,c.category,null::text
 from wantiss_import_private.general_catalogue c join visible v on v.id=c.id join public.businesses b on b.id=c.business_id
 left join wantiss_import_private.general_publications p on p.product_id=c.id and p.market_id=m
 where c.status='published' and (p.product_id is not null or c.market_id=m) and c.published_at is not null

 and not exists(select 1 from wantiss_import_private.general_favs_suppressed s where s.market_id=m and s.post_id=c.id)
 union all
 select x.id,x.business_id,x.author_id,case when x.kind='merchant' then 'shop:'||x.business_id else 'member:'||x.author_id end,
  case when x.kind='merchant' then b.name else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end,
  case when x.kind='merchant' then b.logo_url else pr.avatar_url end,x.kind,x.layout,x.caption,x.product_ids,
  coalesce(x.moderated_at,x.created_at),x.seasonal,x.teaser,true,c.category,case when x.live_started_at<=now() and x.live_until>now() then x.live_url end
 from wantiss_import_private.general_favs_posts x join public.businesses b on b.id=x.business_id
 left join public.profiles pr on pr.id=x.author_id
 join wantiss_import_private.general_catalogue c on c.id=x.product_ids[1]
 where x.market_id=m and x.state='approved'
 and wantiss_import_private.account_allowed(x.author_id)
 and not wantiss_import_private.general_favs_blocked(u,x.author_id)
 and (x.kind<>'merchant' or wantiss_import_private.general_member(x.business_id,x.author_id))
 and not exists(select 1 from unnest(x.product_ids) pid left join visible v on v.id=pid where v.id is null)
$$;

create or replace function public.wantiss_general_product_cards(p_market_id uuid,p_product_ids uuid[]) returns jsonb
language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,c.title,c.description,c.category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join wantiss_import_private.settings s on s.singleton
 cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,
   'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),p_product_ids,null))
) cards;
$$;


create or replace function public.wantiss_general_shop_discover(
 p_market_id uuid,p_business_id uuid,p_query text default null,p_sort text default 'recommended',
 p_filter text default 'all',p_day date default null,p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 market_zone text;
 today date;
 result jsonb;
 calendar jsonb;
 listing_count bigint;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_business_id is null or p_offset is null or p_offset not between 0 and 100000
  or p_sort is null or p_sort not in ('recommended','newest','priceLow','priceHigh')
  or p_filter is null or p_filter not in ('all','deals','new') or length(p_query)>120 then
  raise exception 'GENERAL_INVALID_SHOP_REQUEST' using errcode='22023';
 end if;
 select case m.country_code when 'HT' then 'America/Port-au-Prince' when 'DO' then 'America/Santo_Domingo'
   when 'US' then 'America/New_York' when 'CA' then 'America/Toronto' when 'PH' then 'Asia/Manila' else 'UTC' end
 into market_zone from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed;
 if not found then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023'; end if;
 today:=(now() at time zone market_zone)::date;
 if p_day is not null and p_day not between today-30 and today then
  raise exception 'GENERAL_INVALID_DAY' using errcode='22023';
 end if;

 with visible as materialized (
  select c.*,b.name as merchant_name,s.general_commission_bps
  from wantiss_import_private.general_catalogue c
  join public.businesses b on b.id=c.business_id
  cross join wantiss_import_private.settings s
  where s.singleton and c.business_id=p_business_id and c.status='published'
  and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets lm
    where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,actor,null,p_business_id))
 ), day_counts as (
  select (v.first_published_at at time zone market_zone)::date as arrival_date,count(*) as total
  from visible v where p_offset=0 and v.first_published_at>=now()-interval '30 days'
  group by 1
 ), candidates as (
  select v.*,case when p_sort in ('priceLow','priceHigh') or p_filter='deals' then
   (select min(k.price_minor-coalesce((wantiss_import_private.general_price(v.id,k.price_minor,v.general_commission_bps)->>'discount')::bigint,0))
    from wantiss_import_private.general_buyer_skus k where k.product_id=v.id and k.active) end as ranked_price
  from visible v
  where (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',v.title,v.category,v.merchant_name)))>0)
   and (p_filter<>'new' or v.first_published_at>=now()-interval '30 days')
   and (p_day is null or (v.first_published_at at time zone market_zone)::date=p_day
     and v.first_published_at>=now()-interval '30 days')
 ), ranked as (
  select v.* from candidates v where p_filter<>'deals' or v.compare_at_minor>v.ranked_price
  order by case when p_sort in ('priceLow','priceHigh') then v.currency end,
   case when p_sort='priceLow' then v.ranked_price end,
   case when p_sort='priceHigh' then v.ranked_price end desc,
   case when p_sort='newest' or p_day is not null then v.first_published_at else v.published_at end desc,v.id
  offset p_offset limit 30
 ), paginated as (
  select v.id,v.business_id,v.merchant_name,v.title,v.description,v.category,v.currency,p.price_minor,v.compare_at_minor,v.published_at,v.first_published_at,v.weight_grams,
   v.first_published_at>=now()-interval '30 days' is_new,p.skus
  from ranked v cross join lateral (
   select min(k.price_minor-d.discount) price_minor,
    jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-d.discount,
      'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) skus
   from wantiss_import_private.general_buyer_skus k cross join lateral (
    select coalesce((wantiss_import_private.general_price(v.id,k.price_minor,v.general_commission_bps)->>'discount')::bigint,0) discount
   ) d where k.product_id=v.id and k.active
  ) p
 )
 select coalesce((select jsonb_agg(to_jsonb(p) order by case when p_sort in ('priceLow','priceHigh') then p.currency end,
     case when p_sort='priceLow' then p.price_minor end, case when p_sort='priceHigh' then p.price_minor end desc,
     case when p_sort='newest' or p_day is not null then p.first_published_at else p.published_at end desc,p.id) from paginated p),'[]'::jsonb),
  (select jsonb_agg(jsonb_build_object('day',today-d.n,'count',coalesce(dc.total,0)) order by d.n)
   from generate_series(0,30) d(n) left join day_counts dc on dc.arrival_date=today-d.n where p_offset=0),
  (select count(*) from visible)
 into result,calendar,listing_count;
 return jsonb_build_object('products',result,'days',calendar,'shop_count',listing_count);
end $$;


create or replace function public.wantiss_general_shop_directory(m uuid,p_tab text,p_query text default '',p_category text default null,p_status text default 'all',p_sort text default 'recent',p_seasonal boolean default false,p_delivery boolean default false,p_offset integer default 0,p_related uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); result jsonb; product_ids uuid[]; addr public.user_addresses%rowtype; market_country text;
begin
 select country_code into market_country from public.wantiss_shopping_markets where market_id=m and is_listed;
 if not found or p_tab is null or p_tab not in ('following','recommended','frequent','purchased','delivery')
 or p_status is null or p_status not in ('all','new','offers','live','special','new_today','unavailable','frequent_orders')
 or p_sort is null or p_sort not in ('recent','oldest','popular','activity')
 or p_offset is null or p_offset not between 0 and 50000 or length(coalesce(p_query,''))>120 or length(coalesce(p_category,''))>250 then
 raise exception 'GENERAL_INVALID_SHOP_DIRECTORY';
 end if;
 select a.* into addr from public.user_addresses a where a.user_id=u and wantiss_import_private.country_matches(market_country,a.country)
 and nullif(btrim(a.department),'') is not null and nullif(btrim(a.city),'') is not null
 order by a.is_default desc,a.created_at desc,a.id limit 1;
 with source as materialized (select * from wantiss_import_private.general_favs_sources(m,u) where kind='merchant'),
 catalogue as materialized (
 select s.business_id,s.id,s.category,s.published_at,c.currency,c.title,
 exists(select 1 from wantiss_import_private.general_product_promotions p where p.product_id=s.id and p.enabled and p.starts_at<=now() and p.ends_at>now()) or coalesce(c.compare_at_minor>c.price_minor,false) as offer
 from source s join wantiss_import_private.general_catalogue c on c.id=s.id where not s.authored
 ), aggregate_products as (
 select c.business_id,array_agg(c.id order by c.published_at desc,c.id) as ids,array_agg(distinct c.category order by c.category) filter(where nullif(btrim(c.category),'') is not null) as categories,
 max(c.published_at) as activity,count(*) filter(where c.published_at>=now()-interval '30 days') as new_count,count(*) filter(where c.published_at>=now()-interval '24 hours') as today_count,bool_or(c.offer) as offer,
 bool_or(strpos(lower(c.title),lower(btrim(coalesce(p_query,''))))>0) as product_match
 from catalogue c group by c.business_id
 ), following as materialized (
 select s.business_id,s.created_at from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u
 ), universe as (
 select business_id from aggregate_products union select business_id from following
 union select o.business_id from wantiss_import_private.general_orders o where o.market_id=m and o.customer_id=u and o.state='delivered' and o.payment_state='paid'
 ), shop_rows as materialized (
 select b.id business_id,b.name,b.logo_url,ap.ids[1:4] product_ids,coalesce(ap.categories,array[]::text[]) categories,
 ap.ids is not null as available,f.created_at followed_at,coalesce(ap.new_count,0) new_count,coalesce(ap.today_count,0) today_count,coalesce(ap.offer,false) offer,
 coalesce((select max(s.published_at) from source s where s.business_id=b.id),ap.activity) as activity,
 exists(select 1 from source s where s.business_id=b.id and s.seasonal) seasonal,
 exists(select 1 from source s where s.business_id=b.id and s.live_url is not null) live,
 f.created_at is not null and exists(select 1 from wantiss_import_private.general_favs_preferences s where s.market_id=m and s.user_id=u and s.kind='special' and s.target='shop:'||b.id) special,
 (select count(*) from wantiss_import_private.general_followed_shops s where s.market_id=m and s.business_id=b.id) followers,
 (select count(*) from wantiss_import_private.general_favs_visits v where v.market_id=m and v.user_id=u and v.business_id=b.id and v.visit_day>=current_date-30) visits,
 (select count(*) from wantiss_import_private.general_orders o where o.market_id=m and o.customer_id=u and o.business_id=b.id and o.state='delivered' and o.payment_state='paid') purchases,
 addr.id is not null and exists(select 1 from wantiss_import_private.general_delivery_areas a where a.market_id=m and a.business_id=b.id and a.enabled and a.department=lower(btrim(addr.department)) and a.city=lower(btrim(addr.city)) and exists(select 1 from catalogue c where c.business_id=b.id and c.currency=a.currency)) deliverable,
 strpos(lower(b.name),lower(btrim(coalesce(p_query,''))))>0 or coalesce(ap.product_match,false) matches
 from universe x join public.businesses b on b.id=x.business_id left join aggregate_products ap on ap.business_id=b.id left join following f on f.business_id=b.id
 ), tab_rows as materialized (
 select r.* from shop_rows r where case p_tab
 when 'following' then r.followed_at is not null
 when 'recommended' then r.available and r.followed_at is null and not coalesce(wantiss_import_private.general_member(r.business_id,u),false)
 when 'frequent' then r.available and r.visits>=2
 when 'purchased' then r.purchases>0
 when 'delivery' then r.available and r.deliverable
 else false end
 and (p_related is null or (r.business_id<>p_related and r.categories && coalesce((select z.categories from shop_rows z where z.business_id=p_related and z.available),array[]::text[])))
 ), filtered as (
 select r.* from tab_rows r where r.matches
 and (p_category is null or p_category=any(r.categories))
 and (not coalesce(p_seasonal,false) or r.seasonal) and (not coalesce(p_delivery,false) or r.deliverable)
 and case p_status when 'new' then r.new_count>0 when 'new_today' then r.today_count>0 when 'unavailable' then not r.available when 'frequent_orders' then r.purchases>=2 when 'offers' then r.offer when 'live' then r.live when 'special' then r.special else true end
 ), page as (
 select r.*,row_number() over(order by
 case when p_sort='oldest' then r.followed_at end asc nulls last,
 case when p_sort='popular' then r.followers end desc nulls last,
 case when p_sort='activity' or p_tab<>'following' then r.activity end desc nulls last,
 case when p_sort='recent' then r.followed_at end desc nulls last,
 r.activity desc nulls last,r.business_id) as position
 from filtered r
 )
 select jsonb_build_object('shops',coalesce((select jsonb_agg(to_jsonb(p)-'position'-'matches' order by p.position) from page p where p.position>p_offset and p.position<=p_offset+20),'[]'::jsonb),
 'total',(select count(*) from filtered),'following_count',(select count(*) from following),
 'categories',coalesce((select jsonb_agg(c order by c) from (select distinct unnest(r.categories) c from tab_rows r) z),'[]'::jsonb),
 'status_counts',(select jsonb_build_object('all',count(*),'new',count(*) filter(where new_count>0),'new_today',count(*) filter(where today_count>0),'unavailable',count(*) filter(where not available),'offers',count(*) filter(where offer),'live',count(*) filter(where live),'special',count(*) filter(where special),'frequent_orders',count(*) filter(where purchases>=2)) from tab_rows),
 'has_address',addr.id is not null) into result;
 select array_agg(distinct (p.id)::uuid) into product_ids
 from jsonb_array_elements(result->'shops') s cross join lateral jsonb_array_elements_text(coalesce(nullif(s->'product_ids','null'::jsonb),'[]'::jsonb)) p(id);
 return result||jsonb_build_object('cards',case when cardinality(product_ids)>0 then public.wantiss_general_product_cards(m,product_ids) else '[]'::jsonb end);
end $$;


-- Batched signed-media path selection, for the service-authenticated edge function only.
create function public.wantiss_general_buyer_preview_media(p_actor uuid,p_market_id uuid,p_product_ids uuid[],p_max_photos integer)
returns table(product_id uuid,id uuid,path text,width integer,height integer,photo_position integer)
language sql stable security definer set search_path='' as $$
 select v.id,media.id,media.object_path,media.width,media.height,media.position
 from wantiss_import_private.general_visible_catalogue_ids(p_market_id,p_actor,p_product_ids,null) v
 cross join lateral (
  select m.id,m.object_path,m.width,m.height,a.position
  from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id
  where a.product_id=v.id and m.state='ready' order by a.position,a.media_id
  limit case when p_max_photos between 1 and 2 then p_max_photos else 0 end
 ) media
 where cardinality(p_product_ids) between 1 and 30 and p_max_photos between 1 and 2 and wantiss_import_private.account_allowed(p_actor)
$$;
revoke all on function public.wantiss_general_buyer_preview_media(uuid,uuid,uuid[],integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_buyer_preview_media(uuid,uuid,uuid[],integer) to service_role;
