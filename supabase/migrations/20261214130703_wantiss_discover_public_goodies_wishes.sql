-- Discovery exposes catalog details for explicitly shared, grantable wishes.
create function public.wantiss_discover_goodies_wishes()
returns table(id uuid, name text, photo_url text, price numeric, owner_name text)
language sql stable security definer set search_path = '' as $$
  select w.id, p.name, p.photo_url, p.price,
    coalesce(nullif(btrim(profile.profile_nickname), ''), 'Wantiss member')
  from private.goodies_wishes w
  join lateral private.goodies_wish_product(w.product_id, w.store_id) p on true
  left join public.profiles profile on profile.id = w.owner_id
  where auth.uid() is not null
    and private.goodies_customer_can_access()
    and w.shared
    and w.owner_id <> auth.uid()
    and private.goodies_wish_can_view(auth.uid(), w.owner_id, w.shared)
    and not exists (
      select 1 from public.business_members member
      where member.user_id = auth.uid() and member.business_id = p.business_id
    )
    and not exists (
      select 1 from private.goodies_wish_orders gift
      where gift.wish_id = w.id and gift.recognition_status in ('pending', 'delivered', 'disputed')
    )
  order by row_number() over (partition by w.owner_id order by w.id), w.id
  limit 8;
$$;

revoke all on function public.wantiss_discover_goodies_wishes() from public, anon, authenticated;
grant execute on function public.wantiss_discover_goodies_wishes() to authenticated;
