-- Merchant-scoped presentation of listings the caller can already browse.
create function public.wantiss_general_shop_discover(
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
  and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
 ), day_counts as (
  select (v.first_published_at at time zone market_zone)::date as arrival_date,count(*) as total
  from visible v where p_offset=0 and v.first_published_at>=now()-interval '30 days'
  group by 1
 ), candidates as (
  select v.*,p.price_minor as effective_price_minor,p.skus
  from visible v cross join lateral (
   select min(k.price_minor-d.discount) price_minor,
    jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-d.discount,
      'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory>k.reserved) order by k.id) skus
   from wantiss_import_private.general_catalogue_skus k cross join lateral (
    select coalesce((wantiss_import_private.general_price(v.id,k.price_minor,v.general_commission_bps)->>'discount')::bigint,0) discount
   ) d where k.product_id=v.id and k.active
  ) p
  where (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',v.title,v.category,v.merchant_name)))>0)
   and (p_filter<>'deals' or v.compare_at_minor>p.price_minor)
   and (p_filter<>'new' or v.first_published_at>=now()-interval '30 days')
   and (p_day is null or (v.first_published_at at time zone market_zone)::date=p_day
     and v.first_published_at>=now()-interval '30 days')
 ), paginated as (
  select id,business_id,merchant_name,title,description,category,currency,effective_price_minor as price_minor,compare_at_minor,published_at,first_published_at,weight_grams,
   first_published_at>=now()-interval '30 days' is_new,skus
  from candidates
  order by case when p_sort in ('priceLow','priceHigh') then currency end,
   case when p_sort='priceLow' then price_minor end,
   case when p_sort='priceHigh' then price_minor end desc,
   case when p_sort='newest' or p_day is not null then first_published_at else published_at end desc,id
  offset p_offset limit 30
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

revoke all on function public.wantiss_general_shop_discover(uuid,uuid,text,text,text,date,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_discover(uuid,uuid,text,text,text,date,integer) to authenticated;
create or replace function public.wantiss_general_product_service(p_market_id uuid,p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('weight_grams',c.weight_grams,'return_window_days',policy.return_window_days,
   'delivery_available',wantiss_import_private.general_has_delivery_rate(c.business_id,p_market_id,c.currency),
   'pickup_available',exists(select 1 from wantiss_import_private.general_store_pickup x
     where x.business_id=c.business_id and x.market_id=p_market_id and x.enabled
       and wantiss_import_private.country_matches(m.country_code,b.country) and length(btrim(b.address))>0))
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join public.wantiss_shopping_markets m on m.market_id=p_market_id and m.is_listed
 left join wantiss_import_private.general_market_order_policy policy on policy.market_id=p_market_id
 where c.id=p_product_id and auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
   and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid());
$$;
