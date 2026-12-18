-- A scoped public pilot may display listings in its assigned markets before delivery is configured.
-- Delivery, checkout, quotes and all existing default catalogue permissions remain independent.
alter table wantiss_import_private.general_catalogue_pilot_grants
  add column browse_without_delivery boolean not null default false,
  add constraint catalogue_browse_without_delivery_requires_publish
    check (not browse_without_delivery or capability='publish');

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
        and (
          wantiss_import_private.general_has_delivery_rate(c.business_id,p_market,c.currency)
          or (c.pilot_only and exists (
            select 1 from wantiss_import_private.general_catalogue_pilot_grants g
            where g.business_id=c.business_id and g.market_id=p_market and g.capability='publish'
              and g.browse_without_delivery and g.public_catalogue and g.merchant_direct_publication
              and g.revoked_at is null and g.expires_at>now()
              and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
          ))
        )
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
