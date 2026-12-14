-- Existing saved privacy choices stay intact. New or missing choices share counts only.
alter table public.user_profile_visibility
  alter column show_wishes_granted set default true,
  alter column show_wishes_came_true set default true,
  add column show_granted_gift_items boolean not null default false,
  add column show_received_gift_items boolean not null default false;

grant select (show_granted_gift_items, show_received_gift_items),
  insert (show_granted_gift_items, show_received_gift_items),
  update (show_granted_gift_items, show_received_gift_items)
  on public.user_profile_visibility to authenticated;

alter table public.favorites add column wishlist_public boolean not null default false;

alter table private.wantiss_wish_fulfillments
  add column product_title text check (char_length(product_title) between 1 and 160);

create table private.wantiss_shared_gifts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  gift_id uuid not null references private.wantiss_wish_fulfillments(gift_id) on delete cascade,
  primary key (owner_id, gift_id)
);
alter table private.wantiss_shared_gifts enable row level security;
revoke all on private.wantiss_shared_gifts from public, anon, authenticated, service_role;

create function private.wish_profile_is_visible(p_person uuid)
returns boolean language sql stable set search_path = '' as $$
  select auth.uid() is not null and p_person is not null
    and not exists (
      select 1 from public.user_friendships relation
      where relation.status = 'blocked'
        and ((relation.requester_id = auth.uid() and relation.recipient_id = p_person)
          or (relation.requester_id = p_person and relation.recipient_id = auth.uid()))
    );
$$;
revoke all on function private.wish_profile_is_visible(uuid) from public, anon, authenticated;

create or replace function private.wish_recognition_counts(p_person uuid)
returns table(granted bigint, received bigint)
language sql stable security definer set search_path = '' as $$
  select
    case when p_person = auth.uid() or coalesce(privacy.show_wishes_granted, true) then
      (select count(*) from private.wantiss_wish_fulfillments gift
       where gift.giver_id = p_person and gift.fulfillment_status = 'delivered')
    end,
    case when p_person = auth.uid() or coalesce(privacy.show_wishes_came_true, true) then
      (select count(*) from private.wantiss_wish_fulfillments gift
       where gift.recipient_id = p_person and gift.fulfillment_status = 'delivered')
    end
  from (select p_person as id) profile
  left join public.user_profile_visibility privacy on privacy.user_id = profile.id
  where private.wish_profile_is_visible(p_person);
$$;

-- Only the trusted fulfillment service can attach a catalog title to a gift.
-- The snapshot stays unchanged after an owner chooses to share it.
create function private.record_wish_gift_product(p_gift uuid, p_product uuid)
returns boolean language sql security definer set search_path = '' as $$
  with linked as (
    update private.wantiss_wish_fulfillments gift
    set product_title = left(btrim(product.title), 160)
    from public.products product
    where gift.gift_id = p_gift and gift.product_title is null
      and product.id = p_product and nullif(btrim(product.title), '') is not null
    returning gift.gift_id
  )
  select exists(select 1 from linked);
$$;
revoke all on function private.record_wish_gift_product(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function private.record_wish_gift_product(uuid, uuid) to service_role;

create function public.wantiss_record_wish_gift_product(p_gift uuid, p_product uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.record_wish_gift_product(p_gift, p_product);
$$;
revoke all on function public.wantiss_record_wish_gift_product(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.wantiss_record_wish_gift_product(uuid, uuid) to service_role;

create function private.set_wish_gift_sharing(p_gift uuid, p_shared boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := auth.uid();
begin
  if owner is null or p_shared is null or not exists (
    select 1 from private.wantiss_wish_fulfillments gift
    where gift.gift_id = p_gift and owner in (gift.giver_id, gift.recipient_id)
      and (not p_shared or (gift.fulfillment_status = 'delivered' and gift.product_title is not null))
  ) then
    return false;
  end if;

  if p_shared then
    insert into private.wantiss_shared_gifts(owner_id, gift_id) values(owner, p_gift)
      on conflict (owner_id, gift_id) do nothing;
  else
    delete from private.wantiss_shared_gifts shared where shared.owner_id = owner and shared.gift_id = p_gift;
  end if;
  return true;
end;
$$;

create function private.profile_gift_activity(p_person uuid, p_direction text, p_offset integer)
returns table(row_key uuid, product_title text, delivered_at timestamptz, shared boolean)
language sql stable security definer set search_path = '' as $$
  select
    case when auth.uid() = p_person then gift.gift_id else md5(gift.gift_id::text || ':' || p_person::text)::uuid end,
    gift.product_title,
    case when auth.uid() = p_person then gift.verified_delivered_at end,
    shared.gift_id is not null
  from private.wantiss_wish_fulfillments gift
  left join private.wantiss_shared_gifts shared on shared.owner_id = p_person and shared.gift_id = gift.gift_id
  left join public.user_profile_visibility privacy on privacy.user_id = p_person
  where private.wish_profile_is_visible(p_person) and gift.fulfillment_status = 'delivered'
    and ((p_direction = 'granted' and gift.giver_id = p_person)
      or (p_direction = 'received' and gift.recipient_id = p_person))
    and (auth.uid() = p_person or
      (privacy.show_granted_gift_items and privacy.show_received_gift_items
        and shared.gift_id is not null and gift.product_title is not null))
  order by gift.verified_delivered_at desc, gift.gift_id
  limit 31 offset greatest(coalesce(p_offset, 0), 0);
$$;

create function private.set_wishlist_wish_sharing(p_favorite uuid, p_shared boolean)
returns boolean language sql security definer set search_path = '' as $$
  with changed as (
    update public.favorites favorite set wishlist_public = p_shared
    where favorite.id = p_favorite and favorite.user_id = auth.uid() and p_shared is not null
      and (not p_shared or exists (
        select 1 from public.products product where product.id = favorite.product_id and product.is_active
      ))
    returning favorite.id
  )
  select exists(select 1 from changed);
$$;

create function private.profile_wishlist(p_person uuid, p_offset integer)
returns table(row_key uuid, title text, image_url text, shared boolean)
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() = p_person then favorite.id else product.id end,
    product.title, product.image_url, favorite.wishlist_public
  from public.favorites favorite
  join public.products product on product.id = favorite.product_id and product.is_active
  where favorite.user_id = p_person and private.wish_profile_is_visible(p_person)
    and (auth.uid() = p_person or favorite.wishlist_public)
  order by favorite.created_at desc, favorite.id
  limit 31 offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function private.set_wish_gift_sharing(uuid, boolean), private.profile_gift_activity(uuid, text, integer),
  private.set_wishlist_wish_sharing(uuid, boolean), private.profile_wishlist(uuid, integer) from public, anon, authenticated;
grant execute on function private.set_wish_gift_sharing(uuid, boolean), private.profile_gift_activity(uuid, text, integer),
  private.set_wishlist_wish_sharing(uuid, boolean), private.profile_wishlist(uuid, integer) to authenticated;

create function public.wantiss_set_wish_gift_sharing(p_gift uuid, p_shared boolean)
returns boolean language sql security invoker set search_path = '' as $$
  select private.set_wish_gift_sharing(p_gift, p_shared);
$$;

create function public.wantiss_profile_gift_activity(p_person uuid, p_direction text, p_offset integer default 0)
returns table(row_key uuid, product_title text, delivered_at timestamptz, shared boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.profile_gift_activity(p_person, p_direction, p_offset);
$$;

create function public.wantiss_set_wishlist_wish_sharing(p_favorite uuid, p_shared boolean)
returns boolean language sql security invoker set search_path = '' as $$
  select private.set_wishlist_wish_sharing(p_favorite, p_shared);
$$;

create function public.wantiss_profile_wishlist(p_person uuid, p_offset integer default 0)
returns table(row_key uuid, title text, image_url text, shared boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.profile_wishlist(p_person, p_offset);
$$;

revoke all on function public.wantiss_set_wish_gift_sharing(uuid, boolean), public.wantiss_profile_gift_activity(uuid, text, integer),
  public.wantiss_set_wishlist_wish_sharing(uuid, boolean), public.wantiss_profile_wishlist(uuid, integer) from public, anon, authenticated;
grant execute on function public.wantiss_set_wish_gift_sharing(uuid, boolean), public.wantiss_profile_gift_activity(uuid, text, integer),
  public.wantiss_set_wishlist_wish_sharing(uuid, boolean), public.wantiss_profile_wishlist(uuid, integer) to authenticated;
