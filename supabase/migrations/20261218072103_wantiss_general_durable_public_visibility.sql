-- Public catalogue publication outlives the permission that authorized it.
-- Private pilot access and permission to publish continue to use expiring grants.
create table wantiss_import_private.general_publications (
  product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
  market_id uuid not null references public.wantiss_shopping_markets(market_id),
  published_at timestamptz not null default now(),
  browse_without_delivery boolean not null default false,
  primary key (product_id, market_id)
);
alter table wantiss_import_private.general_publications enable row level security;
revoke all on wantiss_import_private.general_publications from public, anon, authenticated, service_role;

create function wantiss_import_private.record_general_publication(p_draft uuid, p_market uuid default null)
returns void language sql set search_path='' as $$
  insert into wantiss_import_private.general_publications(product_id, market_id, browse_without_delivery)
  select c.id, g.market_id, bool_or(g.browse_without_delivery and g.merchant_direct_publication)
  from wantiss_import_private.general_catalogue c
  join wantiss_import_private.general_catalogue_pilot_grants g on g.business_id=c.business_id
  where c.draft_id=p_draft and c.status='published' and c.pilot_only
    and (p_market is null or g.market_id=p_market)
    and (c.market_id=g.market_id or exists (
      select 1 from wantiss_import_private.general_listing_markets lm
      where lm.draft_id=c.draft_id and lm.market_id=g.market_id
    ))
    and g.capability='publish' and g.public_catalogue and g.revoked_at is null and g.expires_at>now()
    and (g.merchant_direct_publication or exists (
      select 1 from wantiss_import_private.general_reviews r
      where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
    ))
    and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
  group by c.id,g.market_id
  on conflict (product_id,market_id) do update set
    browse_without_delivery=general_publications.browse_without_delivery or excluded.browse_without_delivery
$$;

create function wantiss_import_private.record_general_publication_change()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' then
    delete from wantiss_import_private.general_publications p
    using wantiss_import_private.general_catalogue c
    where c.draft_id=old.draft_id and c.market_id<>old.market_id
      and p.product_id=c.id and p.market_id=old.market_id;
  elsif tg_table_name='general_catalogue' then
    perform wantiss_import_private.record_general_publication(new.draft_id);
  else
    perform wantiss_import_private.record_general_publication(new.draft_id,new.market_id);
  end if;
  return null;
end
$$;

create trigger general_record_publication
after insert or update of status,market_id,approved_review_id on wantiss_import_private.general_catalogue
for each row when (new.status='published')
execute function wantiss_import_private.record_general_publication_change();

create trigger general_record_additional_market
after insert or delete on wantiss_import_private.general_listing_markets
for each row execute function wantiss_import_private.record_general_publication_change();

create function wantiss_import_private.record_general_publication_grant()
returns trigger language plpgsql set search_path='' as $$
begin
  perform wantiss_import_private.record_general_publication(c.draft_id,new.market_id)
  from wantiss_import_private.general_catalogue c
  where c.business_id=new.business_id and c.status='published' and c.pilot_only;
  return null;
end
$$;

create trigger general_record_public_market_grant
after insert or update of public_catalogue, browse_without_delivery, expires_at, revoked_at, merchant_direct_publication
on wantiss_import_private.general_catalogue_pilot_grants
for each row when (new.public_catalogue and new.revoked_at is null)
execute function wantiss_import_private.record_general_publication_grant();

revoke all on function wantiss_import_private.record_general_publication(uuid,uuid),
  wantiss_import_private.record_general_publication_change(),wantiss_import_private.record_general_publication_grant()
from public,anon,authenticated,service_role;

select wantiss_import_private.record_general_publication(c.draft_id)
from wantiss_import_private.general_catalogue c where c.status='published' and c.pilot_only;

create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=p_market
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    left join wantiss_import_private.general_publications p on p.product_id=c.id and p.market_id=p_market
    where c.id=p_product and c.status='published'
      and (c.market_id=p_market or (
        p_actor is not null
        and exists(select 1 from wantiss_import_private.general_listing_markets lm where lm.draft_id=c.draft_id and lm.market_id=p_market)
        and (wantiss_import_private.general_has_delivery_rate(c.business_id,p_market,c.currency)
             or (c.pilot_only and p.browse_without_delivery))
        and (not c.pilot_only or p.product_id is not null or exists (
          select 1 from wantiss_import_private.general_reviews r
          where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
        ) or exists (
          select 1 from wantiss_import_private.general_catalogue_pilot_grants g
          where g.business_id=c.business_id and g.market_id=p_market and g.capability='publish'
            and wantiss_import_private.catalogue_pilot_can_publish_directly(c.business_id,p_market,g.user_id)
        ))
      ))
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only then
        wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        or (p.product_id is not null and p_actor is not null and wantiss_import_private.account_allowed(p_actor))
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;
