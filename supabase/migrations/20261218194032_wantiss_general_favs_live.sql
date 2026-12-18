-- General Favs: market-scoped product publications, authored publications and engagement.
-- No fixture rows, checkout permissions, or public table grants.
create table wantiss_import_private.general_favs_posts (
 id uuid primary key, market_id uuid not null references public.wantiss_shopping_markets(market_id),
 author_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.businesses(id),
 kind text not null check(kind in ('merchant','creator','buyer')),
 layout text not null check(layout in ('portrait','mosaic2','mosaic3','prices')),
 caption text not null check(length(btrim(caption)) between 1 and 1000),
 product_ids uuid[] not null check(cardinality(product_ids) between 1 and 6),
 seasonal boolean not null default false, teaser boolean not null default false,
 state text not null default 'pending' check(state in ('pending','approved','rejected','withdrawn')),
 live_url text, live_started_at timestamptz, live_until timestamptz,
 check(live_url is null or kind='merchant'),
 check(live_until is null or live_started_at is not null and live_until>live_started_at),
 created_at timestamptz not null default now(),
 moderated_at timestamptz, moderated_by uuid references auth.users(id), moderation_reason text
);
create index general_favs_posts_market on wantiss_import_private.general_favs_posts(market_id,state,created_at desc,id);
create index general_favs_posts_author on wantiss_import_private.general_favs_posts(author_id,created_at desc);
create table wantiss_import_private.general_favs_likes (
 market_id uuid not null, post_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(market_id,post_id,user_id)
);
create table wantiss_import_private.general_favs_comments (
 id uuid primary key, market_id uuid not null, post_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 200),
 reply_to uuid references wantiss_import_private.general_favs_comments(id) on delete set null,
 created_at timestamptz not null default now(), hidden boolean not null default false
);
create index general_favs_comment_thread on wantiss_import_private.general_favs_comments(market_id,post_id,created_at,id);
create index general_favs_comment_author on wantiss_import_private.general_favs_comments(user_id,created_at desc);
create table wantiss_import_private.general_favs_comment_likes (
 comment_id uuid not null references wantiss_import_private.general_favs_comments(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, primary key(comment_id,user_id)
);
create table wantiss_import_private.general_favs_views (
 market_id uuid not null, post_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 primary key(market_id,post_id,user_id)
);
create table wantiss_import_private.general_favs_preferences (
 market_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('special','post','author','collection')),
 target text not null, primary key(market_id,user_id,kind,target)
);
create table wantiss_import_private.general_favs_visits (
 market_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.businesses(id), visit_day date not null default current_date,
 primary key(market_id,user_id,business_id,visit_day)
);
create table wantiss_import_private.general_favs_reports (
 market_id uuid not null, target_id uuid not null, target_kind text not null check(target_kind in ('post','comment')),
 user_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(length(btrim(reason)) between 3 and 200),
 created_at timestamptz not null default now(), resolved_at timestamptz,
 primary key(market_id,target_kind,target_id,user_id)
);
create table wantiss_import_private.general_favs_suppressed (
 market_id uuid not null, post_id uuid not null, moderator_id uuid not null references auth.users(id),
 reason text not null, created_at timestamptz not null default now(), primary key(market_id,post_id)
);
do $$ declare t text; begin
 foreach t in array array['general_favs_posts','general_favs_likes','general_favs_comments','general_favs_comment_likes','general_favs_views','general_favs_preferences','general_favs_visits','general_favs_reports','general_favs_suppressed'] loop
  execute format('alter table wantiss_import_private.%I enable row level security',t);
  execute format('revoke all on wantiss_import_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function wantiss_import_private.general_favs_actor() returns uuid
language plpgsql stable set search_path='' as $$
begin
 if coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 return wantiss_import_private.general_engagement_actor();
end $$;
revoke all on function wantiss_import_private.general_favs_actor() from public,anon,authenticated,service_role;
create function wantiss_import_private.general_favs_blocked(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from public.user_friendships f where f.status='blocked'
 and ((f.requester_id=a and f.recipient_id=b) or (f.requester_id=b and f.recipient_id=a)))
$$;
create function wantiss_import_private.general_favs_purchased(u uuid,m uuid,ids uuid[]) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from wantiss_import_private.general_orders o
 join wantiss_import_private.general_order_lines l on l.order_id=o.id
 join wantiss_import_private.general_catalogue_skus s on s.id=l.sku_id
 where o.customer_id=u and o.market_id=m and o.state='delivered' and o.payment_state='paid' and s.product_id=any(ids))
$$;

-- A catalogue publication is a real product update, not an invented merchant social post.
-- Source ID is the product UUID for automatic updates; authored UUIDs are checked for collisions.
create function wantiss_import_private.general_favs_sources(m uuid,u uuid)
returns table(id uuid,business_id uuid,author_id uuid,author_key text,author_name text,avatar_url text,kind text,layout text,caption text,product_ids uuid[],published_at timestamptz,seasonal boolean,teaser boolean,authored boolean,category text,live_url text)
language sql stable set search_path='' as $$
 select c.id,c.business_id,null::uuid,'shop:'||c.business_id,b.name,b.logo_url,'merchant','portrait',
  c.title,array[c.id],coalesce(p.published_at,c.published_at),false,false,false,c.category,null::text
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
 left join wantiss_import_private.general_publications p on p.product_id=c.id and p.market_id=m
 where c.status='published' and (p.product_id is not null or c.market_id=m) and c.published_at is not null
 and wantiss_import_private.catalogue_visible(c.id,m,u)
 and not exists(select 1 from wantiss_import_private.general_favs_suppressed s where s.market_id=m and s.post_id=c.id)
 union all
 select x.id,x.business_id,x.author_id,case when x.kind='merchant' then 'shop:'||x.business_id else 'member:'||x.author_id end,
  case when x.kind='merchant' then b.name else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end,
  case when x.kind='merchant' then b.logo_url else pr.avatar_url end,x.kind,x.layout,x.caption,x.product_ids,
  coalesce(x.moderated_at,x.created_at),x.seasonal,x.teaser,true,c.category,case when x.live_started_at<=now() and x.live_until>now() then x.live_url end
 from wantiss_import_private.general_favs_posts x join public.businesses b on b.id=x.business_id
 left join public.profiles pr on pr.id=x.author_id
 join wantiss_import_private.general_catalogue c on c.id=x.product_ids[1]
 where x.market_id=m and x.state='approved'
 and wantiss_import_private.account_allowed(x.author_id)
 and not wantiss_import_private.general_favs_blocked(u,x.author_id)
 and (x.kind<>'merchant' or wantiss_import_private.general_member(x.business_id,x.author_id))
 and not exists(select 1 from unnest(x.product_ids) pid where not wantiss_import_private.catalogue_visible(pid,m,u))
$$;
create function wantiss_import_private.general_favs_require_post(m uuid,u uuid,p uuid)
returns void language plpgsql stable set search_path='' as $$
begin
 if not exists(select 1 from wantiss_import_private.general_favs_sources(m,u) x where x.id=p) then
  raise exception 'GENERAL_PUBLICATION_UNAVAILABLE' using errcode='42501';
 end if;
end $$;
revoke all on function wantiss_import_private.general_favs_blocked(uuid,uuid),wantiss_import_private.general_favs_purchased(uuid,uuid,uuid[]),wantiss_import_private.general_favs_sources(uuid,uuid),wantiss_import_private.general_favs_require_post(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function public.wantiss_general_favs(m uuid,f text default 'all',cat text default null,seller uuid default null,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); result jsonb;
begin
 if m is null or f is null or f not in ('all','new','activity','preview','seasonal','category','live','purchased','special','frequent','offers')
 or p_offset is null or p_offset not between 0 and 50000 then raise exception 'GENERAL_INVALID_FEED';end if;
 with source as materialized (select * from wantiss_import_private.general_favs_sources(m,u)),
 enriched as (
 select x.*,
  case when x.kind='merchant' then exists(select 1 from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u and s.business_id=x.business_id)
  else exists(select 1 from public.wantiss_follows s where s.follower_id=u and s.followed_id=x.author_id) end as following,
  exists(select 1 from wantiss_import_private.general_favs_preferences s where s.market_id=m and s.user_id=u and s.kind='special' and s.target=x.author_key) as special,
  exists(select 1 from wantiss_import_private.general_product_promotions p where p.product_id=any(x.product_ids) and p.enabled and p.starts_at<=now() and p.ends_at>now()) as offer,
  wantiss_import_private.general_favs_purchased(u,m,x.product_ids) as purchased,
  (select count(*) from wantiss_import_private.general_favs_visits s where s.market_id=m and s.user_id=u and s.business_id=x.business_id and s.visit_day>=current_date-30)>=2 as frequent
 from source x where (seller is null or x.business_id=seller)
 and not exists(select 1 from wantiss_import_private.general_favs_preferences p where p.market_id=m and p.user_id=u and
 ((p.kind='post' and p.target=x.id::text) or (p.kind='author' and p.target=x.author_key) or (p.kind='collection' and p.target=x.author_key||':'||x.category)))
 ), page as (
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
 order by e.following desc,e.published_at desc,e.id offset p_offset limit 20
 )
 select jsonb_build_object(
 'posts',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object(
  'views',(select count(*) from wantiss_import_private.general_favs_views v where v.market_id=m and v.post_id=p.id),
  'likes',(select count(*) from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id),
  'own',p.author_id=u,
  'liked',exists(select 1 from wantiss_import_private.general_favs_likes v where v.market_id=m and v.post_id=p.id and v.user_id=u),
  'latest_comment',(select jsonb_build_object('body',v.body,'author',case when v.user_id=u then 'You' else coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') end)
    from wantiss_import_private.general_favs_comments v left join public.profiles pr on pr.id=v.user_id
    where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id) order by v.created_at desc,v.id desc limit 1),
  'comments',(select count(*) from wantiss_import_private.general_favs_comments v where v.market_id=m and v.post_id=p.id and not v.hidden and wantiss_import_private.account_allowed(v.user_id) and not wantiss_import_private.general_favs_blocked(u,v.user_id))
 ) order by p.following desc,p.published_at desc,p.id) from page p),'[]'::jsonb),
 'shops',case when p_offset=0 then coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at desc) from (
  select s.business_id,b.name,b.logo_url,s.created_at,(select x.product_ids[1] from source x where x.business_id=s.business_id order by x.published_at desc,x.id limit 1) product_id,
  (select count(*) from source x where x.business_id=s.business_id and not x.authored and x.published_at>=now()-interval '30 days') new_count,
  exists(select 1 from source x where x.business_id=s.business_id and x.live_url is not null) live
  from wantiss_import_private.general_followed_shops s join public.businesses b on b.id=s.business_id
  where s.buyer_id=u and s.market_id=m and exists(select 1 from source x where x.business_id=s.business_id)
 ) z),'[]'::jsonb) else '[]'::jsonb end,
 'categories',case when p_offset=0 then coalesce((select jsonb_agg(t.category order by t.category) from (select distinct category from source)t),'[]'::jsonb) else '[]'::jsonb end,
 'moderator',public.wantiss_has_permission('importer.moderation.review','manage')
 ) into result;
 return result;
end $$;

create function public.wantiss_general_favs_engage(m uuid,p uuid,action text,enabled boolean default true)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); x record;
begin
 select * into x from wantiss_import_private.general_favs_sources(m,u) where id=p;
 if not found then raise exception 'GENERAL_PUBLICATION_UNAVAILABLE' using errcode='42501';end if;
 if enabled is null then raise exception 'GENERAL_INVALID_ACTION';end if;
 if action='like' then
  if enabled then insert into wantiss_import_private.general_favs_likes(market_id,post_id,user_id) values(m,p,u) on conflict do nothing;
  else delete from wantiss_import_private.general_favs_likes where market_id=m and post_id=p and user_id=u; end if;
 elsif action='follow' then
  if x.kind='merchant' then perform public.wantiss_general_preference_change(m,'follow',x.business_id,enabled,null);
  elsif x.author_id<>u then
   perform public.wantiss_connection_action(x.author_id,case when enabled then 'follow' else 'unfollow' end);
  end if;
  if not enabled then delete from wantiss_import_private.general_favs_preferences where market_id=m and user_id=u and kind='special' and target=x.author_key;end if;
 elsif action='special' then
  if x.kind<>'merchant' or not exists(select 1 from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u and s.business_id=x.business_id) then raise exception 'GENERAL_FOLLOW_REQUIRED';end if;
  if enabled then insert into wantiss_import_private.general_favs_preferences values(m,u,'special',x.author_key) on conflict do nothing;
  else delete from wantiss_import_private.general_favs_preferences where market_id=m and user_id=u and kind='special' and target=x.author_key;end if;
 elsif action in ('seen','quality','author','collection') then
  insert into wantiss_import_private.general_favs_preferences values(m,u,case when action in ('seen','quality') then 'post' else action end,
   case when action in ('seen','quality') then p::text when action='collection' then x.author_key||':'||x.category else x.author_key end) on conflict do nothing;
 else raise exception 'GENERAL_INVALID_ACTION';end if;
 return true;
end $$;
create function public.wantiss_general_favs_views(m uuid,ids uuid[])
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if ids is null or cardinality(ids) not between 1 and 30 then raise exception 'GENERAL_INVALID_VIEWS';end if;
 insert into wantiss_import_private.general_favs_views(market_id,post_id,user_id)
 select m,x.id,u from wantiss_import_private.general_favs_sources(m,u)x where x.id=any(ids) on conflict do nothing;
 return true;
end $$;
create function public.wantiss_general_favs_visit(m uuid,b uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 if not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=b and wantiss_import_private.catalogue_visible(c.id,m,u)) then raise exception 'GENERAL_SHOP_UNAVAILABLE' using errcode='42501'; end if;
 insert into wantiss_import_private.general_favs_visits(market_id,user_id,business_id) values(m,u,b) on conflict do nothing;
 return true;
end $$;
create function public.wantiss_general_favs_comments(m uuid,p uuid,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); ids uuid[];
begin
 perform wantiss_import_private.general_favs_require_post(m,u,p);
 if p_offset is null or p_offset not between 0 and 10000 then raise exception 'GENERAL_INVALID_PAGE';end if;
 select product_ids into ids from wantiss_import_private.general_favs_sources(m,u) where id=p;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (
 select c.id,c.body,c.created_at,c.user_id=u as own,
  coalesce(nullif(trim(pr.profile_nickname),''),nullif(trim(pr.full_name),''),'Wantiss member') author,
  wantiss_import_private.general_favs_purchased(c.user_id,m,ids) purchased,
  case when r.id is not null and not r.hidden and not wantiss_import_private.general_favs_blocked(u,r.user_id) then coalesce(nullif(trim(rp.profile_nickname),''),nullif(trim(rp.full_name),''),'Wantiss member') end reply_to,
  exists(select 1 from wantiss_import_private.general_favs_comment_likes l where l.comment_id=c.id and l.user_id=u) liked
 from wantiss_import_private.general_favs_comments c left join public.profiles pr on pr.id=c.user_id
 left join wantiss_import_private.general_favs_comments r on r.id=c.reply_to left join public.profiles rp on rp.id=r.user_id
 where c.market_id=m and c.post_id=p and not c.hidden and wantiss_import_private.account_allowed(c.user_id) and not wantiss_import_private.general_favs_blocked(u,c.user_id)
 order by c.created_at,c.id offset p_offset limit 50) z),'[]'::jsonb);
end $$;
create function public.wantiss_general_favs_comment(m uuid,p uuid,i uuid,body text,parent uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 perform wantiss_import_private.general_favs_require_post(m,u,p);
 if i is null or body is null or length(trim(body)) not between 1 and 200 then raise exception 'GENERAL_INVALID_COMMENT';end if;
 if exists(select 1 from wantiss_import_private.general_favs_comments c where c.id=i and c.user_id=u and c.market_id=m and c.post_id=p and c.body=trim(wantiss_general_favs_comment.body) and c.reply_to is not distinct from parent) then return i;end if;
 perform pg_advisory_xact_lock(hashtextextended('favs-comment:'||u,0));
 if (select count(*) from wantiss_import_private.general_favs_comments c where c.user_id=u and c.created_at>now()-interval '1 minute')>=5 then raise exception 'GENERAL_COMMENT_RATE';end if;
 if parent is not null and not exists(select 1 from wantiss_import_private.general_favs_comments c where c.id=parent and c.market_id=m and c.post_id=p and not c.hidden and not wantiss_import_private.general_favs_blocked(u,c.user_id)) then raise exception 'GENERAL_INVALID_REPLY';end if;
 insert into wantiss_import_private.general_favs_comments(id,market_id,post_id,user_id,body,reply_to) values(i,m,p,u,trim(body),parent);
 return i;
end $$;
create function public.wantiss_general_favs_comment_action(m uuid,p uuid,i uuid,action text,enabled boolean default true)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); c record;
begin
 perform wantiss_import_private.general_favs_require_post(m,u,p);
 select * into c from wantiss_import_private.general_favs_comments where id=i and market_id=m and post_id=p and not hidden;
 if not found or wantiss_import_private.general_favs_blocked(u,c.user_id) then raise exception 'GENERAL_COMMENT_UNAVAILABLE' using errcode='42501';end if;
 if action='like' and enabled is not null then
  if enabled then insert into wantiss_import_private.general_favs_comment_likes values(i,u) on conflict do nothing;
  else delete from wantiss_import_private.general_favs_comment_likes where comment_id=i and user_id=u;end if;
 elsif action='delete' and c.user_id=u then update wantiss_import_private.general_favs_comments set hidden=true where id=i;
 else raise exception 'GENERAL_INVALID_ACTION' using errcode='42501';end if;
 return true;
end $$;
create function public.wantiss_general_favs_publish(m uuid,i uuid,ids uuid[],caption text,kind text,layout text,seasonal boolean default false,teaser boolean default false,stream_url text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); b uuid;
begin
 if i is null or m is null or ids is null or cardinality(ids) not between 1 and 6 or array_position(ids,null) is not null
 or cardinality(ids)<>(select count(distinct v) from unnest(ids)v) or caption is null or length(trim(caption)) not between 1 and 1000
 or kind is null or kind not in ('merchant','creator','buyer') or layout is null or layout not in ('portrait','mosaic2','mosaic3','prices') or seasonal is null or teaser is null
 then raise exception 'GENERAL_INVALID_PUBLICATION';end if;
 if stream_url is not null and (kind<>'merchant' or length(stream_url)>200 or stream_url !~ '^https://(www[.]youtube[.]com/(live/[A-Za-z0-9_-]{11}|watch[?]v=[A-Za-z0-9_-]{11})|www[.]twitch[.]tv/[A-Za-z0-9_]{3,25})$') then raise exception 'GENERAL_INVALID_STREAM_URL';end if;
 if exists(select 1 from wantiss_import_private.general_catalogue where id=i) then raise exception 'GENERAL_INVALID_PUBLICATION';end if;
 if exists(select 1 from wantiss_import_private.general_favs_posts x where x.id=i and x.author_id=u and x.market_id=m and x.product_ids=ids and x.caption=trim(wantiss_general_favs_publish.caption) and x.kind=wantiss_general_favs_publish.kind and x.layout=wantiss_general_favs_publish.layout and x.seasonal=wantiss_general_favs_publish.seasonal and x.teaser=wantiss_general_favs_publish.teaser and x.live_url is not distinct from stream_url) then return i;end if;
 select c.business_id into b from wantiss_import_private.general_catalogue c where c.id=ids[1];
 if b is null or exists(select 1 from unnest(ids)v where not exists(select 1 from wantiss_import_private.general_catalogue c where c.id=v and c.business_id=b and wantiss_import_private.catalogue_visible(c.id,m,u))) then raise exception 'GENERAL_PRODUCT_UNAVAILABLE' using errcode='42501';end if;
 if kind='merchant' and not wantiss_import_private.general_member(b,u) then raise exception 'GENERAL_MERCHANT_REQUIRED' using errcode='42501';end if;
 if kind='buyer' and exists(select 1 from unnest(ids)v where not wantiss_import_private.general_favs_purchased(u,m,array[v])) then raise exception 'GENERAL_VERIFIED_PURCHASE_REQUIRED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('favs-publish:'||u,0));
 if (select count(*) from wantiss_import_private.general_favs_posts x where x.author_id=u and x.created_at>now()-interval '1 day')>=10 then raise exception 'GENERAL_PUBLICATION_RATE';end if;
 insert into wantiss_import_private.general_favs_posts(id,market_id,author_id,business_id,kind,layout,caption,product_ids,seasonal,teaser,live_url) values(i,m,u,b,kind,layout,trim(caption),ids,seasonal,teaser,stream_url);
 return i;
end $$;
create function public.wantiss_general_favs_my_posts(m uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
 select id,caption,kind,state,created_at,moderation_reason,live_url,coalesce(live_started_at<=now() and live_until>now(),false) live_active from wantiss_import_private.general_favs_posts where author_id=u and market_id=m and state<>'withdrawn' order by created_at desc limit 100)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_favs_stream(m uuid,i uuid,enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); x record;
begin
 select * into x from wantiss_import_private.general_favs_posts where id=i and market_id=m and author_id=u and kind='merchant' and state='approved' and live_url is not null for update;
 if not found or not wantiss_import_private.general_member(x.business_id,u) or enabled is null then raise exception 'GENERAL_STREAM_UNAVAILABLE' using errcode='42501';end if;
 if enabled then
  perform wantiss_import_private.general_favs_require_post(m,u,i);
  update wantiss_import_private.general_favs_posts set live_started_at=now(),live_until=now()+interval '2 hours' where id=i;
 else update wantiss_import_private.general_favs_posts set live_started_at=null,live_until=null where id=i;end if;
 return true;
end $$;
create function public.wantiss_general_favs_watch(m uuid,p uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor(); url text;
begin
 select x.live_url into url from wantiss_import_private.general_favs_sources(m,u)x where x.id=p;
 if url is null then raise exception 'GENERAL_STREAM_ENDED';end if;
 return url;
end $$;
create function public.wantiss_general_favs_withdraw(m uuid,i uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 update wantiss_import_private.general_favs_posts set state='withdrawn' where id=i and market_id=m and author_id=u;
 return found;
end $$;
create function public.wantiss_general_favs_report(m uuid,p uuid,i uuid,k text,reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_favs_actor();
begin
 perform wantiss_import_private.general_favs_require_post(m,u,p);
 if reason is null or length(trim(reason)) not between 3 and 200 or k is null or k not in ('post','comment') or i is null then raise exception 'GENERAL_INVALID_REPORT';end if;
 if k='post' and i<>p or k='comment' and not exists(select 1 from wantiss_import_private.general_favs_comments where id=i and market_id=m and post_id=p and not hidden) then raise exception 'GENERAL_INVALID_REPORT';end if;
 insert into wantiss_import_private.general_favs_reports(market_id,target_id,target_kind,user_id,reason) values(m,i,k,u,trim(reason)) on conflict do nothing;
 return true;
end $$;
create function public.wantiss_general_favs_review(m uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 return jsonb_build_object(
 'pending',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,caption,kind,created_at,product_ids,live_url from wantiss_import_private.general_favs_posts where market_id=m and state='pending' order by created_at limit 50)x),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.target_id,r.target_kind,r.reason,r.created_at,
  case when r.target_kind='comment' then c.body when p.id is not null then p.caption else g.title end content
  from wantiss_import_private.general_favs_reports r
  left join wantiss_import_private.general_favs_comments c on r.target_kind='comment' and c.id=r.target_id
  left join wantiss_import_private.general_favs_posts p on r.target_kind='post' and p.id=r.target_id
  left join wantiss_import_private.general_catalogue g on r.target_kind='post' and g.id=r.target_id
  where r.market_id=m and r.resolved_at is null order by r.created_at limit 50)x),'[]'::jsonb));
end $$;
create function public.wantiss_general_favs_moderate(m uuid,i uuid,k text,decision text,reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 perform wantiss_import_private.require_reason(reason);
 if k='post' and decision in ('approve','reject') then
  update wantiss_import_private.general_favs_posts set state=case decision when 'approve' then 'approved' else 'rejected' end,
   moderated_at=now(),moderated_by=u,moderation_reason=trim(reason)
  where id=i and market_id=m and author_id<>u and state in ('pending','approved') and not exists(select 1 from public.business_members bm where bm.business_id=general_favs_posts.business_id and bm.user_id=u);
  if not found then
   if decision='reject' and exists(select 1 from wantiss_import_private.general_catalogue c where c.id=i and wantiss_import_private.catalogue_visible(c.id,m,u))
    then insert into wantiss_import_private.general_favs_suppressed(market_id,post_id,moderator_id,reason) values(m,i,u,trim(reason)) on conflict do nothing;
   else raise exception 'GENERAL_PUBLICATION_REVIEW_UNAVAILABLE';end if;
  end if;
 elsif k='comment' and decision='reject' then
  update wantiss_import_private.general_favs_comments set hidden=true where id=i and market_id=m and user_id<>u;
  if not found then raise exception 'GENERAL_COMMENT_REVIEW_UNAVAILABLE';end if;
 elsif decision='dismiss' and k in ('post','comment') then null;
 else raise exception 'GENERAL_INVALID_REVIEW';end if;
 update wantiss_import_private.general_favs_reports set resolved_at=now() where market_id=m and target_id=i and target_kind=k and resolved_at is null;
 return true;
end $$;

do $$ declare f record; begin
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'wantiss_general_favs%' loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f.sig);
  execute format('grant execute on function %s to authenticated',f.sig);
 end loop;
end $$;
