create table wantiss_import_private.general_favs_shop_groups (
 id uuid primary key default gen_random_uuid(),
 buyer_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 name text not null check (char_length(name) between 1 and 40 and name=btrim(name)),
 created_at timestamptz not null default now(),
 unique(buyer_id,market_id,id)
);
create unique index general_favs_shop_groups_name on wantiss_import_private.general_favs_shop_groups(buyer_id,market_id,lower(name));
create table wantiss_import_private.general_favs_shop_metadata (
 buyer_id uuid not null,
 market_id uuid not null,
 business_id uuid not null,
 group_id uuid,
 note text not null default '' check(char_length(note)<=160 and note=btrim(note)),
 primary key(buyer_id,market_id,business_id),
 foreign key(buyer_id,market_id,business_id) references wantiss_import_private.general_followed_shops(buyer_id,market_id,business_id) on delete cascade,
 foreign key(buyer_id,market_id,group_id) references wantiss_import_private.general_favs_shop_groups(buyer_id,market_id,id)
);
create index general_favs_shop_metadata_group on wantiss_import_private.general_favs_shop_metadata(buyer_id,market_id,group_id) where group_id is not null;
alter table wantiss_import_private.general_favs_shop_groups enable row level security;
alter table wantiss_import_private.general_favs_shop_metadata enable row level security;
revoke all on wantiss_import_private.general_favs_shop_groups,wantiss_import_private.general_favs_shop_metadata from public,anon,authenticated,service_role;

create function public.wantiss_general_shop_groups(m uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if m is null or not exists(select 1 from public.wantiss_shopping_markets where market_id=m and is_listed) then raise exception 'GENERAL_INVALID_SHOP_GROUP';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'shop_count',(select count(*) from wantiss_import_private.general_favs_shop_metadata md where md.buyer_id=u and md.market_id=m and md.group_id=g.id)) order by lower(g.name),g.id)
 from wantiss_import_private.general_favs_shop_groups g where g.buyer_id=u and g.market_id=m),'[]'::jsonb);
end $$;

create function public.wantiss_general_shop_organize(m uuid,ids uuid[],p_action text,p_group uuid default null,p_text text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); target_group uuid; clean text:=btrim(coalesce(p_text,'')); n integer;
begin
 if m is null or not exists(select 1 from public.wantiss_shopping_markets where market_id=m and is_listed)
 or p_action is null or p_action not in ('assign','create_assign','note','delete_group') or ids is null or cardinality(ids)>100 or array_position(ids,null) is not null then raise exception 'GENERAL_INVALID_SHOP_ORGANIZATION';end if;
 perform pg_advisory_xact_lock(hashtextextended('general-prefs:'||u::text||':'||m::text,0));
 if p_action='delete_group' then
  if cardinality(ids)<>0 or p_group is null or not exists(select 1 from wantiss_import_private.general_favs_shop_groups g where g.buyer_id=u and g.market_id=m and g.id=p_group) then raise exception 'GENERAL_INVALID_SHOP_GROUP';end if;
  update wantiss_import_private.general_favs_shop_metadata set group_id=null where buyer_id=u and market_id=m and group_id=p_group;
  delete from wantiss_import_private.general_favs_shop_groups where buyer_id=u and market_id=m and id=p_group;
  return true;
 end if;
 select count(distinct x) into n from unnest(ids) x;
 if n<1 or (select count(*) from wantiss_import_private.general_followed_shops f where f.buyer_id=u and f.market_id=m and f.business_id=any(ids))<>n then raise exception 'GENERAL_FOLLOW_REQUIRED';end if;
 if p_action='note' then
  if n<>1 or char_length(clean)>160 then raise exception 'GENERAL_INVALID_SHOP_NOTE';end if;
  insert into wantiss_import_private.general_favs_shop_metadata(buyer_id,market_id,business_id,note)
  values(u,m,ids[1],clean) on conflict(buyer_id,market_id,business_id) do update set note=excluded.note;
  return true;
 end if;
 if p_action='create_assign' then
  if char_length(clean) not between 1 and 40 then raise exception 'GENERAL_INVALID_SHOP_GROUP';end if;
  select id into target_group from wantiss_import_private.general_favs_shop_groups where buyer_id=u and market_id=m and lower(name)=lower(clean);
  if target_group is null then
   if (select count(*) from wantiss_import_private.general_favs_shop_groups where buyer_id=u and market_id=m)>=50 then raise exception 'GENERAL_SHOP_GROUP_LIMIT';end if;
   insert into wantiss_import_private.general_favs_shop_groups(buyer_id,market_id,name) values(u,m,clean) returning id into target_group;
  end if;
 else
  target_group:=p_group;
  if target_group is not null and not exists(select 1 from wantiss_import_private.general_favs_shop_groups where buyer_id=u and market_id=m and id=target_group) then raise exception 'GENERAL_INVALID_SHOP_GROUP';end if;
 end if;
 insert into wantiss_import_private.general_favs_shop_metadata(buyer_id,market_id,business_id,group_id)
 select u,m,x,target_group from (select distinct unnest(ids) x) ids
 on conflict(buyer_id,market_id,business_id) do update set group_id=excluded.group_id;
 return true;
end $$;
revoke all on function public.wantiss_general_shop_groups(uuid),public.wantiss_general_shop_organize(uuid,uuid[],text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_groups(uuid),public.wantiss_general_shop_organize(uuid,uuid[],text,uuid,text) to authenticated;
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
end $function$;
