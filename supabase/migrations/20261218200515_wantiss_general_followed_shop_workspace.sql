create index if not exists general_followed_shops_directory on wantiss_import_private.general_followed_shops(market_id,business_id);
create index if not exists general_favs_visits_directory on wantiss_import_private.general_favs_visits(market_id,user_id,visit_day,business_id);
create index if not exists general_orders_directory on wantiss_import_private.general_orders(customer_id,market_id,business_id) where state='delivered' and payment_state='paid';

create function public.wantiss_general_shop_directory(m uuid,p_tab text,p_query text default '',p_category text default null,p_status text default 'all',p_sort text default 'recent',p_seasonal boolean default false,p_delivery boolean default false,p_offset integer default 0,p_related uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); result jsonb; addr public.user_addresses%rowtype; market_country text;
begin
 select country_code into market_country from public.wantiss_shopping_markets where market_id=m and is_listed;
 if not found or p_tab is null or p_tab not in ('following','recommended','frequent','purchased','delivery')
 or p_status is null or p_status not in ('all','new','offers','live','special')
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
 max(c.published_at) as activity,count(*) filter(where c.published_at>=now()-interval '30 days') as new_count,bool_or(c.offer) as offer,
 bool_or(strpos(lower(c.title),lower(btrim(coalesce(p_query,''))))>0) as product_match
 from catalogue c group by c.business_id
 ), following as materialized (
 select s.business_id,s.created_at from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u
 ), universe as (
 select business_id from aggregate_products union select business_id from following
 union select o.business_id from wantiss_import_private.general_orders o where o.market_id=m and o.customer_id=u and o.state='delivered' and o.payment_state='paid'
 ), shop_rows as materialized (
 select b.id business_id,b.name,b.logo_url,ap.ids[1:4] product_ids,coalesce(ap.categories,array[]::text[]) categories,
 ap.ids is not null as available,f.created_at followed_at,coalesce(ap.new_count,0) new_count,coalesce(ap.offer,false) offer,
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
 and case p_status when 'new' then r.new_count>0 when 'offers' then r.offer when 'live' then r.live when 'special' then r.special else true end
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
 'has_address',addr.id is not null) into result;
 return result;
end $$;
revoke all on function public.wantiss_general_shop_directory(uuid,text,text,text,text,text,boolean,boolean,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_directory(uuid,text,text,text,text,text,boolean,boolean,integer,uuid) to authenticated;

create function public.wantiss_general_shop_directory_action(m uuid,ids uuid[],p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); b uuid;
begin
 if m is null or not exists(select 1 from public.wantiss_shopping_markets where market_id=m and is_listed)
 or ids is null or cardinality(ids) not between 1 and 50 or array_position(ids,null) is not null
 or p_action is null or p_action not in ('follow','unfollow','special','unspecial') then raise exception 'GENERAL_INVALID_SHOP_ACTION';end if;
 perform pg_advisory_xact_lock(hashtextextended('general-prefs:'||u::text||':'||m::text,0));
 for b in select distinct unnest(ids) order by 1 loop
 if p_action in ('follow','unfollow') then
  perform public.wantiss_general_preference_change(m,'follow',b,p_action='follow',null);
 end if;
 if p_action='special' then
  if not exists(select 1 from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u and s.business_id=b) then raise exception 'GENERAL_FOLLOW_REQUIRED';end if;
  insert into wantiss_import_private.general_favs_preferences(market_id,user_id,kind,target) values(m,u,'special','shop:'||b) on conflict do nothing;
 elsif p_action in ('unfollow','unspecial') then
  delete from wantiss_import_private.general_favs_preferences s where s.market_id=m and s.user_id=u and s.kind='special' and s.target='shop:'||b;
 end if;
 end loop;
 return true;
end $$;
revoke all on function public.wantiss_general_shop_directory_action(uuid,uuid[],text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_directory_action(uuid,uuid[],text) to authenticated;

create function wantiss_import_private.general_followed_shop_clear_special()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from wantiss_import_private.general_favs_preferences p where p.market_id=old.market_id and p.user_id=old.buyer_id and p.kind='special' and p.target='shop:'||old.business_id;
 return old;
end $$;
revoke all on function wantiss_import_private.general_followed_shop_clear_special() from public,anon,authenticated,service_role;
create trigger general_followed_shop_clear_special after delete on wantiss_import_private.general_followed_shops for each row execute function wantiss_import_private.general_followed_shop_clear_special();
