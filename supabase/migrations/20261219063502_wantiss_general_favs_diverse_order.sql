CREATE OR REPLACE FUNCTION public.wantiss_general_favs(m uuid, f text DEFAULT 'all'::text, cat text DEFAULT NULL::text, seller uuid DEFAULT NULL::uuid, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 ), eligible as (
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
 ), ranked as (
 select e.*,
 row_number() over(partition by coalesce(e.business_id::text,e.author_key) order by (e.following and e.special) desc,e.following desc,e.published_at desc,e.id) as shop_round,
 max(case when e.following and e.special then 2 when e.following then 1 else 0 end) over(partition by coalesce(e.business_id::text,e.author_key)) as shop_priority,
 md5(u::text||':'||m::text||':'||coalesce(e.business_id::text,e.author_key)||':'||((now() at time zone 'UTC')::date)::text) as shop_shuffle
 from eligible e
 ), page as (
 select r.* from ranked r order by r.shop_round,r.shop_priority desc,r.shop_shuffle,r.business_id,r.id offset p_offset limit 20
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
 'posts',coalesce((select jsonb_agg((to_jsonb(p)-'shop_round'-'shop_priority'-'shop_shuffle')||jsonb_build_object(
  'display_layout',d.display_layout,'display_product_ids',d.display_product_ids,
  'views',(select count(*) from wantiss_import_private.general_favs_views v where v.market_id=m and v.post_id=p.id),
  'likes',(select count(*) from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id),
  'own',p.author_id=u,
  'liked',exists(select 1 from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id and v.user_id=u),
  'latest_comment',(select jsonb_build_object('body',v.body,'author',case when v.user_id=u then 'You' else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end)
    from wantiss_import_private.general_favs_comments v left join public.profiles pr on pr.id=v.user_id
    where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id) order by v.created_at desc,v.id desc limit 1),
  'comments',(select count(*) from wantiss_import_private.general_favs_comments v where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id))
 ) order by p.shop_round,p.shop_priority desc,p.shop_shuffle,p.business_id,p.id) from page p join presentation d on d.id=p.id),'[]'::jsonb),
 'shops',case when p_offset=0 then coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at desc) from (
  select s.business_id,b.name,b.logo_url,s.created_at,(select x.product_ids[1] from source x where x.business_id=s.business_id order by x.published_at desc,x.id limit 1) product_id,
  (select count(*) from source x where x.business_id=s.business_id and not x.authored and x.published_at>=now()-interval '30 days') new_count,
  exists(select 1 from source x where x.business_id=s.business_id and x.live_url is not null) live,
  -- A shop qualifies when any authorized catalogue product has at least two ready photos.
  exists(select 1 from source x where x.business_id=s.business_id and not x.authored
   and exists(select 1 from wantiss_import_private.general_catalogue_media a
     join wantiss_import_private.general_media gm on gm.id=a.media_id and gm.state='ready'
     where a.product_id=x.id offset 1 limit 1)) photo_motion
  from wantiss_import_private.general_followed_shops s join public.businesses b on b.id=s.business_id
  where s.buyer_id=u and s.market_id=m and exists(select 1 from source x where x.business_id=s.business_id)
 ) z),'[]'::jsonb) else '[]'::jsonb end,
 'categories',case when p_offset=0 then coalesce((select jsonb_agg(t.category order by t.category) from (select distinct category from source)t),'[]'::jsonb) else '[]'::jsonb end,
 'moderator',public.wantiss_has_permission('importer.moderation.review','manage')
 ) into result;
 return result;
end $function$;
