-- Add market-scoped merchant sales rankings to the existing discovery contract.
-- Search-entry discovery: expose only already-visible product cards and ordinal
-- rankings, never individual order/payment/review/save records or raw activity counts.
-- Popular ranking uses paid delivered orders over the last 30 days; if none, real
-- saved listings, then newest listings (the actual ranking basis is returned).
create or replace function public.wantiss_general_search_entry_discovery(
 p_market_id uuid,p_department_id text default null,p_metric text default 'popular',
 p_offset integer default 0,p_limit integer default 18,p_suggestion_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not coalesce(wantiss_import_private.account_allowed(u),false) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_market_id is null or not exists(select 1 from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed)
 or p_metric is null or p_metric not in ('popular','best_selling','most_saved','top_rated','repeat_purchases','newest','top_shops')
 or p_offset is null or p_offset not between 0 and 10000 or p_limit is null or p_limit not between 1 and 30
 or p_suggestion_offset is null or p_suggestion_offset not between 0 and 1000
 or (p_department_id is not null and not exists(select 1 from wantiss_import_private.general_categories c
  where c.id=p_department_id and c.parent_id is null and c.active))
 then raise exception 'GENERAL_INVALID_SEARCH_DISCOVERY' using errcode='22023'; end if;
 return (
 with recursive tree as materialized (
  select c.id,c.id as department_id from wantiss_import_private.general_categories c where c.parent_id is null and c.active
  union all
  select c.id,t.department_id from wantiss_import_private.general_categories c join tree t on t.id=c.parent_id where c.active
 ), visible as materialized (
  select c.id,c.business_id,c.title,c.category,c.first_published_at,t.department_id
  from wantiss_import_private.general_catalogue c left join tree t on t.id=c.taxonomy_category_id
  where c.status='published' and (c.market_id=p_market_id or exists(
   select 1 from wantiss_import_private.general_listing_markets m where m.draft_id=c.draft_id and m.market_id=p_market_id))
  and wantiss_import_private.catalogue_visible(c.id,p_market_id,u)
 ), scoped as materialized (
  select * from visible where p_department_id is null or department_id=p_department_id
 ), buyer_sales as (
  select k.product_id,o.customer_id,count(distinct o.id) orders,sum(l.quantity) units
  from scoped x join wantiss_import_private.general_catalogue_skus k on k.product_id=x.id
  join wantiss_import_private.general_order_lines l on l.sku_id=k.id
  join wantiss_import_private.general_orders o on o.id=l.order_id
  where p_metric in ('popular','best_selling','repeat_purchases','top_shops') and o.market_id=p_market_id
   and o.payment_state='paid' and o.state='delivered' and o.delivered_at>=now()-interval '30 days'
  group by k.product_id,o.customer_id
 ), sales as (
  select product_id,sum(units) units,count(*) filter(where orders>=2) repeat_buyers
  from buyer_sales group by product_id
 ), saves as (
  select s.product_id,count(*) saves from scoped x join wantiss_import_private.general_saved_products s on s.product_id=x.id
  where p_metric in ('popular','most_saved') and s.market_id=p_market_id group by s.product_id
 ), ratings as (
  select r.product_id,avg(r.rating) rating,count(*) reviews
  from scoped x join wantiss_import_private.general_customer_reviews r on r.product_id=x.id
  join wantiss_import_private.general_orders o on o.id=r.order_id
  where p_metric='top_rated' and r.state='approved' and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'
  group by r.product_id
 ), metrics as materialized (
  select x.*,coalesce(s.units,0) units,coalesce(s.repeat_buyers,0) repeats,coalesce(v.saves,0) saves,
   coalesce(r.rating,0) rating,coalesce(r.reviews,0) reviews
  from scoped x left join sales s on s.product_id=x.id left join saves v on v.product_id=x.id left join ratings r on r.product_id=x.id
 ), basis as (
  select case when p_metric<>'popular' then p_metric
   when exists(select 1 from metrics where units>0) then 'best_selling'
   when exists(select 1 from metrics where saves>0) then 'most_saved'
   else 'newest' end metric
 ), scored as (
  select x.*,b.metric,case b.metric when 'best_selling' then x.units when 'repeat_purchases' then x.repeats
   when 'most_saved' then x.saves when 'top_rated' then x.rating else 0 end score
  from metrics x cross join basis b
 ), shop_scores as (
  -- Only count paid and delivered visible products in the selected market/category.
  -- A single representative with real sales opens each eligible storefront.
  select id,sum(units) over(partition by business_id) shop_units,
   row_number() over(partition by business_id order by units desc,first_published_at desc,id) representative
  from metrics where p_metric='top_shops' and units>0
 ), ranked as (
  select id,row_number() over(order by score desc,case when metric='top_rated' then reviews else 0 end desc,first_published_at desc,id) rank
  from scored where metric='newest' or score>0
  union all
  select id,row_number() over(order by shop_units desc,id) rank
  from shop_scores where representative=1
 ), page as materialized (
  select * from ranked order by rank offset p_offset limit p_limit
 ), cards as (
  select v from jsonb_array_elements(public.wantiss_general_product_cards(p_market_id,
   coalesce((select array_agg(id order by rank) from page),'{}'::uuid[]))) v
 ), suggestions as (
  select distinct left(array_to_string((regexp_split_to_array(btrim(regexp_replace(value,'[[:cntrl:]]',' ','g')),'[[:space:]]+'))[1:8],' '),96) term
  from visible v cross join lateral (values(v.title),(v.category)) q(value)
  where value is not null and btrim(value)<>''
 ), suggestions_page as (
  select term from suggestions where term<>'' order by md5(term),term offset p_suggestion_offset limit 10
 )
 select jsonb_build_object(
  'basis',(select metric from basis),
  'tabs',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name_en',c.name_en,'name_fr',c.name_fr,'name_ht',c.name_ht)
    order by c.sort_order,c.id) from wantiss_import_private.general_categories c
    where c.parent_id is null and c.active and exists(select 1 from visible v where v.department_id=c.id)),'[]'::jsonb),
  'suggestions',coalesce((select jsonb_agg(term order by md5(term),term) from suggestions_page),'[]'::jsonb),
  'entries',coalesce((select jsonb_agg(jsonb_build_object('rank',p.rank,'product',v) order by p.rank)
    from page p join cards c on (c.v->>'id')::uuid=p.id),'[]'::jsonb),
  'has_more',exists(select 1 from ranked where rank>p_offset+p_limit),
  'has_more_suggestions',exists(select 1 from suggestions where term<>'' offset p_suggestion_offset+10)
 ));
end $$;
revoke all on function public.wantiss_general_search_entry_discovery(uuid,text,text,integer,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_search_entry_discovery(uuid,text,text,integer,integer,integer) to authenticated;
