-- Delivery preferences use the shared owner-only address book.
alter table public.user_profile_visibility
  add column wishlist_delivery_address_id uuid references public.user_addresses(id) on delete set null;

grant select (wishlist_delivery_address_id), insert (wishlist_delivery_address_id), update (wishlist_delivery_address_id)
  on public.user_profile_visibility to authenticated;

create function public.check_wishlist_delivery_address()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.wishlist_delivery_address_id is not null and not exists (
    select 1 from public.user_addresses address
    where address.id = new.wishlist_delivery_address_id and address.user_id = new.user_id
      and nullif(btrim(address.street_address), '') is not null
      and nullif(btrim(address.city), '') is not null
      and nullif(btrim(address.country), '') is not null
      and nullif(btrim(address.phone_number), '') is not null
  ) then
    raise exception 'Choose one of your complete delivery addresses' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.check_wishlist_delivery_address() from public, anon, authenticated;
create trigger check_wishlist_delivery_address
before insert or update of wishlist_delivery_address_id, user_id on public.user_profile_visibility
for each row execute function public.check_wishlist_delivery_address();
