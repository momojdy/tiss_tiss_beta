-- Operations can opt a merchant and market into catalogue browsing independently of checkout.
alter table wantiss_import_private.general_catalogue_pilot_grants
  add column public_catalogue boolean not null default false,
  add constraint catalogue_public_requires_moderation
    check (not public_catalogue or (capability='publish' and not merchant_direct_publication));

create function wantiss_import_private.catalogue_public_grant(p_business uuid,p_market uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market
      and g.public_catalogue and g.revoked_at is null and g.expires_at>now()
      and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
  )
$$;
revoke all on function wantiss_import_private.catalogue_public_grant(uuid,uuid)
  from public,anon,authenticated,service_role;

create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=c.market_id
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.market_id=p_market and c.status='published'
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only then
        wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        or (
          p_actor is not null and wantiss_import_private.account_allowed(p_actor)
          and b.verification='verified'
          and exists (
            select 1 from wantiss_import_private.general_reviews r
            where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
          )
          and wantiss_import_private.catalogue_public_grant(b.id,p_market)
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
        where c.market_id=p_market_id and c.status='published' and c.pilot_only
          and c.approved_review_id is not null
          and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
      )),
      'checkout_enabled', s.catalogue_enabled and s.checkout_enabled and exists (
        select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready
      ),
      'wallet_enabled', s.general_wallet_enabled, 'card_enabled', s.general_card_enabled
    ) from wantiss_import_private.settings s where s.singleton
  );
end $$;
