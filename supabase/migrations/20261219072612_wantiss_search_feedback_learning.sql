-- Private, market-scoped search learning. Original v5 stays installed for old clients.
create table wantiss_search_private.personalization_settings(
 buyer_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 enabled boolean not null default true,
 reset_at timestamptz not null default '-infinity',
 primary key(buyer_id,market_id));
create table wantiss_search_private.recommendation_rollout(
 singleton boolean primary key default true check(singleton),
 active_percent integer not null check(active_percent between 0 and 90));
insert into wantiss_search_private.recommendation_rollout values(true,25);
create table wantiss_search_private.search_sessions(
 id uuid primary key default gen_random_uuid(),
 buyer_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 intent_hash text not null, context_hash text not null, mode text not null, sort text not null,
 treatment boolean not null, created_at timestamptz not null default now(),
 ranked_ids uuid[] check(cardinality(ranked_ids)<=10031));
create index search_sessions_owner_idx on wantiss_search_private.search_sessions(buyer_id,market_id,created_at desc);
create index search_sessions_intent_idx on wantiss_search_private.search_sessions(buyer_id,market_id,intent_hash,created_at desc);
create index search_sessions_expiry_idx on wantiss_search_private.search_sessions(created_at);
create table wantiss_search_private.search_results(
 session_id uuid not null references wantiss_search_private.search_sessions(id) on delete cascade,
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 10031),
 first_impression_at timestamptz, clicked_at timestamptz,
 price_minor bigint not null, currency text not null,
 primary key(session_id,product_id));
create table wantiss_search_private.search_feedback(
 session_id uuid primary key references wantiss_search_private.search_sessions(id) on delete cascade,
 operation_id uuid not null unique,
 rating smallint not null check(rating between 1 and 5),
 reason text not null check(reason in ('satisfied','irrelevant','wrong_category','price','variety','unavailable','other')),
 helpful boolean, created_at timestamptz not null default now());
alter table wantiss_search_private.personalization_settings enable row level security;
alter table wantiss_search_private.recommendation_rollout enable row level security;
alter table wantiss_search_private.search_sessions enable row level security;
alter table wantiss_search_private.search_results enable row level security;
alter table wantiss_search_private.search_feedback enable row level security;
revoke all on wantiss_search_private.personalization_settings,wantiss_search_private.recommendation_rollout,wantiss_search_private.search_sessions,wantiss_search_private.search_results,wantiss_search_private.search_feedback from public,anon,authenticated,service_role;
-- Security-definer implementation is private; public facade is security invoker.
create function wantiss_search_private.search_actor(m uuid) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=m and is_listed) then
  raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023';end if;
 return u;
end $$;
revoke all on function wantiss_search_private.search_actor(uuid) from public,anon,authenticated,service_role;
create function wantiss_search_private.search_personalization(m uuid, action text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=wantiss_search_private.search_actor(m); active boolean;
begin
 if action not in ('get','enable','disable','reset') or action is null then raise exception 'INVALID_ACTION' using errcode='22023';end if;
 if action<>'get' then
  perform pg_advisory_xact_lock(hashtextextended(u::text||m::text,0));
  insert into wantiss_search_private.personalization_settings(buyer_id,market_id,enabled,reset_at)
    values(u,m,action<>'disable',now())
  on conflict(buyer_id,market_id) do update set
   enabled=case when action='reset' then personalization_settings.enabled else excluded.enabled end,
   reset_at=now();
  delete from wantiss_search_private.search_sessions where buyer_id=u and market_id=m;
 end if;
 select enabled into active from wantiss_search_private.personalization_settings where buyer_id=u and market_id=m;
 return coalesce(active,true);
end $$;
revoke all on function wantiss_search_private.search_personalization(uuid,text) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.search_personalization(uuid,text) to authenticated;
create function public.wantiss_search_personalization(p_market_id uuid,p_action text default 'get') returns boolean
language sql volatile security invoker set search_path='' as $$
 select wantiss_search_private.search_personalization(p_market_id,p_action)
$$;
revoke all on function public.wantiss_search_personalization(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_search_personalization(uuid,text) to authenticated;

create function wantiss_search_private.search_activity(m uuid,s uuid,ids uuid[],clicked boolean) returns integer
language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=wantiss_search_private.search_actor(m); n integer;
begin
 if cardinality(ids) not between 1 and 30 or ids is null or clicked is null then raise exception 'INVALID_ACTIVITY' using errcode='22023';end if;
 if not exists(select 1 from wantiss_search_private.search_sessions x where x.id=s and x.buyer_id=u and x.market_id=m and x.created_at>now()-interval '1 day') then return 0; end if;
 update wantiss_search_private.search_results r set first_impression_at=coalesce(r.first_impression_at,now()),
  clicked_at=case when clicked then coalesce(r.clicked_at,now()) else r.clicked_at end
 where r.session_id=s and r.product_id=any(ids)
 and (r.first_impression_at is null or clicked and r.clicked_at is null)
 and exists(select 1 from wantiss_import_private.general_catalogue c where c.id=r.product_id
  and wantiss_import_private.catalogue_visible(c.id,m,u)
  and not exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=u));
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function wantiss_search_private.search_activity(uuid,uuid,uuid[],boolean) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.search_activity(uuid,uuid,uuid[],boolean) to authenticated;
create function public.wantiss_search_activity(p_market_id uuid,p_session_id uuid,p_product_ids uuid[],p_clicked boolean default false) returns integer
language sql volatile security invoker set search_path='' as $$
 select wantiss_search_private.search_activity(p_market_id,p_session_id,p_product_ids,p_clicked)
$$;
revoke all on function public.wantiss_search_activity(uuid,uuid,uuid[],boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_search_activity(uuid,uuid,uuid[],boolean) to authenticated;

create function wantiss_search_private.submit_feedback(m uuid,s uuid,op uuid,r integer,why text,help boolean) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=wantiss_search_private.search_actor(m); prior wantiss_search_private.search_feedback%rowtype;
begin
 if op is null or r is null or r not between 1 and 5 or why is null or why not in ('satisfied','irrelevant','wrong_category','price','variety','unavailable','other') then raise exception 'INVALID_FEEDBACK' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||m::text,0));
 if not exists(select 1 from wantiss_search_private.search_sessions x where x.id=s and x.buyer_id=u and x.market_id=m and x.created_at>now()-interval '7 days') then
  raise exception 'SEARCH_SESSION_UNAVAILABLE' using errcode='22023';end if;
 select f.* into prior from wantiss_search_private.search_feedback f where f.session_id=s;
 if found then
  if prior.operation_id=op and prior.rating=r and prior.reason=why and prior.helpful is not distinct from help then return true;end if;
  raise exception 'SEARCH_ALREADY_RATED' using errcode='22023';
 end if;
 if (select count(*) from wantiss_search_private.search_feedback f join wantiss_search_private.search_sessions x on x.id=f.session_id where x.buyer_id=u and x.market_id=m and f.created_at>now()-interval '1 day')>=20 then
  raise exception 'FEEDBACK_LIMIT' using errcode='22023';end if;
 insert into wantiss_search_private.search_feedback(session_id,operation_id,rating,reason,helpful) values(s,op,r,why,help);
 return true;
end $$;
revoke all on function wantiss_search_private.submit_feedback(uuid,uuid,uuid,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.submit_feedback(uuid,uuid,uuid,integer,text,boolean) to authenticated;
create function public.wantiss_search_submit_feedback(p_market_id uuid,p_session_id uuid,p_operation_id uuid,p_rating integer,p_reason text,p_helpful boolean default null) returns boolean
language sql volatile security invoker set search_path='' as $$
 select wantiss_search_private.submit_feedback(p_market_id,p_session_id,p_operation_id,p_rating,p_reason,p_helpful)
$$;
revoke all on function public.wantiss_search_submit_feedback(uuid,uuid,uuid,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_search_submit_feedback(uuid,uuid,uuid,integer,text,boolean) to authenticated;

-- Staff-only aggregate report; no raw query, comment, customer or session IDs.
create view wantiss_search_private.feedback_daily as
 select x.market_id,date_trunc('day',f.created_at)::date as report_day,x.treatment,f.reason,count(*) submissions,count(distinct x.buyer_id) accounts,avg(f.rating) avg_rating
 from wantiss_search_private.search_feedback f join wantiss_search_private.search_sessions x on x.id=f.session_id
 group by 1,2,3,4 having count(distinct x.buyer_id)>=30;
revoke all on wantiss_search_private.feedback_daily from public,anon,authenticated,service_role;
create function wantiss_search_private.prune_search_sessions() returns void
language sql volatile security definer set search_path='' as $$
 update wantiss_search_private.search_sessions set ranked_ids=null where ranked_ids is not null and created_at<now()-interval '1 day';
 delete from wantiss_search_private.search_sessions where created_at<now()-interval '30 days';
$$;
revoke all on function wantiss_search_private.prune_search_sessions() from public,anon,authenticated,service_role;
do $$ begin
 if to_regnamespace('cron') is not null then
  perform cron.schedule('wantiss-search-feedback-retention','32 3 * * *','select wantiss_search_private.prune_search_sessions()');
 end if;
end $$;

CREATE OR REPLACE FUNCTION wantiss_search_private.market_search_v6(p_market_id uuid, p_query text, p_mode text, p_sort text, p_category text, p_color text, p_stock boolean, p_recent boolean, p_offset integer, p_limit integer, p_deals boolean, p_attributes jsonb, p_min_price bigint, p_max_price bigint, p_currency text, p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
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


revoke all on function wantiss_search_private.market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid) from public,anon,authenticated,service_role;
grant execute on function wantiss_search_private.market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid) to authenticated;
create function public.wantiss_market_search_v6(
 p_market_id uuid,p_query text,p_mode text default 'products',p_sort text default 'relevance',p_category text default null,p_color text default null,p_stock boolean default false,p_recent boolean default false,p_offset integer default 0,p_limit integer default 24,p_deals boolean default false,p_attributes jsonb default '{}'::jsonb,p_min_price bigint default null,p_max_price bigint default null,p_currency text default null,p_session_id uuid default null
) returns jsonb language sql volatile security invoker set search_path='' as $$
 select wantiss_search_private.market_search_v6(p_market_id,p_query,p_mode,p_sort,p_category,p_color,p_stock,p_recent,p_offset,p_limit,p_deals,p_attributes,p_min_price,p_max_price,p_currency,p_session_id)
$$;
revoke all on function public.wantiss_market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid) to authenticated;
