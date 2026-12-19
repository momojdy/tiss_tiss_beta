create table wantiss_import_private.general_product_detail_views (
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 first_viewed_at timestamptz not null default now(),
 primary key(market_id,product_id,viewer_id)
);
alter table wantiss_import_private.general_product_detail_views enable row level security;
revoke all on wantiss_import_private.general_product_detail_views from public,anon,authenticated,service_role;
create index general_product_detail_views_viewer_idx on wantiss_import_private.general_product_detail_views(viewer_id);
create index general_saved_products_market_product_idx on wantiss_import_private.general_saved_products(market_id,product_id);

create function public.wantiss_general_record_product_view(p_market_id uuid,p_product_id uuid) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if p_market_id is null or p_product_id is null then return false; end if;
 if not exists(select 1 from wantiss_import_private.general_visible_catalogue_ids(p_market_id,u,array[p_product_id],null)) then return false; end if;
 if exists(select 1 from wantiss_import_private.general_catalogue c join public.business_members b on b.business_id=c.business_id and b.user_id=u where c.id=p_product_id) then return false; end if;
 insert into wantiss_import_private.general_product_detail_views(market_id,product_id,viewer_id)
 values(p_market_id,p_product_id,u) on conflict do nothing;
 return true;
end $$;
revoke all on function public.wantiss_general_record_product_view(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_record_product_view(uuid,uuid) to authenticated;

create function wantiss_import_private.general_card_engagement(p_market_id uuid,p_product_id uuid)
returns table(delivered_units bigint,saved_count bigint,view_count bigint)
language sql stable set search_path='' as $$
 select coalesce((select sum(l.quantity) from wantiss_import_private.general_catalogue_skus k
   join wantiss_import_private.general_order_lines l on l.sku_id=k.id
   join wantiss_import_private.general_orders o on o.id=l.order_id and o.market_id=p_market_id and o.state='delivered' and o.payment_state='paid'
   where k.product_id=p_product_id),0),
 (select count(*) from wantiss_import_private.general_saved_products s where s.market_id=p_market_id and s.product_id=p_product_id),
 (select count(*) from wantiss_import_private.general_product_detail_views v where v.market_id=p_market_id and v.product_id=p_product_id)
$$;
revoke all on function wantiss_import_private.general_card_engagement(uuid,uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.wantiss_general_product_cards(p_market_id uuid, p_product_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,c.title,c.description,c.category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus,
  eng.delivered_units,eng.saved_count,eng.view_count
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join wantiss_import_private.settings s on s.singleton
 cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,
   'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 cross join lateral wantiss_import_private.general_card_engagement(p_market_id,c.id) eng
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),p_product_ids,null))
) cards;
$function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_arrivals(p_market_id uuid, p_day date DEFAULT NULL::date, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid();
 zone text;
 today date;
 show_day date;
 days jsonb;
 products jsonb;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 select case m.country_code when 'HT' then 'America/Port-au-Prince' when 'DO' then 'America/Santo_Domingo'
   when 'US' then 'America/New_York' when 'CA' then 'America/Toronto' when 'PH' then 'Asia/Manila' else 'UTC' end
  into zone from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed;
 if not found then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023'; end if;
 today:=(now() at time zone zone)::date;
 show_day:=coalesce(p_day,today);
 if show_day not between today-30 and today then raise exception 'GENERAL_INVALID_DAY' using errcode='22023'; end if;
 if p_offset=0 then
  select jsonb_agg(jsonb_build_object('day',today-d.n,'count',coalesce(counts.total,0)) order by d.n)
  into days from generate_series(0,30) d(n) left join (
   select (c.first_published_at at time zone zone)::date as arrival_date,count(*) as total
   from wantiss_import_private.general_catalogue c
   where c.first_published_at>=now()-interval '30 days'
    and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets lm
      where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
    and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
   group by 1
  ) counts on counts.arrival_date=today-d.n;
 end if;
 products:=wantiss_import_private.catalogue_discover(p_market_id,null,p_offset,30,null,true,
     show_day::timestamp at time zone zone,(show_day+1)::timestamp at time zone zone);
 return jsonb_build_object('day',show_day,'days',days,'products',coalesce((
  select jsonb_agg(p.value||to_jsonb(eng) order by p.ordinality)
  from jsonb_array_elements(products) with ordinality p(value,ordinality)
  cross join lateral wantiss_import_private.general_card_engagement(p_market_id,(p.value->>'id')::uuid) eng
 ),'[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_shop_directory(m uuid, p_tab text, p_query text DEFAULT ''::text, p_category text DEFAULT NULL::text, p_status text DEFAULT 'all'::text, p_sort text DEFAULT 'recent'::text, p_seasonal boolean DEFAULT false, p_delivery boolean DEFAULT false, p_offset integer DEFAULT 0, p_related uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 md.group_id, g.name as group_name, nullif(md.note,'') as shop_note,
 strpos(lower(b.name),lower(btrim(coalesce(p_query,''))))>0 or coalesce(ap.product_match,false) or strpos(lower(coalesce(md.note,'')),lower(btrim(coalesce(p_query,''))))>0 or strpos(lower(coalesce(g.name,'')),lower(btrim(coalesce(p_query,''))))>0 matches
 from universe x join public.businesses b on b.id=x.business_id left join aggregate_products ap on ap.business_id=b.id left join following f on f.business_id=b.id left join wantiss_import_private.general_shop_service_profiles sv on sv.market_id=m and sv.business_id=b.id
 left join wantiss_import_private.general_favs_shop_metadata md on md.buyer_id=u and md.market_id=m and md.business_id=b.id
 left join wantiss_import_private.general_favs_shop_groups g on g.buyer_id=u and g.market_id=m and g.id=md.group_id
 ), tab_rows as materialized (
 select r.* from shop_rows r where case p_tab
 when 'following' then r.followed_at is not null
 when 'recommended' then r.available and not coalesce(wantiss_import_private.general_member(r.business_id,u),false)
  and (r.followed_at is null or (p_related is null and btrim(coalesce(p_query,''))=''
    and not exists(select 1 from shop_rows other where other.available and other.followed_at is null
      and not coalesce(wantiss_import_private.general_member(other.business_id,u),false))))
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
end $function$;

