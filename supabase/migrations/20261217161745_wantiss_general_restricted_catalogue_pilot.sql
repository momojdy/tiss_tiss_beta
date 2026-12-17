-- No access is conferred by installing this migration. Pilot grants are issued
-- separately by operations after the founder confirms each account and market.
create table wantiss_import_private.general_catalogue_pilot_grants (
  business_id uuid not null references public.businesses(id) on delete cascade,
  market_id uuid not null references public.wantiss_shopping_markets(market_id),
  user_id uuid not null references auth.users(id) on delete cascade,
  capability text not null check (capability in ('publish', 'browse')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  reason text not null check (length(trim(reason)) between 3 and 500),
  created_at timestamptz not null default now(),
  primary key (business_id, market_id, user_id, capability),
  check (expires_at > created_at)
);
create index catalogue_pilot_grants_user on wantiss_import_private.general_catalogue_pilot_grants(user_id);
create index catalogue_pilot_grants_market on wantiss_import_private.general_catalogue_pilot_grants(market_id);
alter table wantiss_import_private.general_catalogue_pilot_grants enable row level security;
revoke all on wantiss_import_private.general_catalogue_pilot_grants from public, anon, authenticated, service_role;

alter table wantiss_import_private.general_catalogue
  add column pilot_only boolean not null default false;

alter table wantiss_import_private.general_drafts
  add column photo_order uuid[] not null default '{}';

create function wantiss_import_private.catalogue_pilot_can_publish(p_business uuid, p_market uuid, p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market and g.user_id=p_actor
      and g.capability='publish' and g.revoked_at is null and g.expires_at>now()
  )
  and wantiss_import_private.general_member(p_business,p_actor)
  and wantiss_import_private.member_allowed(p_business,p_actor,false)
$$;

create function wantiss_import_private.catalogue_pilot_can_browse(p_business uuid, p_market uuid, p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,p_actor)
    or (
      wantiss_import_private.account_allowed(p_actor)
      and exists (
        select 1 from wantiss_import_private.general_catalogue_pilot_grants buyer
        where buyer.business_id=p_business and buyer.market_id=p_market and buyer.user_id=p_actor
          and buyer.capability='browse' and buyer.revoked_at is null and buyer.expires_at>now()
      )
      and exists (
        select 1 from wantiss_import_private.general_catalogue_pilot_grants merchant
        where merchant.business_id=p_business and merchant.market_id=p_market and merchant.capability='publish'
          and wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,merchant.user_id)
      )
    )
$$;

create function wantiss_import_private.catalogue_publication_allowed(
  p_business uuid, p_market uuid, p_draft uuid, p_actor uuid
) returns boolean language sql stable set search_path='' as $$
  select case
    when exists (
      select 1 from wantiss_import_private.general_catalogue c where c.draft_id=p_draft and c.pilot_only
    ) or exists (
      select 1 from wantiss_import_private.general_catalogue_pilot_grants g
      where g.business_id=p_business and g.capability='publish'
    ) then wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,p_actor)
    else (select catalogue_enabled from wantiss_import_private.settings where singleton)
  end
$$;

create function wantiss_import_private.catalogue_visible(p_product uuid, p_market uuid, p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=c.market_id
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.market_id=p_market and c.status='published'
      and b.verification='verified' and m.is_listed
      and case when c.pilot_only
        then wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;

-- Checkout and quote keep the existing public-only predicate. Pilot cart items
-- cannot be charged even if general payment gates are opened separately later.
create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid)
returns boolean language sql stable set search_path='' as $$
  select wantiss_import_private.catalogue_visible(p_product,p_market,null::uuid)
$$;

create or replace function public.wantiss_general_catalogue_state(p_market_id uuid)
returns jsonb language plpgsql security definer stable set search_path='' as $$
declare market_listed boolean;
begin
  if not wantiss_import_private.account_allowed(auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
    into market_listed;
  return (
    select jsonb_build_object(
      'catalogue_enabled', market_listed and (s.catalogue_enabled or exists (
        select 1 from wantiss_import_private.general_catalogue_pilot_grants g
        where g.market_id=p_market_id and g.user_id=auth.uid()
          and wantiss_import_private.catalogue_pilot_can_browse(g.business_id,p_market_id,auth.uid())
      )),
      'checkout_enabled', s.catalogue_enabled and s.checkout_enabled and exists (
        select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready
      ),
      'wallet_enabled', s.general_wallet_enabled, 'card_enabled', s.general_card_enabled
    ) from wantiss_import_private.settings s where s.singleton
  );
end $$;

create or replace function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',k.inventory,'active',k.active)) from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;

create or replace function public.wantiss_general_publish(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns uuid
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; r uuid; pid uuid; pilot boolean;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if not wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()) then
  raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000';
 end if;
 pilot := exists (
  select 1 from wantiss_import_private.general_catalogue_pilot_grants
  where business_id=p_business_id and capability='publish'
 );
 if d.status='published' then select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id; return pid; end if;
 if d.revision is distinct from p_revision or d.status<>'approved' or not d.rights_confirmed or not exists(select 1 from public.wantiss_shopping_markets where market_id=d.market_id and is_listed) then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into r from wantiss_import_private.general_reviews where draft_id=d.id and review_revision=d.revision-1 and status='approved';
 if not found then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id and status='withdrawn' for update;
 if found then
  update wantiss_import_private.general_catalogue_skus set active=false where product_id=pid;
  delete from wantiss_import_private.general_catalogue_media where product_id=pid;
  update wantiss_import_private.general_catalogue set pilot_only=pilot_only or pilot,approved_review_id=r,market_id=d.market_id,title=d.title,description=d.description,category=d.category,currency=d.currency,price_minor=d.price_minor,compare_at_minor=d.compare_at_minor,weight_grams=d.weight_grams,status='published',published_at=now(),updated_at=now() where id=pid;
 else
 insert into wantiss_import_private.general_catalogue(business_id,draft_id,approved_review_id,market_id,title,description,category,currency,price_minor,compare_at_minor,weight_grams,pilot_only)
 values(d.business_id,d.id,r,d.market_id,d.title,d.description,d.category,d.currency,d.price_minor,d.compare_at_minor,d.weight_grams,pilot) returning id into pid;
 end if;
 if jsonb_array_length(d.sku_rows)=0 then
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory) values(gen_random_uuid(),pid,'Standard',d.price_minor,d.stock);
 else
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
  select gen_random_uuid(),pid,x->>'name',(x->>'price_minor')::bigint,(x->>'stock')::integer from jsonb_array_elements(d.sku_rows) x;
 end if;
 insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position) select pid,id,row_number() over(order by array_position(d.photo_order,id),created_at,id) from wantiss_import_private.general_media where draft_id=d.id and state='ready';
 if not found then raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023'; end if;
 update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=d.id;
 return pid;
end $$;

create or replace function public.wantiss_general_cart(p_market_id uuid) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',c.title,'sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'checkout_eligible',not c.pilot_only,'available',k.active and k.inventory-k.reserved>=i.quantity and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_catalogue_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id
  and (not c.pilot_only or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $$;

create or replace function public.wantiss_general_cart_set(p_market_id uuid,p_sku_id uuid,p_quantity integer,p_selected boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_quantity is null or p_quantity not between 0 and 10000 or p_selected is null then raise exception 'GENERAL_INVALID_CART' using errcode='22023';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 if p_quantity=0 then
  delete from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id;
 else
  if not exists(select 1 from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where k.id=p_sku_id and k.active and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()) and not exists(select 1 from public.business_members m where m.business_id=c.business_id and m.user_id=auth.uid())) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
  if not exists(select 1 from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id) and (select count(*) from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id)>=100 then raise exception 'GENERAL_CART_LIMIT' using errcode='22023';end if;
  insert into wantiss_import_private.general_cart_items(user_id,market_id,sku_id,quantity,selected) values(auth.uid(),p_market_id,p_sku_id,p_quantity,p_selected)
  on conflict(user_id,market_id,sku_id) do update set quantity=excluded.quantity,selected=excluded.selected,updated_at=now();
 end if;
 return public.wantiss_general_cart(p_market_id);
end $$;

create or replace function public.wantiss_general_buyer_media(p_actor uuid,p_market_id uuid,p_product_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(p_actor) or not wantiss_import_private.catalogue_visible(p_product_id,p_market_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.object_path,'width',m.width,'height',m.height) order by a.position) from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id where a.product_id=p_product_id and m.state='ready'),'[]');
end $$;

create function wantiss_import_private.catalogue_browse(p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.published_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory-k.reserved>0) order by k.id) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where c.market_id=p_market_id and (p_business_id is null or c.business_id=p_business_id)
 and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
 order by c.published_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;

create or replace function public.wantiss_general_browse(p_market_id uuid,p_offset integer default 0,p_limit integer default 30)
returns jsonb language sql stable security definer set search_path='' as $$
  select wantiss_import_private.catalogue_browse(p_market_id,null,p_offset,p_limit)
$$;

create function public.wantiss_general_storefront(
  p_market_id uuid,p_business_id uuid,p_offset integer default 0,p_limit integer default 30
) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if p_business_id is null then
    raise exception 'GENERAL_INVALID_STOREFRONT' using errcode='22023';
  end if;
  return wantiss_import_private.catalogue_browse(p_market_id,p_business_id,p_offset,p_limit);
end $$;

revoke all on function
  wantiss_import_private.catalogue_pilot_can_publish(uuid,uuid,uuid),
  wantiss_import_private.catalogue_pilot_can_browse(uuid,uuid,uuid),
  wantiss_import_private.catalogue_publication_allowed(uuid,uuid,uuid,uuid),
  wantiss_import_private.catalogue_visible(uuid,uuid,uuid),
  wantiss_import_private.catalogue_browse(uuid,uuid,integer,integer),
  public.wantiss_general_storefront(uuid,uuid,integer,integer)
from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_storefront(uuid,uuid,integer,integer) to authenticated;

create or replace function public.wantiss_general_media_context(p_actor uuid,p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return jsonb_build_object('status',d.status,'rights_confirmed',d.rights_confirmed,'platform',d.platform,
 'gallery',coalesce(d.source_facts->'gallery','[]'),'description_images',coalesce(d.source_facts->'description_images','[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.object_path,'width',m.width,'height',m.height) order by array_position(d.photo_order,m.id),m.created_at,m.id) from wantiss_import_private.general_media m where m.draft_id=d.id and m.state='ready'),'[]'));
end $$;

create or replace function public.wantiss_general_review_media(p_actor uuid,p_review_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d uuid;
begin
 if not wantiss_import_private.account_allowed(p_actor) or not exists(select 1 from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id
 where s.user_id=p_actor and s.status='active' and u.email_confirmed_at is not null and (s.invitation_expires_at is null or s.invitation_expires_at>now()) and (s.invited_at is null or s.invitation_expires_at is null)
 and (s.role='super_admin' or exists(select 1 from public.wantiss_admin_permission_grants g where g.staff_user_id=s.user_id and g.permission_key='importer.moderation.review' and g.revoked_at is null and (g.expires_at is null or g.expires_at>now()))))
 then raise exception 'GENERAL_REVIEW_NOT_AUTHORIZED' using errcode='42501'; end if;
 select draft_id into d from wantiss_import_private.general_reviews where id=p_review_id and status='submitted';
 if not found then raise exception 'GENERAL_REVIEW_NOT_FOUND' using errcode='P0002'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'path',object_path,'width',width,'height',height) order by array_position((select photo_order from wantiss_import_private.general_drafts where general_drafts.id=d),id),created_at,id) from wantiss_import_private.general_media where draft_id=d and state='ready'),'[]');
end $$;

create function public.wantiss_general_order_media(
  p_business_id uuid,p_draft_id uuid,p_revision bigint,p_media_ids uuid[]
) returns bigint language plpgsql security definer set search_path='' as $$
declare draft wantiss_import_private.general_drafts%rowtype;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into draft from wantiss_import_private.general_drafts
    where id=p_draft_id and business_id=p_business_id for update;
  if not found or draft.revision is distinct from p_revision or draft.status not in ('draft','rejected') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if p_media_ids is null or cardinality(p_media_ids)>24
    or cardinality(p_media_ids)<>(select count(distinct supplied.id) from unnest(p_media_ids) supplied(id))
    or array(select id from unnest(p_media_ids) supplied(id) order by id) <> array(
      select id from wantiss_import_private.general_media
      where draft_id=draft.id and state='ready' order by id
    ) then
    raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023';
  end if;

  if p_media_ids=draft.photo_order then
    return draft.revision;
  end if;
  update wantiss_import_private.general_drafts
    set photo_order=p_media_ids,revision=revision+1,updated_at=now()
    where id=draft.id returning revision into draft.revision;
  return draft.revision;
end $$;
revoke all on function public.wantiss_general_order_media(uuid,uuid,bigint,uuid[])
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_order_media(uuid,uuid,bigint,uuid[]) to authenticated;

-- The newly deployed media uploader can accept bytes only for scoped pilot merchants
-- while the global catalogue remains dormant. Existing import quotas still apply.
create or replace function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.status not in ('draft','rejected') or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
 if not wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,p_actor) then
  raise exception 'GENERAL_MEDIA_ROLLOUT_DISABLED' using errcode='55000';
 end if;
 if p_source_url is not null and not(coalesce(d.source_facts->'gallery','[]') ? p_source_url or coalesce(d.source_facts->'description_images','[]') ? p_source_url) then raise exception 'GENERAL_MEDIA_NOT_SELECTED' using errcode='22023'; end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and operation_key=p_operation_key;
 if found then
  if m.actor_id is distinct from p_actor or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes or m.source_url is distinct from p_source_url then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and sha256=p_sha256 and state='ready' limit 1;
 if found then return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id'; end if;
 if d.job_id is not null then
  select least(24,coalesce(p.max_assets,24)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,24)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $$;
