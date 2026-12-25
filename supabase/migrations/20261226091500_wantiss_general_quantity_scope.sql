-- Merchant-selected MOQ scope; existing tiers retain product-wide qualification.
alter table wantiss_import_private.general_drafts
 add column quantity_price_scope text not null default 'product' check (quantity_price_scope in ('product','sku')),
 add column quantity_minimum_order integer not null default 1 check (quantity_minimum_order between 1 and 10000);
alter table wantiss_import_private.general_catalogue
 add column quantity_price_scope text not null default 'product' check (quantity_price_scope in ('product','sku')),
 add column quantity_minimum_order integer not null default 1 check (quantity_minimum_order between 1 and 10000);
update wantiss_import_private.general_drafts set quantity_minimum_order=(quantity_price_tiers->0->>'minimum_quantity')::integer where quantity_price_tiers<>'[]'::jsonb;
update wantiss_import_private.general_catalogue set quantity_minimum_order=(quantity_price_tiers->0->>'minimum_quantity')::integer where quantity_price_tiers<>'[]'::jsonb;
alter table wantiss_import_private.general_drafts add constraint general_draft_quantity_minimum_matches_tiers check (quantity_price_tiers='[]'::jsonb or quantity_minimum_order=(quantity_price_tiers->0->>'minimum_quantity')::integer);
alter table wantiss_import_private.general_catalogue add constraint general_catalogue_quantity_minimum_matches_tiers check (quantity_price_tiers='[]'::jsonb or quantity_minimum_order=(quantity_price_tiers->0->>'minimum_quantity')::integer);

create function wantiss_import_private.general_quantity_scope_count(p_scope text,p_product_qty bigint,p_sku_qty bigint)
returns bigint language sql immutable strict set search_path='' as $$
 select case p_scope when 'product' then p_product_qty when 'sku' then p_sku_qty else null end
$$;
revoke all on function wantiss_import_private.general_quantity_scope_count(text,bigint,bigint) from public,anon,authenticated,service_role;

create function public.wantiss_general_set_quantity_pricing(p_business_id uuid,p_draft_id uuid,p_revision bigint,p_scope text,p_minimum integer,p_tiers jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if auth.uid() is null or not coalesce(wantiss_import_private.general_member(p_business_id,auth.uid()),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002';end if;
 if d.revision is distinct from p_revision or d.status not in ('draft','rejected') then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';end if;
 if p_scope is null or p_scope not in ('product','sku') or p_minimum is null or p_minimum not between 1 and 10000 or not wantiss_import_private.general_quantity_tiers_valid(p_tiers) then raise exception 'GENERAL_INVALID_QUANTITY_TIERS' using errcode='22023';end if;
 if (p_tiers<>'[]'::jsonb and p_minimum is distinct from (p_tiers->0->>'minimum_quantity')::integer) or ((p_tiers<>'[]'::jsonb or p_minimum>1) and d.rights_confirmed is not true) then raise exception 'GENERAL_INVALID_QUANTITY_TIERS' using errcode='22023';end if;
 update wantiss_import_private.general_drafts set quantity_price_tiers=p_tiers,quantity_price_scope=p_scope,quantity_minimum_order=p_minimum,status='draft',revision=revision+1,updated_at=now() where id=d.id returning * into d;
 return jsonb_build_object('draft_id',d.id,'revision',d.revision,'status',d.status,'quantity_price_tiers',d.quantity_price_tiers,'quantity_price_scope',d.quantity_price_scope,'quantity_minimum_order',d.quantity_minimum_order);
end $$;
revoke all on function public.wantiss_general_set_quantity_pricing(uuid,uuid,bigint,text,integer,jsonb) from public,anon,service_role;
grant execute on function public.wantiss_general_set_quantity_pricing(uuid,uuid,bigint,text,integer,jsonb) to authenticated;

-- Legacy callers retain their existing scope; legacy clearing of tiers also clears the minimum.
create or replace function public.wantiss_general_set_quantity_price_tiers(p_business_id uuid,p_draft_id uuid,p_revision bigint,p_tiers jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; minimum integer;
begin
 if auth.uid() is null or not coalesce(wantiss_import_private.general_member(p_business_id,auth.uid()),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if not wantiss_import_private.general_quantity_tiers_valid(p_tiers) then raise exception 'GENERAL_INVALID_QUANTITY_TIERS' using errcode='22023';end if;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002';end if;
 minimum:=case when p_tiers='[]'::jsonb then 1 else (p_tiers->0->>'minimum_quantity')::integer end;
 return public.wantiss_general_set_quantity_pricing(p_business_id,p_draft_id,p_revision,d.quantity_price_scope,minimum,p_tiers);
end $$;

CREATE OR REPLACE FUNCTION public.wantiss_general_publish(p_business_id uuid, p_draft_id uuid, p_revision bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  draft wantiss_import_private.general_drafts%rowtype;
  product wantiss_import_private.general_catalogue%rowtype;
  prior_review uuid;
  product_id uuid;
  is_pilot boolean;
  direct_publication boolean;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into draft from wantiss_import_private.general_drafts
   where id=p_draft_id and business_id=p_business_id for update;
  if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  if not wantiss_import_private.catalogue_publication_allowed(p_business_id,draft.market_id,draft.id,auth.uid()) then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000';
  end if;

  direct_publication := wantiss_import_private.catalogue_pilot_can_publish_directly(
    p_business_id,draft.market_id,auth.uid()
  );
  select * into product from wantiss_import_private.general_catalogue where draft_id=draft.id for update;
  if product.status='suspended' or draft.status='rejected' then
    raise exception 'GENERAL_PUBLICATION_RESTRICTED' using errcode='42501';
  end if;
  if draft.status='published' and product.status='published' then return product.id; end if;
  if not direct_publication and draft.status<>'approved' then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  if draft.revision is distinct from p_revision or draft.status not in ('draft','submitted','approved')
    or (product.id is not null and product.status<>'withdrawn') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  -- Pending verification is allowed by general_member. Eligibility, review,
  -- rights, complete inventory and active owner checks still apply.
  if draft.rights_confirmed is not true then raise exception 'GENERAL_PHOTO_RIGHTS_REQUIRED' using errcode='22023'; end if;
  if exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='reserved') then
    raise exception 'GENERAL_UPLOAD_IN_PROGRESS' using errcode='55000';
  end if;
  if not exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='ready') then
    raise exception 'GENERAL_PHOTO_REQUIRED' using errcode='22023';
  end if;
  if btrim(draft.title)='' or btrim(draft.description)='' or draft.category is null
    or draft.currency is null or draft.price_minor is null or draft.market_id is null or not draft.rights_confirmed
    or not exists(select 1 from public.wantiss_shopping_markets where market_id=draft.market_id and is_listed)
    or not exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='ready')
    or exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='reserved')
    or (jsonb_array_length(draft.sku_rows)=0 and draft.stock is null)
    or exists(select 1 from jsonb_array_elements(draft.sku_rows) sku where sku->>'price_minor' is null or sku->>'stock' is null) then
    raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023';
  end if;
  if draft.status='approved' then
    select id into prior_review from wantiss_import_private.general_reviews
    where draft_id=draft.id and review_revision=draft.revision-1 and status='approved';
  end if;
  if not direct_publication and prior_review is null then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  is_pilot := direct_publication or (
    not coalesce((select catalogue_enabled from wantiss_import_private.settings where singleton),false)
    and exists(select 1 from wantiss_import_private.general_catalogue_pilot_grants
      where business_id=p_business_id and capability='publish'));

  if product.id is not null then
    product_id:=product.id;
    update wantiss_import_private.general_catalogue_skus set active=false where general_catalogue_skus.product_id=product.id;
    delete from wantiss_import_private.general_catalogue_media where general_catalogue_media.product_id=product.id;
    update wantiss_import_private.general_catalogue
    set pilot_only=pilot_only or is_pilot,approved_review_id=prior_review,market_id=draft.market_id,
      title=draft.title,description=draft.description,category=draft.category,currency=draft.currency,
      price_minor=draft.price_minor,compare_at_minor=draft.compare_at_minor,weight_grams=draft.weight_grams,quantity_price_tiers=draft.quantity_price_tiers,quantity_price_scope=draft.quantity_price_scope,quantity_minimum_order=draft.quantity_minimum_order,
      status='published',published_at=now(),updated_at=now()
    where id=product.id;
  else
    insert into wantiss_import_private.general_catalogue(
      business_id,draft_id,approved_review_id,market_id,title,description,category,currency,
      price_minor,compare_at_minor,weight_grams,pilot_only,quantity_price_tiers,quantity_price_scope,quantity_minimum_order
    ) values (
      draft.business_id,draft.id,prior_review,draft.market_id,draft.title,draft.description,draft.category,draft.currency,
      draft.price_minor,draft.compare_at_minor,draft.weight_grams,is_pilot,draft.quantity_price_tiers,draft.quantity_price_scope,draft.quantity_minimum_order
    ) returning id into product_id;
  end if;

  if jsonb_array_length(draft.sku_rows)=0 then
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    values(gen_random_uuid(),product_id,'Standard',draft.price_minor,draft.stock);
  else
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    select gen_random_uuid(),product_id,sku->>'name',(sku->>'price_minor')::bigint,(sku->>'stock')::integer
      from jsonb_array_elements(draft.sku_rows) sku;
  end if;
  insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position)
  select product_id,id,row_number() over(order by array_position(draft.photo_order,id),created_at,id)
  from wantiss_import_private.general_media where draft_id=draft.id and state='ready';
  update wantiss_import_private.general_reviews set status='withdrawn',decided_at=now()
    where draft_id=draft.id and status='submitted';
  update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=draft.id;
  return product_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_product_cards(p_market_id uuid, p_product_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,wantiss_import_private.general_category_display(c.taxonomy_category_id,c.category,wantiss_import_private.general_display_locale()) as display_category,c.currency,
  c.quantity_price_tiers,c.quantity_price_scope,c.quantity_minimum_order,c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus,
  eng.delivered_units,eng.saved_count,eng.view_count
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description
 join wantiss_import_private.settings s on s.singleton
 cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,
   'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 cross join lateral wantiss_import_private.general_card_engagement(p_market_id,c.id) eng
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),p_product_ids,null))
) cards;
$function$
;

CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_discover(p_market_id uuid, p_business_id uuid, p_offset integer, p_limit integer, p_query text, p_recent boolean, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 if p_query is not null and length(btrim(p_query)) not between 1 and 200 then raise exception 'GENERAL_INVALID_SEARCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z)-'sort_at' order by z.sort_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,wantiss_import_private.general_category_display(c.taxonomy_category_id,c.category,wantiss_import_private.general_display_locale()) as display_category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) price_minor,c.quantity_price_tiers,c.quantity_price_scope,c.quantity_minimum_order,c.compare_at_minor,c.published_at,c.first_published_at,
 (c.first_published_at <= now() and c.first_published_at > now()-interval '336 hours') is_new,
 case when p_recent then c.first_published_at else c.published_at end sort_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton where (p_business_id is null or c.business_id=p_business_id)
 and (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
   where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
 and (p_start is null or c.first_published_at>=p_start)
 and (p_end is null or c.first_published_at<p_end)
 and (not p_recent or c.first_published_at>=now()-interval '30 days')
 and (p_query is null or position(lower(btrim(p_query)) in lower(c.title||' '||c.category||' '||b.name))>0 or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
 and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),null,p_business_id))
 order by sort_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_shop_discover(p_market_id uuid, p_business_id uuid, p_query text DEFAULT NULL::text, p_sort text DEFAULT 'recommended'::text, p_filter text DEFAULT 'all'::text, p_day date DEFAULT NULL::date, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   (select min(d.price_minor-coalesce((wantiss_import_private.general_price(v.id,d.price_minor,v.general_commission_bps)->>'discount')::bigint,0))
    from (select distinct k.price_minor from wantiss_import_private.general_buyer_skus k where k.product_id=v.id and k.active) d) end as ranked_price
  from visible v
  where (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',v.title,v.category,v.merchant_name)))>0 or wantiss_import_private.general_localized_search_rank(v.id,v.title,v.description,p_query)>0)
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
  select v.id,v.business_id,v.merchant_name,coalesce(localized.title,v.title) as title,coalesce(localized.description,v.description) as description,v.title as source_title,v.description as source_description,localized.locale as display_locale,v.category,wantiss_import_private.general_category_display(v.taxonomy_category_id,v.category,wantiss_import_private.general_display_locale()) as display_category,v.currency,p.price_minor,v.quantity_price_tiers,v.quantity_price_scope,v.quantity_minimum_order,v.compare_at_minor,v.published_at,v.first_published_at,v.weight_grams,
   v.first_published_at>=now()-interval '30 days' is_new,p.skus
  from ranked v left join wantiss_import_private.general_product_localizations localized on localized.product_id=v.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=v.title and localized.source_description is not distinct from v.description cross join lateral (
   select min(k.price_minor-d.discount) price_minor,
    jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-d.discount,
      'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),v.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) skus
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
end $function$
;

CREATE OR REPLACE FUNCTION wantiss_import_private.general_child_quote(p_market_id uuid, p_business_id uuid, p_items jsonb, p_method text, p_address_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare p wantiss_import_private.general_market_order_policy%rowtype; setting wantiss_import_private.settings%rowtype; x jsonb; k record; item_ids uuid[]:='{}'; qty integer; subtotal bigint:=0; fee bigint; tax bigint; curr text; lines jsonb:='[]'; sku uuid; addr public.user_addresses%rowtype; market_code text; pickup jsonb; promo jsonb; discount bigint; merchant_discount bigint:=0; wantiss_discount bigint:=0; commission_gross bigint; product_qty bigint; unit_price bigint;
begin
 select * into setting from wantiss_import_private.settings where singleton;
 select * into p from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready;
 if not found or not setting.catalogue_enabled or not setting.checkout_enabled then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000'; end if;
 select country_code into market_code from public.wantiss_shopping_markets where market_id=p_market_id and is_listed;
 if not found then raise exception 'GENERAL_MARKET_INVALID' using errcode='22023'; end if;
 if jsonb_typeof(p_items)<>'array' or p_items is null or jsonb_array_length(p_items) not between 1 and 50 or octet_length(p_items::text)>16000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
 for x in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(x)<>'object' or x-'sku_id'-'quantity'<>'{}' or coalesce(x->>'sku_id','') !~ '^[0-9a-fA-F-]{36}$' or jsonb_typeof(x->'quantity')<>'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,5}$' then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  sku:=(x->>'sku_id')::uuid;qty:=(x->>'quantity')::integer;
  if sku=any(item_ids) or qty not between 1 and 10000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  item_ids:=array_append(item_ids,sku);
  select c.id product_id,c.title,c.currency,c.business_id,k0.id,k0.name,k0.price_minor,k0.inventory-k0.reserved stock,c.quantity_price_tiers,c.quantity_price_scope,c.quantity_minimum_order into k
  from wantiss_import_private.general_catalogue_skus k0 join wantiss_import_private.general_catalogue c on c.id=k0.product_id where k0.id=sku and k0.active and wantiss_import_private.catalogue_visible(c.id,p_market_id);
  if not found or k.business_id<>p_business_id or k.stock<qty or (curr is not null and curr<>k.currency) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023'; end if;
  curr:=k.currency;
  if exists(select 1 from public.business_members where business_id=p_business_id and user_id=auth.uid()) then raise exception 'GENERAL_SELF_PURCHASE' using errcode='42501';end if;
  select sum((r->>'quantity')::bigint) into product_qty from jsonb_array_elements(p_items) r join wantiss_import_private.general_catalogue_skus ks on ks.id=(r->>'sku_id')::uuid where ks.product_id=k.product_id;
  product_qty:=wantiss_import_private.general_quantity_scope_count(k.quantity_price_scope,product_qty,qty);
  if product_qty is null or product_qty<k.quantity_minimum_order then raise exception 'GENERAL_MINIMUM_ORDER_QUANTITY' using errcode='22023';end if;
  unit_price:=wantiss_import_private.general_quantity_unit_price(k.quantity_price_tiers,product_qty,k.price_minor);
  if unit_price is null then raise exception 'GENERAL_MINIMUM_ORDER_QUANTITY' using errcode='22023';end if;
  promo:=wantiss_import_private.general_price(k.product_id,unit_price,setting.general_commission_bps);discount:=coalesce((promo->>'discount')::bigint,0);
  subtotal:=subtotal+(unit_price-discount)*qty;
  merchant_discount:=merchant_discount+case when promo->>'funding'='merchant' then discount*qty else 0 end;
  wantiss_discount:=wantiss_discount+case when promo->>'funding'='wantiss' then discount*qty else 0 end;
  lines:=lines||jsonb_build_array(jsonb_build_object('product_id',k.product_id,'title',k.title,'sku_id',k.id,'sku_name',k.name,'unit_price_minor',unit_price-discount,'regular_unit_price_minor',k.price_minor,'quantity',qty,'quantity_price_tier',k.quantity_price_tiers<>'[]'::jsonb,'promotion_id',promo->>'id','merchant_discount_minor',case when promo->>'funding'='merchant' then discount*qty else 0 end,'wantiss_discount_minor',case when promo->>'funding'='wantiss' then discount*qty else 0 end));
 end loop;
 if p_method='delivery' then
  select * into addr from public.user_addresses where id=p_address_id and user_id=auth.uid();
  if not found or not coalesce(wantiss_import_private.country_matches(market_code,addr.country),false) then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501'; end if;
  select fee_minor into fee from wantiss_import_private.general_delivery_areas where business_id=p_business_id and market_id=p_market_id and currency=curr and department=lower(btrim(addr.department)) and city=lower(btrim(addr.city)) and enabled;
 elsif p_method='store_pickup' then
  select jsonb_build_object('address',b.address,'city',b.city,'country',b.country) into pickup from public.businesses b join wantiss_import_private.general_store_pickup ps on ps.business_id=b.id where b.id=p_business_id and ps.market_id=p_market_id and ps.enabled and wantiss_import_private.country_matches(market_code,b.country) and length(btrim(b.address))>0;
  if found then fee:=0; end if;
 else raise exception 'GENERAL_FULFILLMENT_UNAVAILABLE' using errcode='55000'; end if;
 if fee is null then raise exception 'GENERAL_DELIVERY_AREA_UNAVAILABLE' using errcode='55000'; end if;
 tax:=round((subtotal+case when p.tax_base='products_and_shipping' then fee else 0 end)::numeric*p.tax_bps/10000)::bigint;
 commission_gross:=round((subtotal+wantiss_discount)::numeric*setting.general_commission_bps/10000)::bigint;
 return jsonb_build_object('subtotal_minor',subtotal,'shipping_minor',fee,'tax_minor',tax,'commission_minor',commission_gross-wantiss_discount,'commission_gross_minor',commission_gross,'merchant_net_minor',subtotal-commission_gross+wantiss_discount+fee,'total_minor',subtotal+fee+tax,'merchant_discount_minor',merchant_discount,'wantiss_discount_minor',wantiss_discount,'commission_bps',setting.general_commission_bps)||jsonb_build_object('currency',curr,'business_id',p_business_id,'market_id',p_market_id,'items',lines,'fulfillment_method',p_method,'pickup',pickup);
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_cart(p_market_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',coalesce(localized.title,c.title),'source_title',c.title,'sku_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'source_sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',coalesce(wantiss_import_private.general_quantity_unit_price(c.quantity_price_tiers,sq.quantity,k.price_minor),k.price_minor)-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'quantity_price_tiers',c.quantity_price_tiers,'product_selected_quantity',qt.quantity,'quantity_price_scope',c.quantity_price_scope,'quantity_scope_quantity',sq.quantity,'minimum_order_quantity',c.quantity_minimum_order,'minimum_quantity_met',sq.quantity>=c.quantity_minimum_order,'checkout_eligible',not c.pilot_only and c.market_id=p_market_id and sq.quantity>=c.quantity_minimum_order,'available',k.active and k.stock>=i.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,k.id,i.quantity) and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_buyer_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton cross join lateral (select case when not i.selected or (k.active and k.stock>=i.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,k.id,i.quantity)) then i.quantity else 0 end+coalesce(sum(peer.quantity),0) as quantity from wantiss_import_private.general_cart_items peer join wantiss_import_private.general_buyer_skus ps on ps.id=peer.sku_id where peer.user_id=i.user_id and peer.market_id=i.market_id and peer.selected and ps.product_id=c.id and peer.sku_id<>i.sku_id and ps.active and ps.stock>=peer.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,ps.id,peer.quantity)) qt cross join lateral (select wantiss_import_private.general_quantity_scope_count(c.quantity_price_scope,qt.quantity,i.quantity::bigint) as quantity) sq where i.user_id=auth.uid() and i.market_id=p_market_id
  and ((not c.pilot_only and c.market_id=p_market_id) or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $function$
;

CREATE OR REPLACE FUNCTION wantiss_import_private.general_group_quote(p_campaign uuid, p_method text, p_address_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare c wantiss_import_private.general_group_campaigns%rowtype; p wantiss_import_private.general_market_order_policy%rowtype; q jsonb; k jsonb; b uuid; gross bigint; tax bigint; discount bigint; amount bigint;
begin
 select * into c from wantiss_import_private.general_group_campaigns where id=p_campaign and active and campaign_ends_at>now();
 if not found then raise exception 'GENERAL_GROUP_UNAVAILABLE';end if;
 select business_id into b from wantiss_import_private.general_catalogue where id=c.product_id and currency='USD';
 if b is null then raise exception 'GENERAL_GROUP_USD_REQUIRED';end if;
 if exists(select 1 from wantiss_import_private.general_catalogue where id=c.product_id and (quantity_price_tiers<>'[]'::jsonb or quantity_minimum_order>1)) then raise exception 'GENERAL_QUANTITY_TIER_NO_GROUP_DISCOUNT';end if;
 q:=wantiss_import_private.general_child_quote(c.market_id,b,jsonb_build_array(jsonb_build_object('sku_id',c.sku_id,'quantity',1)),p_method,p_address_id);
 if q->>'currency'<>'USD' or (q->>'subtotal_minor')::bigint<=c.group_price_minor then raise exception 'GENERAL_GROUP_PRICE_UNAVAILABLE';end if;
 select * into p from wantiss_import_private.general_market_order_policy where market_id=c.market_id and checkout_ready;
 if not found then raise exception 'GENERAL_CHECKOUT_DISABLED';end if;
 k:=q->'items'->0;
 discount:=(k->>'regular_unit_price_minor')::bigint-c.group_price_minor;
 if discount<=0 then raise exception 'GENERAL_GROUP_PRICE_UNAVAILABLE';end if;
 gross:=round(c.group_price_minor::numeric*(q->>'commission_bps')::integer/10000)::bigint;
 tax:=round((c.group_price_minor+case when p.tax_base='products_and_shipping' then (q->>'shipping_minor')::bigint else 0 end)::numeric*p.tax_bps/10000)::bigint;
 amount:=c.group_price_minor+tax+(q->>'shipping_minor')::bigint;
 return q||jsonb_build_object('subtotal_minor',c.group_price_minor,'tax_minor',tax,'total_minor',amount,'commission_minor',gross,'commission_gross_minor',gross,'merchant_net_minor',c.group_price_minor-gross+(q->>'shipping_minor')::bigint,'merchant_discount_minor',discount,'wantiss_discount_minor',0,'items',jsonb_build_array(k||jsonb_build_object('unit_price_minor',c.group_price_minor,'merchant_discount_minor',discount,'wantiss_discount_minor',0,'promotion_id',null)),'return_window_days',p.return_window_days,'acceptance_window_minutes',p.acceptance_window_minutes);
end $function$
;

do $$
declare tiers jsonb:='[{"minimum_quantity":2,"unit_price_minor":400},{"minimum_quantity":8,"unit_price_minor":350}]';
begin
 if wantiss_import_private.general_quantity_scope_count('product',8,4)<>8
 or wantiss_import_private.general_quantity_scope_count('sku',8,4)<>4
 or wantiss_import_private.general_quantity_scope_count('unknown',8,4) is not null
 or wantiss_import_private.general_quantity_unit_price(tiers,wantiss_import_private.general_quantity_scope_count('product',8,4),400)<>350
 or wantiss_import_private.general_quantity_unit_price(tiers,wantiss_import_private.general_quantity_scope_count('sku',8,4),400)<>400
 or has_function_privilege('anon','public.wantiss_general_set_quantity_pricing(uuid,uuid,bigint,text,integer,jsonb)','execute')
 then raise exception 'GENERAL_QUANTITY_SCOPE_ASSERTION_FAILED'; end if;
end $$;

CREATE OR REPLACE FUNCTION public.wantiss_merchant_manager_tool(p_access text, p_resource text, p_operation text, p_business uuid, p_key uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid;
  digest bytea;
  previous wantiss_import_private.merchant_manager_operations%rowtype;
  draft uuid;
  draft_row wantiss_import_private.general_drafts%rowtype;
  source_platform text;
  source_product text;
  product uuid;
  result jsonb;
begin
  select user_id into actor from wantiss_import_private.merchant_manager_sessions
  where access_hash=p_access and resource=p_resource and access_expires_at>now() and expires_at>now() and revoked_at is null;
  if actor is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business) then
    raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
  end if;
  if p_operation='get_authenticated_merchant' then return jsonb_build_object('user_id',actor); end if;
  if p_operation='list_my_businesses' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'verification',b.verification) order by b.id)
      from public.businesses b where wantiss_import_private.merchant_manager_allowed(actor,b.id)),'[]'::jsonb);
  end if;
  if p_business is null then raise exception 'BUSINESS_REQUIRED' using errcode='22023'; end if;

  -- Preserve the ownership and moderation checks inside the existing General RPCs.
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);

  if p_operation='list_product_categories' then
    return coalesce((select jsonb_agg(x.category order by x.category) from
      (select distinct category from wantiss_import_private.general_drafts
       where business_id=p_business and category is not null limit 100) x),'[]'::jsonb);
  elsif p_operation='list_markets' then
    return public.wantiss_general_markets();
  elsif p_operation='list_my_general_products' then
    return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc,x.id) from (
      select d.id,d.title,d.status,d.revision,d.updated_at,c.id as product_id,c.status as publication_status
      from wantiss_import_private.general_drafts d
      left join wantiss_import_private.general_catalogue c on c.draft_id=d.id
      where d.business_id=p_business and (nullif(p->>'query','') is null or position(lower(p->>'query') in lower(d.title))>0)
      order by d.updated_at desc,d.id
      limit 30 offset least(greatest(coalesce((p->>'offset')::integer,0),0),3000)
    ) x),'[]'::jsonb);
  end if;

  source_platform:=p#>>'{source,platform}';
  source_product:=p#>>'{source,product_id}';
  if source_platform is not null or source_product is not null then
    if coalesce(source_platform,'') not in ('taobao','1688') or coalesce(source_product,'') !~ '^[0-9]{1,32}$' then
      raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
    end if;
  end if;

  if p_operation='find_supplier_duplicate' then
    return jsonb_build_object('draft_id',(select id from wantiss_import_private.general_drafts d
      where d.business_id=p_business and (
        (d.platform=source_platform and d.source_product_id=source_product) or exists (
          select 1 from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id
            and s.platform=source_platform and s.product_id=source_product))
      order by d.id limit 1));
  end if;

  draft:=(p->>'draft_id')::uuid;
  if p_operation='media_actor' then
    if not exists (select 1 from wantiss_import_private.general_drafts where id=draft and business_id=p_business) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    return jsonb_build_object('actor',actor);
  end if;
  if p_operation='get_product_draft' then
    return public.wantiss_general_get_draft(p_business,draft)||jsonb_build_object('supplier_reference',(
      select jsonb_build_object('platform',s.platform,'product_id',s.product_id)
      from wantiss_import_private.merchant_manager_sources s where s.draft_id=draft and s.business_id=p_business
    ));
  end if;

  if p_key is null or octet_length(p::text)>262144 then raise exception 'INVALID_OPERATION' using errcode='22023'; end if;
  perform 1 from public.businesses where id=p_business for update;
  digest:=sha256(convert_to(p::text,'UTF8'));
  select * into previous from wantiss_import_private.merchant_manager_operations
    where user_id=actor and business_id=p_business and operation_key=p_key;
  if found then
    if previous.request_hash is distinct from digest or previous.operation<>p_operation then
      raise exception 'MANAGER_IDEMPOTENCY_CONFLICT' using errcode='22023';
    end if;
    return previous.result;
  end if;

  case p_operation
  when 'create_product_draft','update_product_draft' then
    if source_platform is not null and exists (
      select 1 from wantiss_import_private.general_drafts d where d.business_id=p_business and d.id is distinct from draft
        and d.platform=source_platform and d.source_product_id=source_product
    ) then raise exception 'SUPPLIER_DUPLICATE' using errcode='23505'; end if;
    if p_operation='create_product_draft' then
      draft:=(public.wantiss_general_create_manual(p_business,p_key)->>'id')::uuid;
    end if;
    select * into strict draft_row from wantiss_import_private.general_drafts
      where id=draft and business_id=p_business for update;
    -- Published listings may change only their additional market selection.
    -- Keep the existing authenticated merchant, revision and canonical market checks.
    if p_operation='update_product_draft' and draft_row.status='published' and p?'additional_market_ids' then
      if p - array['business_id','draft_id','revision','operation_key','additional_market_ids']::text[] <> '{}'::jsonb
        or jsonb_typeof(p->'additional_market_ids') is distinct from 'array' then
        raise exception 'GENERAL_INVALID_MARKET_SELECTION' using errcode='22023';
      end if;
      if not wantiss_import_private.catalogue_publication_allowed(p_business,draft_row.market_id,draft,actor)
        or exists(select 1 from jsonb_array_elements_text(p->'additional_market_ids') m(id)
          where not wantiss_import_private.catalogue_publication_allowed(p_business,m.id::uuid,draft,actor)) then
        raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
      end if;
      result:=jsonb_build_object('revision',public.wantiss_general_set_listing_markets(
        p_business,draft,(p->>'revision')::bigint,array(select jsonb_array_elements_text(p->'additional_market_ids')::uuid)),
        'status','published');
    else
    result:=public.wantiss_general_save_draft(p_business,draft,
      case when p_operation='create_product_draft' then draft_row.revision else (p->>'revision')::bigint end,
      case when p?'title' then p->>'title' else draft_row.title end,
      case when p?'description' then p->>'description' else draft_row.description end,
      case when p?'currency' then p->>'currency' else draft_row.currency end,
      case when p?'retail_price_minor' then (p->>'retail_price_minor')::bigint else draft_row.price_minor end,
      case when p?'compare_at_minor' then (p->>'compare_at_minor')::bigint else draft_row.compare_at_minor end,
      case when p?'stock' then (p->>'stock')::integer else draft_row.stock end,
      case when p?'variants' then p->'variants' else draft_row.sku_rows end,
      case when p?'category' then p->>'category' else draft_row.category end,
      case when p?'market_id' then (p->>'market_id')::uuid else draft_row.market_id end,
      case when p?'weight_grams' then (p->>'weight_grams')::integer else draft_row.weight_grams end,
      case when p?'rights_confirmed' then (p->>'rights_confirmed')::boolean else draft_row.rights_confirmed end);
    if source_platform is not null then
      insert into wantiss_import_private.merchant_manager_sources(draft_id,business_id,platform,product_id)
      values(draft,p_business,source_platform,source_product)
      on conflict(draft_id) do update set platform=excluded.platform,product_id=excluded.product_id;
    end if;
    if p?'additional_market_ids' then
      if jsonb_typeof(p->'additional_market_ids') is distinct from 'array' then
        raise exception 'GENERAL_INVALID_MARKET_SELECTION' using errcode='22023';
      end if;
      result:=result||jsonb_build_object('revision',public.wantiss_general_set_listing_markets(
        p_business,draft,(result->>'revision')::bigint,array(select jsonb_array_elements_text(p->'additional_market_ids')::uuid)));
    end if;
    end if;
    result:=jsonb_build_object('draft_id',draft,'revision',result->'revision','status',result->'status');
  when 'set_quantity_price_tiers' then
    if p - array['draft_id','revision','quantity_price_tiers']::text[] <> '{}'::jsonb then
      raise exception 'GENERAL_INVALID_QUANTITY_TIERS' using errcode='22023'; end if;
    result:=public.wantiss_general_set_quantity_price_tiers(p_business,draft,(p->>'revision')::bigint,p->'quantity_price_tiers');
  when 'set_quantity_pricing' then
    if p - array['draft_id','revision','quantity_price_scope','quantity_minimum_order','quantity_price_tiers']::text[] <> '{}'::jsonb then
      raise exception 'GENERAL_INVALID_QUANTITY_TIERS' using errcode='22023'; end if;
    result:=public.wantiss_general_set_quantity_pricing(p_business,draft,(p->>'revision')::bigint,p->>'quantity_price_scope',(p->>'quantity_minimum_order')::integer,p->'quantity_price_tiers');
  when 'order_product_photos' then
    result:=jsonb_build_object('revision',public.wantiss_general_order_media(
      p_business,draft,(p->>'revision')::bigint,array(select jsonb_array_elements_text(p->'photo_ids')::uuid)));
  when 'submit_product_for_review' then
    result:=public.wantiss_general_submit_product(p_business,draft,(p->>'revision')::bigint);
    result:=jsonb_build_object('draft_id',draft,'status',result->'status','revision',result->'revision');
  when 'publish_approved_product' then
    result:=jsonb_build_object('product_id',public.wantiss_general_publish(p_business,draft,(p->>'revision')::bigint));
  when 'request_product_withdrawal' then
    result:=(select jsonb_build_object('product_id',c.id,'revision',d.revision,'status','pending')
      from wantiss_import_private.general_catalogue c join wantiss_import_private.general_drafts d on d.id=c.draft_id
      where c.id=(p->>'product_id')::uuid and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor));
    if result is null then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  when 'set_store_pickup' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_store_pickup(
      p_business,(p->>'market_id')::uuid,(p->>'enabled')::boolean));
  when 'set_delivery_area' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_delivery_area(
      p_business,(p->>'market_id')::uuid,p->>'currency',p->>'department',p->>'city',
      (p->>'fee_minor')::bigint,(p->>'enabled')::boolean));
  when 'update_published_inventory','set_merchant_discount' then
    product:=(p->>'product_id')::uuid;
    if not exists (select 1 from wantiss_import_private.general_catalogue c
      where c.id=product and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor)) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    if p_operation='update_published_inventory' then
      perform public.wantiss_general_update_inventory(product,(p->>'sku_id')::uuid,(p->>'stock')::integer);
      result:=jsonb_build_object('stock',(p->>'stock')::integer);
    else
      result:=jsonb_build_object('promotion_id',public.wantiss_general_set_promotion(
        product,'merchant',p->>'kind',(p->>'value')::bigint,(p->>'starts_at')::timestamptz,
        (p->>'ends_at')::timestamptz,p->>'reason'));
    end if;
  else raise exception 'UNKNOWN_MANAGER_OPERATION' using errcode='22023';
  end case;
  insert into wantiss_import_private.merchant_manager_operations(user_id,business_id,operation_key,operation,request_hash,result)
  values(actor,p_business,p_key,p_operation,digest,result);
  return result;
end $function$
;
