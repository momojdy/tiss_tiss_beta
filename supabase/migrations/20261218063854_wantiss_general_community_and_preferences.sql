-- General buyer engagement. Additive only; no payment, checkout or catalogue gate changes.
create table wantiss_import_private.general_customer_reviews (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null,
 sku_id uuid not null,
 product_id uuid not null,
 buyer_id uuid not null references auth.users(id),
 rating smallint not null check(rating between 1 and 5),
 seller_rating smallint check(seller_rating between 1 and 5),
 body text not null check(length(body)<=2000),
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 moderated_by uuid references auth.users(id),
 moderated_at timestamptz,
 moderation_reason text,
 unique(order_id,sku_id),
 foreign key(order_id,sku_id) references wantiss_import_private.general_order_lines(order_id,sku_id),
 foreign key(product_id,sku_id) references wantiss_import_private.general_catalogue_skus(product_id,id)
);
create index general_customer_reviews_product on wantiss_import_private.general_customer_reviews(product_id,state,created_at desc,id);
create index general_customer_reviews_buyer on wantiss_import_private.general_customer_reviews(buyer_id,created_at desc);
create table wantiss_import_private.general_product_questions (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references wantiss_import_private.general_catalogue(id),
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 buyer_id uuid not null references auth.users(id),
 operation_key uuid not null,
 body text not null check(length(btrim(body)) between 3 and 1000),
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 moderated_by uuid references auth.users(id), moderated_at timestamptz, moderation_reason text,
 unique(buyer_id,operation_key)
);
create index general_product_questions_product on wantiss_import_private.general_product_questions(product_id,market_id,state,created_at desc,id);
create table wantiss_import_private.general_product_answers (
 id uuid primary key default gen_random_uuid(),
 question_id uuid not null references wantiss_import_private.general_product_questions(id),
 author_id uuid not null references auth.users(id),
 author_kind text not null check(author_kind in ('seller','verified_buyer')),
 operation_key uuid not null,
 body text not null check(length(btrim(body)) between 2 and 1000),
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 moderated_by uuid references auth.users(id), moderated_at timestamptz, moderation_reason text,
 unique(author_id,operation_key)
);
create index general_product_answers_question on wantiss_import_private.general_product_answers(question_id,state,created_at,id);
create table wantiss_import_private.general_saved_products (
 buyer_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 product_id uuid not null references wantiss_import_private.general_catalogue(id),
 collections text[] not null default '{}',
 shared_with_friends boolean not null default false,
 created_at timestamptz not null default now(),
 primary key(buyer_id,market_id,product_id),
 check(cardinality(collections)<=20)
);
create table wantiss_import_private.general_followed_shops (
 buyer_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 business_id uuid not null references public.businesses(id),
 created_at timestamptz not null default now(),
 primary key(buyer_id,market_id,business_id)
);
create table wantiss_import_private.general_variant_media (
 product_id uuid not null,
 sku_id uuid not null,
 media_id uuid not null,
 primary key(product_id,sku_id),
 foreign key(product_id,sku_id) references wantiss_import_private.general_catalogue_skus(product_id,id) on delete cascade,
 foreign key(product_id,media_id) references wantiss_import_private.general_catalogue_media(product_id,media_id) on delete cascade
);
create index general_variant_media_gallery on wantiss_import_private.general_variant_media(product_id,media_id);
-- Private rows, no direct client/service access; ownership and publication checks in narrow RPCs.
alter table wantiss_import_private.general_customer_reviews enable row level security;
alter table wantiss_import_private.general_product_questions enable row level security;
alter table wantiss_import_private.general_product_answers enable row level security;
alter table wantiss_import_private.general_saved_products enable row level security;
alter table wantiss_import_private.general_followed_shops enable row level security;
alter table wantiss_import_private.general_variant_media enable row level security;
revoke all on wantiss_import_private.general_customer_reviews,wantiss_import_private.general_product_questions,wantiss_import_private.general_product_answers,wantiss_import_private.general_saved_products,wantiss_import_private.general_followed_shops,wantiss_import_private.general_variant_media from public,anon,authenticated,service_role;

create function wantiss_import_private.general_engagement_actor() returns uuid
language plpgsql stable set search_path='' as $$
begin
 if not coalesce(wantiss_import_private.account_allowed(auth.uid()),false) then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501'; end if;
 return auth.uid();
end $$;
revoke all on function wantiss_import_private.general_engagement_actor() from public,anon,authenticated,service_role;
create function wantiss_import_private.general_engagement_visible(p_actor uuid,p_market uuid,p_product uuid) returns void
language plpgsql stable set search_path='' as $$
begin
 if not coalesce(wantiss_import_private.catalogue_visible(p_product,p_market,p_actor),false) then raise exception 'GENERAL_PRODUCT_UNAVAILABLE' using errcode='42501'; end if;
end $$;
revoke all on function wantiss_import_private.general_engagement_visible(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function public.wantiss_general_community(p_market_id uuid,p_product_id uuid,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); b uuid; result jsonb;
begin
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 if p_offset is null or p_offset not between 0 and 10000 then raise exception 'GENERAL_INVALID_PAGE'; end if;
 select business_id into b from wantiss_import_private.general_catalogue where id=p_product_id;
 select jsonb_build_object(
 'rating',(select avg(r.rating) from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_orders o on o.id=r.order_id where r.product_id=p_product_id and r.state='approved' and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'),
 'review_count',(select count(*) from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_orders o on o.id=r.order_id where r.product_id=p_product_id and r.state='approved' and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered'),
 'seller_rating',(select avg(x.rating) from (select avg(r.seller_rating) rating from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_orders o on o.id=r.order_id where o.business_id=b and o.market_id=p_market_id and r.state='approved' and r.seller_rating is not null and o.payment_state='paid' and o.state='delivered' group by o.id) x),
 'seller_rating_count',(select count(distinct o.id) from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_orders o on o.id=r.order_id where o.business_id=b and o.market_id=p_market_id and r.state='approved' and r.seller_rating is not null and o.payment_state='paid' and o.state='delivered'),
 'reviews',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (select r.id,r.rating,r.body,r.created_at,r.state,(r.buyer_id=u) own from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_orders o on o.id=r.order_id where r.product_id=p_product_id and (r.state='approved' or r.buyer_id=u) and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered' order by r.created_at desc,r.id offset p_offset limit 20)x),'[]'::jsonb),
 'questions',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (select q.id,q.body,q.created_at,q.state,(q.buyer_id=u) own,coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at,a.id) from (select z.id,z.author_kind,z.body,z.created_at,z.state,(z.author_id=u) own from wantiss_import_private.general_product_answers z where z.question_id=q.id and (z.state='approved' or z.author_id=u) order by z.created_at,z.id limit 20)a),'[]'::jsonb) answers from wantiss_import_private.general_product_questions q where q.product_id=p_product_id and q.market_id=p_market_id and (q.state='approved' or q.buyer_id=u) order by q.created_at desc,q.id offset p_offset limit 20)x),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create function public.wantiss_general_reviewable(p_market_id uuid,p_product_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id order_id,l.sku_id,l.sku_name,o.delivered_at from wantiss_import_private.general_orders o join wantiss_import_private.general_order_lines l on l.order_id=o.id join wantiss_import_private.general_catalogue_skus s on s.id=l.sku_id where o.customer_id=u and o.market_id=p_market_id and o.payment_state='paid' and o.state='delivered' and s.product_id=p_product_id and not exists(select 1 from wantiss_import_private.general_customer_reviews r where r.order_id=o.id and r.sku_id=l.sku_id) order by o.delivered_at desc limit 100)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_submit_customer_review(p_order_id uuid,p_sku_id uuid,p_rating integer,p_body text,p_seller_rating integer default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); o wantiss_import_private.general_orders%rowtype; p uuid; r wantiss_import_private.general_customer_reviews%rowtype; v_id uuid;
begin
 if p_rating is null or p_rating not between 1 and 5 or (p_seller_rating is not null and p_seller_rating not between 1 and 5) or p_body is null or length(p_body)>2000 then raise exception 'GENERAL_INVALID_REVIEW'; end if;
 select * into o from wantiss_import_private.general_orders where id=p_order_id and customer_id=u and state='delivered' and payment_state='paid' for share;
 if not found then raise exception 'GENERAL_VERIFIED_PURCHASE_REQUIRED' using errcode='42501'; end if;
 select s.product_id into p from wantiss_import_private.general_order_lines l join wantiss_import_private.general_catalogue_skus s on s.id=l.sku_id where l.order_id=o.id and l.sku_id=p_sku_id;
 if p is null or exists(select 1 from public.business_members where business_id=o.business_id and user_id=u) then raise exception 'GENERAL_VERIFIED_PURCHASE_REQUIRED' using errcode='42501'; end if;
 perform wantiss_import_private.general_engagement_visible(u,o.market_id,p);
 insert into wantiss_import_private.general_customer_reviews(order_id,sku_id,product_id,buyer_id,rating,seller_rating,body) values(o.id,p_sku_id,p,u,p_rating,p_seller_rating,btrim(p_body)) on conflict(order_id,sku_id) do nothing returning id into v_id;
 if v_id is not null then return v_id; end if;
 select * into r from wantiss_import_private.general_customer_reviews where order_id=o.id and sku_id=p_sku_id;
 if r.buyer_id=u and r.rating=p_rating and r.seller_rating is not distinct from p_seller_rating and r.body=btrim(p_body) then return r.id; end if;
 raise exception 'GENERAL_REVIEW_ALREADY_SUBMITTED';
end $$;
create function public.wantiss_general_ask_question(p_market_id uuid,p_product_id uuid,p_operation_key uuid,p_body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); q wantiss_import_private.general_product_questions%rowtype;
begin
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 if p_body is null or length(btrim(p_body)) not between 3 and 1000 or p_operation_key is null then raise exception 'GENERAL_INVALID_QUESTION'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-question:'||u::text,0));
 select * into q from wantiss_import_private.general_product_questions where buyer_id=u and operation_key=p_operation_key;
 if found then
  if q.product_id=p_product_id and q.market_id=p_market_id and q.body=btrim(p_body) then return q.id; end if;
  raise exception 'GENERAL_OPERATION_KEY_REUSED';
 end if;
 if (select count(*) from wantiss_import_private.general_product_questions where buyer_id=u and created_at>now()-interval '1 day')>=10 then raise exception 'GENERAL_QUESTION_LIMIT'; end if;
 insert into wantiss_import_private.general_product_questions(product_id,market_id,buyer_id,operation_key,body) values(p_product_id,p_market_id,u,p_operation_key,btrim(p_body)) returning * into q;
 return q.id;
end $$;
create function public.wantiss_general_answer_question(p_question_id uuid,p_operation_key uuid,p_body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); q wantiss_import_private.general_product_questions%rowtype; b uuid; kind text; a wantiss_import_private.general_product_answers%rowtype;
begin
 select * into q from wantiss_import_private.general_product_questions where id=p_question_id and state='approved';
 if not found then raise exception 'GENERAL_QUESTION_UNAVAILABLE' using errcode='42501'; end if;
 perform wantiss_import_private.general_engagement_visible(u,q.market_id,q.product_id);
 select business_id into b from wantiss_import_private.general_catalogue where id=q.product_id;
 if wantiss_import_private.general_member(b,u) then kind:='seller';
 elsif exists(select 1 from wantiss_import_private.general_orders o join wantiss_import_private.general_order_lines l on l.order_id=o.id join wantiss_import_private.general_catalogue_skus s on s.id=l.sku_id where o.customer_id=u and o.market_id=q.market_id and o.state='delivered' and o.payment_state='paid' and s.product_id=q.product_id) and not exists(select 1 from public.business_members where business_id=b and user_id=u) then kind:='verified_buyer';
 else raise exception 'GENERAL_ANSWER_PERMISSION_REQUIRED' using errcode='42501'; end if;
 if p_body is null or length(btrim(p_body)) not between 2 and 1000 or p_operation_key is null then raise exception 'GENERAL_INVALID_ANSWER'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-answer:'||u::text,0));
 select * into a from wantiss_import_private.general_product_answers where author_id=u and operation_key=p_operation_key;
 if found then
  if a.question_id=p_question_id and a.body=btrim(p_body) then return a.id; end if;
  raise exception 'GENERAL_OPERATION_KEY_REUSED';
 end if;
 if (select count(*) from wantiss_import_private.general_product_answers where author_id=u and created_at>now()-interval '1 day')>=30 then raise exception 'GENERAL_ANSWER_LIMIT'; end if;
 insert into wantiss_import_private.general_product_answers(question_id,author_id,author_kind,operation_key,body) values(q.id,u,kind,p_operation_key,btrim(p_body)) returning * into a;
 return a.id;
end $$;
create function public.wantiss_general_feedback_queue(p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('general.customer_feedback.manage','manage');
 if p_offset is null or p_offset not between 0 and 10000 then raise exception 'GENERAL_INVALID_PAGE'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select * from (
 select 'review' kind,r.id,r.product_id,r.body,r.rating,r.seller_rating,r.created_at from wantiss_import_private.general_customer_reviews r where state='pending'
 union all select 'question',q.id,q.product_id,q.body,null,null,q.created_at from wantiss_import_private.general_product_questions q where state='pending'
 union all select 'answer',a.id,q.product_id,a.body,null,null,a.created_at from wantiss_import_private.general_product_answers a join wantiss_import_private.general_product_questions q on q.id=a.question_id where a.state='pending'
 ) all_feedback order by created_at,id offset p_offset limit 50)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_feedback_decide(p_kind text,p_id uuid,p_approve boolean,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare b uuid; target text:=case when p_approve then 'approved' else 'rejected' end; n integer;
begin
 perform wantiss_import_private.require_admin('general.customer_feedback.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 if p_approve is null or p_kind is null or p_kind not in ('review','question','answer') then raise exception 'GENERAL_INVALID_MODERATION'; end if;
 if p_kind='review' then
  select c.business_id into b from wantiss_import_private.general_customer_reviews r join wantiss_import_private.general_catalogue c on c.id=r.product_id where r.id=p_id;
 elsif p_kind='question' then
  select c.business_id into b from wantiss_import_private.general_product_questions q join wantiss_import_private.general_catalogue c on c.id=q.product_id where q.id=p_id;
 else
  select c.business_id into b from wantiss_import_private.general_product_answers a join wantiss_import_private.general_product_questions q on q.id=a.question_id join wantiss_import_private.general_catalogue c on c.id=q.product_id where a.id=p_id;
 end if;
 if b is null then raise exception 'GENERAL_FEEDBACK_UNAVAILABLE'; end if;
 perform wantiss_import_private.require_other_business(b);
 if p_kind='review' then update wantiss_import_private.general_customer_reviews set state=target,moderated_by=auth.uid(),moderated_at=now(),moderation_reason=btrim(p_reason) where id=p_id and state='pending';
 elsif p_kind='question' then update wantiss_import_private.general_product_questions set state=target,moderated_by=auth.uid(),moderated_at=now(),moderation_reason=btrim(p_reason) where id=p_id and state='pending';
 else update wantiss_import_private.general_product_answers set state=target,moderated_by=auth.uid(),moderated_at=now(),moderation_reason=btrim(p_reason) where id=p_id and state='pending';
 end if;
 get diagnostics n=row_count;
 return n=1;
end $$;

create function public.wantiss_general_preferences(p_market_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 return jsonb_build_object(
 'saved',coalesce((select jsonb_agg(s.product_id order by s.created_at desc,s.product_id) from wantiss_import_private.general_saved_products s where s.buyer_id=u and s.market_id=p_market_id),'[]'::jsonb),
 'collections',coalesce((select jsonb_object_agg(s.product_id,to_jsonb(s.collections)) from wantiss_import_private.general_saved_products s where s.buyer_id=u and s.market_id=p_market_id),'{}'::jsonb),
 'followed',coalesce((select jsonb_agg(f.business_id order by f.created_at desc,f.business_id) from wantiss_import_private.general_followed_shops f where f.buyer_id=u and f.market_id=p_market_id),'[]'::jsonb));
end $$;
create function public.wantiss_general_preference_change(p_market_id uuid,p_kind text,p_id uuid,p_enabled boolean,p_collection text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); name text:=btrim(p_collection);
begin
 if p_kind is null or p_kind not in ('save','follow','collection','share') or p_id is null or p_market_id is null or p_enabled is null then raise exception 'GENERAL_INVALID_PREFERENCE'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-prefs:'||u::text||':'||p_market_id::text,0));
 if p_kind='save' then
  if p_enabled then
   perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_id);
   if not exists(select 1 from wantiss_import_private.general_saved_products where buyer_id=u and market_id=p_market_id and product_id=p_id) and (select count(*) from wantiss_import_private.general_saved_products where buyer_id=u and market_id=p_market_id)>=100 then raise exception 'GENERAL_SAVED_LIMIT'; end if;
   insert into wantiss_import_private.general_saved_products(buyer_id,market_id,product_id) values(u,p_market_id,p_id) on conflict do nothing;
  else delete from wantiss_import_private.general_saved_products where buyer_id=u and market_id=p_market_id and product_id=p_id; end if;
 elsif p_kind='follow' then
  if p_enabled then
   if not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=p_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,u)) then raise exception 'GENERAL_SHOP_UNAVAILABLE' using errcode='42501'; end if;
   if not exists(select 1 from wantiss_import_private.general_followed_shops where buyer_id=u and market_id=p_market_id and business_id=p_id) and (select count(*) from wantiss_import_private.general_followed_shops where buyer_id=u and market_id=p_market_id)>=100 then raise exception 'GENERAL_FOLLOW_LIMIT'; end if;
   insert into wantiss_import_private.general_followed_shops(buyer_id,market_id,business_id) values(u,p_market_id,p_id) on conflict do nothing;
  else delete from wantiss_import_private.general_followed_shops where buyer_id=u and market_id=p_market_id and business_id=p_id; end if;
 elsif p_kind='collection' then
  if name is null or length(name) not between 1 and 40 then raise exception 'GENERAL_INVALID_COLLECTION'; end if;
  update wantiss_import_private.general_saved_products s set collections=case when p_enabled then (array_prepend(name,array(select v from unnest(s.collections) v where lower(v)<>lower(name))))[1:20] else array(select v from unnest(s.collections) v where lower(v)<>lower(name)) end where s.buyer_id=u and s.market_id=p_market_id and s.product_id=p_id;
  if not found then raise exception 'GENERAL_SAVED_REQUIRED'; end if;
 else
  if p_enabled then perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_id); end if;
  update wantiss_import_private.general_saved_products set shared_with_friends=p_enabled where buyer_id=u and market_id=p_market_id and product_id=p_id;
  if not found then raise exception 'GENERAL_SAVED_REQUIRED'; end if;
 end if;
 return public.wantiss_general_preferences(p_market_id);
end $$;
create function public.wantiss_general_friend_wishlist(p_market_id uuid,p_friend_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if not coalesce(wantiss_import_private.account_allowed(p_friend_id),false) or not exists(select 1 from public.user_friendships f where f.status='accepted' and ((f.requester_id=u and f.recipient_id=p_friend_id) or (f.recipient_id=u and f.requester_id=p_friend_id))) or exists(select 1 from public.user_friendships f where f.status='blocked' and ((f.requester_id=u and f.recipient_id=p_friend_id) or (f.recipient_id=u and f.requester_id=p_friend_id))) then raise exception 'GENERAL_WISHLIST_UNAVAILABLE' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(s.product_id order by s.created_at desc,s.product_id) from wantiss_import_private.general_saved_products s where s.buyer_id=p_friend_id and s.market_id=p_market_id and s.shared_with_friends and wantiss_import_private.catalogue_visible(s.product_id,p_market_id,u)),'[]'::jsonb);
end $$;
create function public.wantiss_general_variant_photos(p_market_id uuid,p_product_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); b uuid;
begin
 select business_id into b from wantiss_import_private.general_catalogue where id=p_product_id;
 if not coalesce(wantiss_import_private.general_member(b,u),false) then perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id); end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',v.sku_id,'media_id',v.media_id)) from wantiss_import_private.general_variant_media v join wantiss_import_private.general_catalogue_skus s on s.id=v.sku_id and s.product_id=v.product_id where v.product_id=p_product_id and s.active),'[]'::jsonb);
end $$;
create function public.wantiss_general_set_variant_photo(p_product_id uuid,p_sku_id uuid,p_media_id uuid default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); b uuid;
begin
 select business_id into b from wantiss_import_private.general_catalogue where id=p_product_id;
 if not coalesce(wantiss_import_private.general_member(b,u),false) or not exists(select 1 from wantiss_import_private.general_catalogue_skus where product_id=p_product_id and id=p_sku_id and active) then raise exception 'GENERAL_VARIANT_PERMISSION_REQUIRED' using errcode='42501'; end if;
 if p_media_id is null then delete from wantiss_import_private.general_variant_media where product_id=p_product_id and sku_id=p_sku_id;
 else
  if not exists(select 1 from wantiss_import_private.general_catalogue_media where product_id=p_product_id and media_id=p_media_id) then raise exception 'GENERAL_VARIANT_MEDIA_NOT_IN_GALLERY'; end if;
  insert into wantiss_import_private.general_variant_media(product_id,sku_id,media_id) values(p_product_id,p_sku_id,p_media_id) on conflict(product_id,sku_id) do update set media_id=excluded.media_id;
 end if;
 return true;
end $$;

revoke all on function public.wantiss_general_community(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_community(uuid,uuid,integer) to authenticated;

revoke all on function public.wantiss_general_reviewable(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_reviewable(uuid,uuid) to authenticated;

revoke all on function public.wantiss_general_submit_customer_review(uuid,uuid,integer,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_submit_customer_review(uuid,uuid,integer,text,integer) to authenticated;

revoke all on function public.wantiss_general_ask_question(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_ask_question(uuid,uuid,uuid,text) to authenticated;

revoke all on function public.wantiss_general_answer_question(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_answer_question(uuid,uuid,text) to authenticated;

revoke all on function public.wantiss_general_feedback_queue(integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_feedback_queue(integer) to authenticated;

revoke all on function public.wantiss_general_feedback_decide(text,uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_feedback_decide(text,uuid,boolean,text) to authenticated;

revoke all on function public.wantiss_general_preferences(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_preferences(uuid) to authenticated;

revoke all on function public.wantiss_general_preference_change(uuid,text,uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_preference_change(uuid,text,uuid,boolean,text) to authenticated;

revoke all on function public.wantiss_general_friend_wishlist(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_friend_wishlist(uuid,uuid) to authenticated;

revoke all on function public.wantiss_general_variant_photos(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_variant_photos(uuid,uuid) to authenticated;

revoke all on function public.wantiss_general_set_variant_photo(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_set_variant_photo(uuid,uuid,uuid) to authenticated;
