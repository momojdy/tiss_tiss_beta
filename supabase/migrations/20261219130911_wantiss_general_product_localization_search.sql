-- Independent, current-source product localization. Existing catalogue and SKU identity is untouched.
create table wantiss_import_private.general_product_localizations (
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 locale text not null check(locale in ('en','fr','ht','es','zh-Hans')),
 source_title text not null, source_description text,
 title text not null check(length(btrim(title)) between 1 and 500),
 description text not null check(length(description)<=20000),
 search_terms text[] not null default '{}' check(cardinality(search_terms)<=24),
 origin text not null check(origin in ('generated','manual','merchant')),
 updated_at timestamptz not null default now(),
 primary key(product_id,locale)
);
alter table wantiss_import_private.general_product_localizations enable row level security;
revoke all on wantiss_import_private.general_product_localizations from public,anon,authenticated,service_role;

create function wantiss_import_private.general_display_locale() returns text
language sql stable set search_path='' as $$
 select coalesce((select case lower(btrim(language))
   when 'fr' then 'fr' when 'français' then 'fr'
   when 'ht' then 'ht' when 'kreyòl ayisyen' then 'ht' when 'kreyòl' then 'ht'
   when 'es' then 'es' when 'español' then 'es'
   when 'zh-hans' then 'zh-Hans' when '简体中文' then 'zh-Hans'
   else 'en' end from public.user_settings where user_id=auth.uid()),'en')
$$;
revoke all on function wantiss_import_private.general_display_locale() from public,anon,authenticated,service_role;

-- Accent-insensitive Unicode search; preserve all non-Latin scripts.
create function wantiss_import_private.general_search_compact(p_text text) returns text
language sql immutable parallel safe set search_path='' as $$
 select regexp_replace(regexp_replace(lower(normalize(coalesce(p_text,''),NFD)),'[̀-ͯ]','','g'),'[[:space:][:punct:]]','','g')
$$;
revoke all on function wantiss_import_private.general_search_compact(text) from public,anon,authenticated,service_role;

create function wantiss_import_private.general_localized_search_rank(p_product uuid,p_source_title text,p_source_description text,p_query text) returns integer
language sql stable set search_path='' as $$
 with q as (
  select wantiss_import_private.general_search_compact(p_query) phrase,
   array(select distinct wantiss_import_private.general_search_compact(word) from regexp_split_to_table(btrim(p_query),'[[:space:]]+') word
    where wantiss_import_private.general_search_compact(word)<>'') tokens
 ), texts as (
  select p_source_title title,p_source_description description,'{}'::text[] terms
  union all
  select l.title,l.description,l.search_terms from wantiss_import_private.general_product_localizations l
   where l.product_id=p_product and l.source_title=p_source_title and l.source_description is not distinct from p_source_description
 ), matched as (
  select case
    when wantiss_import_private.general_search_compact(title)=q.phrase then 4
    when position(q.phrase in wantiss_import_private.general_search_compact(title))=1 then 3
    when position(q.phrase in wantiss_import_private.general_search_compact(title))>0 then 2
    else 1 end as rank
  from texts cross join q
  where q.phrase<>'' and cardinality(q.tokens) between 1 and 8
  and not exists(select 1 from unnest(q.tokens) t where position(t in wantiss_import_private.general_search_compact(concat_ws(' ',title,description,array_to_string(terms,' '))))=0)
 )
 select coalesce(max(rank),0) from matched
$$;
revoke all on function wantiss_import_private.general_localized_search_rank(uuid,text,text,text) from public,anon,authenticated,service_role;

-- Service-worker contract: only actual published source text; bounded batches; no buyer access.
create function public.wantiss_general_translation_pending(p_limit integer default 8) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'GENERAL_INVALID_TRANSLATION_BATCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select c.id,c.title,c.description,c.category,c.taxonomy_category_id,
   array(select lang from unnest(array['en','fr','ht','es','zh-Hans']) lang where not exists (
       select 1 from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.locale=lang
       and l.source_title=c.title and l.source_description is not distinct from c.description)) missing_locales
 from wantiss_import_private.general_catalogue c where c.status='published'
 and (select count(*) from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description)<5
 order by c.id limit p_limit
 ) x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_translation_pending(integer) from public,anon,authenticated;
grant execute on function public.wantiss_general_translation_pending(integer) to service_role;

create function public.wantiss_general_translation_save(p_product_id uuid,p_source_title text,p_source_description text,p_locale text,p_title text,p_description text,p_search_terms text[] default '{}') returns boolean
language plpgsql security definer set search_path='' as $$
declare row_source wantiss_import_private.general_catalogue%rowtype;
begin
 select * into row_source from wantiss_import_private.general_catalogue where id=p_product_id for update;
 if not found or row_source.status<>'published' or row_source.title is distinct from p_source_title or row_source.description is distinct from p_source_description then
 return false; end if;
 if p_locale is null or p_locale not in ('en','fr','ht','es','zh-Hans') or p_title is null or length(btrim(p_title)) not between 1 and 500 or p_description is null or length(p_description)>20000
 or (length(btrim(coalesce(p_source_description,'')))>0 and length(btrim(p_description))=0)
 or p_search_terms is null or cardinality(p_search_terms)>24 or exists(select 1 from unnest(p_search_terms) term where term is null or length(btrim(term)) not between 1 and 96)
 then raise exception 'GENERAL_INVALID_TRANSLATION' using errcode='22023'; end if;
 insert into wantiss_import_private.general_product_localizations(product_id,locale,source_title,source_description,title,description,search_terms,origin)
 values(p_product_id,p_locale,p_source_title,p_source_description,btrim(p_title),p_description,p_search_terms,'generated')
 on conflict(product_id,locale) do update set source_title=excluded.source_title,source_description=excluded.source_description,
 title=excluded.title,description=excluded.description,search_terms=excluded.search_terms,updated_at=now(),origin='generated'
 where general_product_localizations.origin='generated'
 or general_product_localizations.source_title is distinct from excluded.source_title
 or general_product_localizations.source_description is distinct from excluded.source_description;
 return found;
end $$;
revoke all on function public.wantiss_general_translation_save(uuid,text,text,text,text,text,text[]) from public,anon,authenticated;
grant execute on function public.wantiss_general_translation_save(uuid,text,text,text,text,text,text[]) to service_role;

CREATE OR REPLACE FUNCTION public.wantiss_general_product_cards(p_market_id uuid, p_product_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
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
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 cross join lateral wantiss_import_private.general_card_engagement(p_market_id,c.id) eng
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),p_product_ids,null))
) cards;
$function$;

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
 select c.id,c.business_id,b.name merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,c.first_published_at,
 (c.first_published_at <= now() and c.first_published_at > now()-interval '336 hours') is_new,
 case when p_recent then c.first_published_at else c.published_at end sort_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton where (p_business_id is null or c.business_id=p_business_id)
 and (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
   where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
 and (p_start is null or c.first_published_at>=p_start)
 and (p_end is null or c.first_published_at<p_end)
 and (not p_recent or c.first_published_at>=now()-interval '30 days')
 and (p_query is null or position(lower(btrim(p_query)) in lower(c.title||' '||c.category||' '||b.name))>0 or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
 and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),null,p_business_id))
 order by sort_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $function$;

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
  select v.id,v.business_id,v.merchant_name,coalesce(localized.title,v.title) as title,coalesce(localized.description,v.description) as description,v.title as source_title,v.description as source_description,localized.locale as display_locale,v.category,v.currency,p.price_minor,v.compare_at_minor,v.published_at,v.first_published_at,v.weight_grams,
   v.first_published_at>=now()-interval '30 days' is_new,p.skus
  from ranked v left join wantiss_import_private.general_product_localizations localized on localized.product_id=v.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=v.title and localized.source_description is not distinct from v.description cross join lateral (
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
end $function$;

CREATE OR REPLACE FUNCTION wantiss_search_private.market_search_v4(p_market_id uuid, p_query text, p_mode text, p_sort text, p_category text, p_color text, p_stock boolean, p_recent boolean, p_offset integer, p_limit integer, p_deals boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 or p_sort is null or p_sort not in ('relevance','sales','newest')
 or p_offset is null or p_offset not between 0 and 10000 or p_limit is null or p_limit not between 1 and 30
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
  select c.id,c.business_id,c.title,c.category,c.first_published_at,b.name merchant_name,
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
 ), scoped as materialized (
  select x.* from candidates x where p_mode<>'suggestions'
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
  select x.*,row_number() over(partition by business_id order by case when p_sort='sales' then units else 0 end desc,relevance desc,first_published_at desc,id) shop_rank
  from scored x
 ), page as materialized (
  select id,row_number() over(order by case when p_sort='sales' then units else 0 end desc,
   case when p_sort='newest' then first_published_at end desc,relevance desc,first_published_at desc,id) ordinal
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
end $function$;

CREATE OR REPLACE FUNCTION wantiss_search_private.market_search_v5(p_market_id uuid, p_query text, p_mode text, p_sort text, p_category text, p_color text, p_stock boolean, p_recent boolean, p_offset integer, p_limit integer, p_deals boolean, p_attributes jsonb, p_min_price bigint, p_max_price bigint, p_currency text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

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
 if cardinality(tokens)>8 or cardinality(tokens)=0 then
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
 ), scored as (
  select x.*,coalesce(s.units,0) units,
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
   left join affinity a on a.category=x.category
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
   case when learning then score+explore - least(shop_rank-1,10)*case when feedback_reason='variety' then 0.04 else 0.015 end else 0 end desc,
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

