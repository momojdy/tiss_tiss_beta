-- Additional browsing markets share the original listing, media and SKU inventory.
create table wantiss_import_private.general_listing_markets (
  draft_id uuid not null,
  business_id uuid not null,
  market_id uuid not null references public.wantiss_shopping_markets(market_id),
  selected_by uuid references auth.users(id) on delete set null,
  selected_at timestamptz not null default now(),
  primary key (draft_id,market_id),
  foreign key (business_id,draft_id) references wantiss_import_private.general_drafts(business_id,id) on delete cascade
);
create index general_listing_markets_by_market on wantiss_import_private.general_listing_markets(market_id,draft_id);
alter table wantiss_import_private.general_listing_markets enable row level security;
revoke all on wantiss_import_private.general_listing_markets from public,anon,authenticated,service_role;

create function wantiss_import_private.general_has_delivery_rate(p_business uuid,p_market uuid,p_currency text)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_delivery_areas a
    where a.business_id=p_business and a.market_id=p_market and a.currency=p_currency and a.enabled
  )
$$;

create function public.wantiss_general_listing_markets(p_business_id uuid,p_draft_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  d wantiss_import_private.general_drafts%rowtype;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id;
  if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',m.market_id,'name',m.display_name,'country_code',m.country_code,
      'selected',coalesce(m.market_id=d.market_id,false) or lm.draft_id is not null,
      'is_primary',coalesce(m.market_id=d.market_id,false),
      'delivery_configured',wantiss_import_private.general_has_delivery_rate(d.business_id,m.market_id,d.currency),
      'publication_enabled',wantiss_import_private.catalogue_publication_allowed(d.business_id,m.market_id,d.id,auth.uid())
    ) order by m.sort_order,m.market_id)
    from public.wantiss_shopping_markets m left join wantiss_import_private.general_listing_markets lm
      on lm.draft_id=d.id and lm.market_id=m.market_id
    where m.is_listed
  ),'[]'::jsonb);
end $$;

create function public.wantiss_general_set_listing_markets(
  p_business_id uuid,p_draft_id uuid,p_revision bigint,p_market_ids uuid[]
) returns bigint language plpgsql security definer set search_path='' as $$
declare
  d wantiss_import_private.general_drafts%rowtype;
  changed boolean;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
  if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  if d.revision is distinct from p_revision or d.status not in ('draft','rejected','published') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if d.market_id is null or p_market_ids is null or cardinality(p_market_ids)>250 or exists(
    select 1 from unnest(p_market_ids) selections(id)
    left join public.wantiss_shopping_markets m on m.market_id=selections.id and m.is_listed
    where m.market_id is null or m.market_id=d.market_id
  ) then raise exception 'GENERAL_INVALID_MARKET_SELECTION' using errcode='22023'; end if;

  with removed as (
    delete from wantiss_import_private.general_listing_markets
    where draft_id=d.id and not(market_id=any(p_market_ids)) returning 1
  ), added as (
    insert into wantiss_import_private.general_listing_markets (business_id,draft_id,market_id,selected_by)
    select d.business_id,d.id,m,auth.uid() from unnest(p_market_ids) m on conflict do nothing returning 1
  )
  select exists(select 1 from removed union all select 1 from added) into changed;
  if not changed then return d.revision; end if;
  update wantiss_import_private.general_drafts set revision=revision+1,updated_at=now()
    where id=d.id returning revision into d.revision;
  return d.revision;
end $$;

revoke all on function wantiss_import_private.general_has_delivery_rate(uuid,uuid,text),
  public.wantiss_general_listing_markets(uuid,uuid),
  public.wantiss_general_set_listing_markets(uuid,uuid,bigint,uuid[])
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_listing_markets(uuid,uuid),
  public.wantiss_general_set_listing_markets(uuid,uuid,bigint,uuid[]) to authenticated;

create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=p_market
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.status='published'
      and (c.market_id=p_market or (
        p_actor is not null
        and exists(select 1 from wantiss_import_private.general_listing_markets lm where lm.draft_id=c.draft_id and lm.market_id=p_market)
        and wantiss_import_private.general_has_delivery_rate(c.business_id,p_market,c.currency)
        and (not c.pilot_only or exists(
          select 1 from wantiss_import_private.general_reviews r
          where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
        ) or exists(
          select 1 from wantiss_import_private.general_catalogue_pilot_grants g
          where g.business_id=c.business_id and g.market_id=p_market and g.capability='publish'
            and wantiss_import_private.catalogue_pilot_can_publish_directly(c.business_id,p_market,g.user_id)
        ))
      ))
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only then
        wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        or (
          p_actor is not null and wantiss_import_private.account_allowed(p_actor)
          and wantiss_import_private.catalogue_public_grant(b.id,p_market,exists (
            select 1 from wantiss_import_private.general_reviews r
            where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
          ))
        )
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;

create or replace function public.wantiss_general_catalogue_state(p_market_id uuid)
returns jsonb language plpgsql security definer stable set search_path='' as $$
declare
  actor uuid:=auth.uid();
  market_listed boolean;
begin
  if not wantiss_import_private.account_allowed(actor) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
    into market_listed;
  return (
    select jsonb_build_object(
      'catalogue_enabled', market_listed and (s.catalogue_enabled or exists (
        select 1 from wantiss_import_private.general_catalogue_pilot_grants g
        where g.market_id=p_market_id and g.user_id=actor
          and wantiss_import_private.catalogue_pilot_can_browse(g.business_id,p_market_id,actor)
      ) or exists (
        select 1 from wantiss_import_private.general_catalogue c
        where (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
                 where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
          and c.status='published' and c.pilot_only
          and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
      )),
      'checkout_enabled', s.catalogue_enabled and s.checkout_enabled and exists (
        select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready
      ),
      'wallet_enabled', s.general_wallet_enabled, 'card_enabled', s.general_card_enabled
    ) from wantiss_import_private.settings s where s.singleton
  );
end $$;

create or replace function wantiss_import_private.catalogue_browse(p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.published_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory-k.reserved>0) order by k.id) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where (p_business_id is null or c.business_id=p_business_id)
 and (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
   where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
 and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
 order by c.published_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;

create or replace function public.wantiss_general_cart(p_market_id uuid) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',c.title,'sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'checkout_eligible',not c.pilot_only and c.market_id=p_market_id,'available',k.active and k.inventory-k.reserved>=i.quantity and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_catalogue_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id
  and ((not c.pilot_only and c.market_id=p_market_id) or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $$;
