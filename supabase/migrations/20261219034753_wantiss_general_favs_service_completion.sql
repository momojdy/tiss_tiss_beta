-- Merchant-authored hours and independently verified local delivery performance.
-- No rows are seeded, and no catalogue or payment gate is changed.
create table wantiss_import_private.general_shop_service_profiles(
 business_id uuid not null references public.businesses(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 time_zone text not null,
 hours jsonb not null default '{}'::jsonb check(jsonb_typeof(hours)='object'),
 closed_until timestamptz,
 fast_delivery_minutes integer check(fast_delivery_minutes between 15 and 120),
 updated_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id),
 primary key(business_id,market_id)
);
alter table wantiss_import_private.general_shop_service_profiles enable row level security;
revoke all on wantiss_import_private.general_shop_service_profiles from public,anon,authenticated,service_role;

create function wantiss_import_private.general_service_open_status(p_zone text,p_hours jsonb,p_closed_until timestamptz,p_now timestamptz)
returns text language plpgsql stable set search_path='' as $$
declare local_now timestamp; dow integer; today jsonb; yesterday jsonb; clock_time time;
begin
 if p_closed_until>p_now then return 'temporarily_closed';end if;
 if p_zone is null or p_hours is null then return 'not_configured';end if;
 local_now:=p_now at time zone p_zone;dow:=extract(dow from local_now)::integer;clock_time:=local_now::time;
 today:=p_hours->dow::text;yesterday:=p_hours->((dow+6)%7)::text;
 if today is not null and jsonb_typeof(today)='object' then
  if (today->>'open')::time<(today->>'close')::time and clock_time>=(today->>'open')::time and clock_time<(today->>'close')::time then return 'open';end if;
  if (today->>'open')::time>(today->>'close')::time and clock_time>=(today->>'open')::time then return 'open';end if;
 end if;
 if yesterday is not null and jsonb_typeof(yesterday)='object' and (yesterday->>'open')::time>(yesterday->>'close')::time and clock_time<(yesterday->>'close')::time then return 'open';end if;
 return 'closed';
end $$;
revoke all on function wantiss_import_private.general_service_open_status(text,jsonb,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function public.wantiss_general_shop_service_settings(p_business_id uuid,p_market_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();result jsonb;
begin
 if not coalesce(wantiss_import_private.general_member(p_business_id,u),false) or not coalesce(wantiss_import_private.member_allowed(p_business_id,u,false),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 select jsonb_build_object('time_zone',s.time_zone,'hours',s.hours,'closed_until',s.closed_until,'fast_delivery_minutes',s.fast_delivery_minutes,'status',wantiss_import_private.general_service_open_status(s.time_zone,s.hours,s.closed_until,now()))
 into result from wantiss_import_private.general_shop_service_profiles s where s.business_id=p_business_id and s.market_id=p_market_id;
 return coalesce(result,'null'::jsonb);
end $$;

create function public.wantiss_general_set_shop_service(p_business_id uuid,p_market_id uuid,p_time_zone text,p_hours jsonb,p_closed_until timestamptz,p_fast_delivery_minutes integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); k text; v jsonb;
begin
 if not coalesce(wantiss_import_private.general_member(p_business_id,u),false) or not coalesce(wantiss_import_private.member_allowed(p_business_id,u,false),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) then raise exception 'GENERAL_MARKET_UNAVAILABLE';end if;
 if p_time_zone is null or length(p_time_zone)>100 or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_time_zone) then raise exception 'GENERAL_INVALID_TIME_ZONE';end if;
 if p_hours is null or jsonb_typeof(p_hours)<>'object' or octet_length(p_hours::text)>1024 then raise exception 'GENERAL_INVALID_HOURS';end if;
 for k,v in select key,value from jsonb_each(p_hours) loop
  if k !~ '^[0-6]$' or jsonb_typeof(v)<>'object' or v-'open'-'close'<>'{}'::jsonb or not (v?'open' and v?'close') or coalesce(v->>'open','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(v->>'close','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or v->>'open'=v->>'close' then raise exception 'GENERAL_INVALID_HOURS';end if;
 end loop;
 if p_closed_until is not null and (not isfinite(p_closed_until) or p_closed_until>now()+interval '30 days') then raise exception 'GENERAL_INVALID_CLOSURE';end if;
 if p_fast_delivery_minutes is not null and (p_fast_delivery_minutes not between 15 and 120 or p_hours='{}'::jsonb or not exists(select 1 from wantiss_import_private.general_delivery_areas a where a.business_id=p_business_id and a.market_id=p_market_id and a.enabled)) then raise exception 'GENERAL_INVALID_FAST_DELIVERY';end if;
 insert into wantiss_import_private.general_shop_service_profiles(business_id,market_id,time_zone,hours,closed_until,fast_delivery_minutes,updated_by)
 values(p_business_id,p_market_id,p_time_zone,p_hours,case when p_closed_until>now() then p_closed_until end,p_fast_delivery_minutes,u)
 on conflict(business_id,market_id) do update set time_zone=excluded.time_zone,hours=excluded.hours,closed_until=excluded.closed_until,fast_delivery_minutes=excluded.fast_delivery_minutes,updated_at=now(),updated_by=u;
 return true;
end $$;
revoke all on function public.wantiss_general_shop_service_settings(uuid,uuid),public.wantiss_general_set_shop_service(uuid,uuid,text,jsonb,timestamptz,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_service_settings(uuid,uuid),public.wantiss_general_set_shop_service(uuid,uuid,text,jsonb,timestamptz,integer) to authenticated;

-- Use actual paid delivered records, not a merchant's unverified self-declaration.
-- A currently enabled area/currency needs at least three distinct buyers in 30 days,
-- and every observed paid delivery in that sample must meet the configured maximum.
create index general_recent_delivery_evidence on wantiss_import_private.general_orders(market_id,business_id,delivered_at desc)
 where state='delivered' and payment_state='paid' and fulfillment_method='delivery';
create function wantiss_import_private.general_verified_fast_areas(p_market uuid)
returns table(business_id uuid,currency text,department text,city text,minutes integer)
language sql stable set search_path='' as $$
 select s.business_id,a.currency,a.department,a.city,s.fast_delivery_minutes
 from wantiss_import_private.general_shop_service_profiles s
 join wantiss_import_private.general_delivery_areas a on a.business_id=s.business_id and a.market_id=s.market_id and a.enabled
 join wantiss_import_private.general_orders o on o.business_id=s.business_id and o.market_id=s.market_id and o.currency=a.currency
 and lower(btrim(o.address_snapshot->>'department'))=a.department and lower(btrim(o.address_snapshot->>'city'))=a.city
 where s.market_id=p_market and s.fast_delivery_minutes is not null and o.state='delivered' and o.payment_state='paid' and o.fulfillment_method='delivery'
 and o.delivered_at>=now()-interval '30 days' and o.delivered_at<=now() and o.delivered_at>=o.created_at
 group by s.business_id,a.currency,a.department,a.city,s.fast_delivery_minutes
 having count(distinct o.customer_id)>=3 and bool_and(o.delivered_at-o.created_at<=s.fast_delivery_minutes*interval '1 minute')
$$;
revoke all on function wantiss_import_private.general_verified_fast_areas(uuid) from public,anon,authenticated,service_role;

create or replace function public.wantiss_general_product_cards(p_market_id uuid,p_product_ids uuid[]) returns jsonb
language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,c.title,c.description,c.category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus,
  coalesce((select sum(l.quantity) from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_order_lines l on l.sku_id=k.id join wantiss_import_private.general_orders o on o.id=l.order_id and o.market_id=p_market_id and o.state='delivered' and o.payment_state='paid' where k.product_id=c.id),0) as delivered_units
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




-- Discover only campaigns that can actually be quoted by this buyer and market.
create function wantiss_import_private.general_eligible_merchant_voucher_shops(p_market uuid,p_actor uuid)
returns table(business_id uuid,currency text)
language sql stable set search_path='' as $$
 select distinct v.business_id,v.currency from wantiss_import_private.general_voucher_drafts v
 where v.market_id=p_market and v.funding='merchant' and v.state='active' and v.starts_at<=now() and v.ends_at>now()
 and exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_voucher_checkout_enabled)
 and exists(select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market and checkout_ready)
 and (select count(*) from wantiss_import_private.general_voucher_redemptions r join wantiss_import_private.general_checkout_parents cp on cp.id=r.parent_id where r.voucher_id=v.id and cp.cancelled_at is null)<v.redemption_limit
 and (select count(*) from wantiss_import_private.general_voucher_redemptions r join wantiss_import_private.general_checkout_parents cp on cp.id=r.parent_id where r.voucher_id=v.id and r.buyer_id=p_actor and cp.cancelled_at is null)<v.per_buyer_limit
$$;
revoke all on function wantiss_import_private.general_eligible_merchant_voucher_shops(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.wantiss_general_shop_directory(m uuid,p_tab text,p_query text default '',p_category text default null,p_status text default 'all',p_sort text default 'recent',p_seasonal boolean default false,p_delivery boolean default false,p_offset integer default 0,p_related uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); result jsonb; product_ids uuid[]; addr public.user_addresses%rowtype; market_country text;
begin
 select country_code into market_country from public.wantiss_shopping_markets where market_id=m and is_listed;
 if not found or p_tab is null or p_tab not in ('following','recommended','frequent','purchased','delivery')
 or p_status is null or p_status not in ('all','new','offers','live','special','new_today','unavailable','frequent_orders','open','closed','temporarily_closed','not_configured')
 or p_sort is null or p_sort not in ('recent','oldest','popular','activity')
 or p_offset is null or p_offset not between 0 and 50000 or length(coalesce(p_query,''))>120 or length(coalesce(p_category,''))>250 then
 raise exception 'GENERAL_INVALID_SHOP_DIRECTORY';
 end if;
 select a.* into addr from public.user_addresses a where a.user_id=u and wantiss_import_private.country_matches(market_country,a.country)
 and nullif(btrim(a.department),'') is not null and nullif(btrim(a.city),'') is not null
 order by a.is_default desc,a.created_at desc,a.id limit 1;
 with source as materialized (select * from wantiss_import_private.general_favs_sources(m,u) where kind='merchant'),
 fast_areas as materialized (select * from wantiss_import_private.general_verified_fast_areas(m)),
 voucher_shops as materialized (select * from wantiss_import_private.general_eligible_merchant_voucher_shops(m,u)),
 catalogue as materialized (
 select s.business_id,s.id,s.category,s.published_at,c.currency,c.title,
 exists(select 1 from wantiss_import_private.general_product_promotions p where p.product_id=s.id and p.enabled and p.starts_at<=now() and p.ends_at>now()) or coalesce(c.compare_at_minor>c.price_minor,false) or exists(select 1 from voucher_shops v where v.business_id=c.business_id and v.currency=c.currency) as offer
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
 wantiss_import_private.general_service_open_status(sv.time_zone,sv.hours,sv.closed_until,now()) as service_status,
 exists(select 1 from fast_areas fa where fa.business_id=b.id and exists(select 1 from catalogue c where c.business_id=b.id and c.currency=fa.currency)) as fast_verified,
 (select min(fa.minutes) from fast_areas fa where fa.business_id=b.id and addr.id is not null and fa.department=lower(btrim(addr.department)) and fa.city=lower(btrim(addr.city)) and exists(select 1 from catalogue c where c.business_id=b.id and c.currency=fa.currency)) as fast_delivery_minutes,
 strpos(lower(b.name),lower(btrim(coalesce(p_query,''))))>0 or coalesce(ap.product_match,false) matches
 from universe x join public.businesses b on b.id=x.business_id left join aggregate_products ap on ap.business_id=b.id left join following f on f.business_id=b.id left join wantiss_import_private.general_shop_service_profiles sv on sv.market_id=m and sv.business_id=b.id
 ), tab_rows as materialized (
 select r.* from shop_rows r where case p_tab
 when 'following' then r.followed_at is not null
 when 'recommended' then r.available and r.followed_at is null and not coalesce(wantiss_import_private.general_member(r.business_id,u),false)
 when 'frequent' then r.available and r.visits>=2
 when 'purchased' then r.purchases>0
 when 'delivery' then r.available and r.fast_verified
 else false end
 and (p_related is null or (r.business_id<>p_related and r.categories && coalesce((select z.categories from shop_rows z where z.business_id=p_related and z.available),array[]::text[])))
 ), filtered as (
 select r.* from tab_rows r where r.matches
 and (p_category is null or p_category=any(r.categories))
 and (not coalesce(p_seasonal,false) or r.seasonal) and (not coalesce(p_delivery,false) or (r.deliverable and (p_tab<>'delivery' or r.fast_delivery_minutes is not null)))
 and case p_status when 'new' then r.new_count>0 when 'new_today' then r.today_count>0 when 'unavailable' then not r.available when 'open' then r.service_status='open' when 'closed' then r.service_status='closed' when 'temporarily_closed' then r.service_status='temporarily_closed' when 'not_configured' then r.service_status='not_configured' when 'frequent_orders' then r.purchases>=2 when 'offers' then r.offer when 'live' then r.live when 'special' then r.special else true end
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
 'category_counts',coalesce((select jsonb_object_agg(cat,n) from (select cat,count(*) n from tab_rows t cross join lateral unnest(t.categories) cat group by cat) z),'{}'::jsonb),
 'status_counts',(select jsonb_build_object('all',count(*),'new',count(*) filter(where new_count>0),'new_today',count(*) filter(where today_count>0),'unavailable',count(*) filter(where not available),'offers',count(*) filter(where offer),'live',count(*) filter(where live),'special',count(*) filter(where special),'frequent_orders',count(*) filter(where purchases>=2),'open',count(*) filter(where service_status='open'),'closed',count(*) filter(where service_status='closed'),'temporarily_closed',count(*) filter(where service_status='temporarily_closed'),'not_configured',count(*) filter(where service_status='not_configured')) from tab_rows),
 'has_address',addr.id is not null) into result;
 select array_agg(distinct (p.id)::uuid) into product_ids
 from jsonb_array_elements(result->'shops') s cross join lateral jsonb_array_elements_text(coalesce(nullif(s->'product_ids','null'::jsonb),'[]'::jsonb)) p(id);
 return result||jsonb_build_object('cards',case when cardinality(product_ids)>0 then public.wantiss_general_product_cards(m,product_ids) else '[]'::jsonb end);
end $$;



create or replace function public.wantiss_general_favs(m uuid,f text default 'all',cat text default null,seller uuid default null,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); result jsonb;
begin
 if m is null or f is null or f not in ('all','new','activity','preview','seasonal','category','live','purchased','special','frequent','offers')
 or p_offset is null or p_offset not between 0 and 50000 then raise exception 'GENERAL_INVALID_FEED';end if;
 with source as materialized (select * from wantiss_import_private.general_favs_sources(m,u)),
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
 ), page as (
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
 order by e.following desc,e.published_at desc,e.id offset p_offset limit 20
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
   select s.id,md5(s.id::text||p.id::text) as sort_key from source s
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
 'posts',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object(
  'display_layout',d.display_layout,'display_product_ids',d.display_product_ids,
  'views',(select count(*) from wantiss_import_private.general_favs_views v where v.market_id=m and v.post_id=p.id),
  'likes',(select count(*) from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id),
  'own',p.author_id=u,
  'liked',exists(select 1 from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id and v.user_id=u),
  'latest_comment',(select jsonb_build_object('body',v.body,'author',case when v.user_id=u then 'You' else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end)
    from wantiss_import_private.general_favs_comments v left join public.profiles pr on pr.id=v.user_id
    where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id) order by v.created_at desc,v.id desc limit 1),
  'comments',(select count(*) from wantiss_import_private.general_favs_comments v where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id))
 ) order by p.following desc,p.published_at desc,p.id) from page p join presentation d on d.id=p.id),'[]'::jsonb),
 'shops',case when p_offset=0 then coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at desc) from (
  select s.business_id,b.name,b.logo_url,s.created_at,(select x.product_ids[1] from source x where x.business_id=s.business_id order by x.published_at desc,x.id limit 1) product_id,
  (select count(*) from source x where x.business_id=s.business_id and not x.authored and x.published_at>=now()-interval '30 days') new_count,
  exists(select 1 from source x where x.business_id=s.business_id and x.live_url is not null) live
  from wantiss_import_private.general_followed_shops s join public.businesses b on b.id=s.business_id
  where s.buyer_id=u and s.market_id=m and exists(select 1 from source x where x.business_id=s.business_id)
 ) z),'[]'::jsonb) else '[]'::jsonb end,
 'categories',case when p_offset=0 then coalesce((select jsonb_agg(t.category order by t.category) from (select distinct category from source)t),'[]'::jsonb) else '[]'::jsonb end,
 'moderator',public.wantiss_has_permission('importer.moderation.review','manage')
 ) into result;
 return result;
end $$;
