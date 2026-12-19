-- Additive real variant facets and price range/sort. Keep v4 for installed clients.
-- Browse and Content are published catalogue media, not an AI or video feed.
create schema if not exists wantiss_search_private;
revoke all on schema wantiss_search_private from public,anon,authenticated;
grant usage on schema wantiss_search_private to authenticated;

create function wantiss_search_private.market_search_v5(
 p_market_id uuid,p_query text,p_mode text,p_sort text,p_category text,p_color text,p_stock boolean,p_recent boolean,p_offset integer,p_limit integer,p_deals boolean,p_attributes jsonb,p_min_price bigint,p_max_price bigint,p_currency text
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 tokens text[];
 compact_query text;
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
 if cardinality(tokens)>8 or cardinality(tokens)=0 then
  return jsonb_build_object('suggestions','[]'::jsonb,'products','[]'::jsonb,'categories','[]'::jsonb,'colors','[]'::jsonb,'has_more',false);
 end if;
 -- Candidate selection precedes price/SKU hydration. All responses (including
 -- autocomplete and facet names) are restricted by the existing visibility gate.
 return (
 with candidates as materialized (
  select c.id,c.business_id,c.title,c.category,c.first_published_at,c.currency,c.compare_at_minor,b.name merchant_name,
   case when lower(c.title)=lower(btrim(p_query)) then 4
        when position(compact_query in regexp_replace(lower(c.title),'[[:space:][:punct:]]','','g'))=1 then 3
        when position(compact_query in regexp_replace(lower(c.title),'[[:space:][:punct:]]','','g'))>0 then 2
        when position(compact_query in regexp_replace(lower(b.name),'[[:space:][:punct:]]','','g'))>0 then 1 else 0 end relevance
  from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
  join wantiss_import_private.settings setting on setting.singleton
  where c.status='published'
    and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets m where m.draft_id=c.draft_id and m.market_id=p_market_id))
    and not exists(select 1 from unnest(tokens) t where position(t in regexp_replace(lower(concat_ws(' ',c.title,c.category,b.name)),'[[:space:][:punct:]]','','g'))=0)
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
   from candidates v cross join lateral(values(v.title),(v.category),(v.merchant_name)) q(value)
   where p_mode='suggestions' and value is not null
  ) terms where btrim(term)<>'' and not exists(select 1 from unnest(tokens) t where position(t in regexp_replace(lower(term),'[[:space:][:punct:]]','','g'))=0)
  order by lower(term),relevance desc,term
 ), suggestion_page as (
  select term from suggestions order by (lower(term) like lower(btrim(p_query))||'%') desc,relevance desc,length(term),term limit p_limit
 ), colors as materialized (
  select distinct x.id,v.value color
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  cross join lateral jsonb_each_text(coalesce(k.option_values,'{}'::jsonb)) v
  where p_mode<>'suggestions' and lower(v.key) in ('color','colour','couleur','koulè','颜色','色','cor') and btrim(v.value)<>'' and length(v.value)<=160
 ), variants as materialized (
  select x.id,k.id sku_id,k.stock,k.option_values,k.price_minor regular_price,
   k.price_minor-coalesce((wantiss_import_private.general_price(x.id,k.price_minor,setting.general_commission_bps)->>'discount')::bigint,0) price
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  join wantiss_import_private.settings setting on setting.singleton
  where p_mode<>'suggestions'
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
 ), scored as (
  select x.*,coalesce(s.units,0) units from scoped x left join sales s on s.product_id=x.id
 ), ranked as (
  select x.*,row_number() over(partition by business_id order by case when p_sort='sales' then units else 0 end desc,case when p_sort='price_asc' then price end asc,case when p_sort='price_desc' then price end desc,relevance desc,first_published_at desc,id) shop_rank
  from scored x
 ), page as materialized (
  select id,row_number() over(order by case when p_sort='sales' then units else 0 end desc,
   case when p_sort='newest' then first_published_at end desc,case when p_sort='price_asc' then price end asc,case when p_sort='price_desc' then price end desc,relevance desc,first_published_at desc,id) ordinal
  from ranked where p_mode<>'shops' or shop_rank=1
  order by ordinal offset p_offset limit p_limit+1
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
  'has_more',(select count(*)>p_limit from page)
 ));
end $$;
revoke all on function wantiss_search_private.market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text) to authenticated;

-- The exposed PostgREST endpoint is security invoker. Only the non-exposed
-- helper has the privileges needed to read the private catalogue.
create function public.wantiss_market_search_v5(
 p_market_id uuid,p_query text,p_mode text default 'products',p_sort text default 'relevance',p_category text default null,p_color text default null,p_stock boolean default false,p_recent boolean default false,p_offset integer default 0,p_limit integer default 24,p_deals boolean default false,p_attributes jsonb default '{}'::jsonb,p_min_price bigint default null,p_max_price bigint default null,p_currency text default null
) returns jsonb
language sql stable security invoker set search_path='' as $$
 select wantiss_search_private.market_search_v5(p_market_id,p_query,p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_offset,p_limit,p_deals,p_attributes,p_min_price,p_max_price,p_currency)
$$;
revoke all on function public.wantiss_market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text) to authenticated;
