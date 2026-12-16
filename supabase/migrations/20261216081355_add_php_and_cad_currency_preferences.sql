-- These are display preferences. Checkout currencies and conversion rates are separate.
alter table public.profiles
  drop constraint profiles_preferred_currency_check,
  add constraint profiles_preferred_currency_check
    check (preferred_currency in ('USD', 'HTG', 'DOP', 'PHP', 'CAD'));

alter table public.user_settings
  drop constraint user_settings_currency_check,
  add constraint user_settings_currency_check
    check (currency in ('USD', 'HTG', 'DOP', 'PHP', 'CAD'));

create or replace function public.set_my_currency_preference(p_currency text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_saved_currency text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_currency is null or p_currency not in ('USD', 'HTG', 'DOP', 'PHP', 'CAD') then
    raise exception 'Unsupported currency preference' using errcode = '22023';
  end if;

  update public.profiles
    set preferred_currency = p_currency
    where id = v_user_id
    returning preferred_currency into v_saved_currency;
  if v_saved_currency is distinct from p_currency then
    raise exception 'Could not update account currency' using errcode = '42501';
  end if;

  insert into public.user_settings (user_id, currency)
    values (v_user_id, p_currency)
    on conflict (user_id) do update
      set currency = excluded.currency, updated_at = now()
    returning currency into v_saved_currency;
  if v_saved_currency is distinct from p_currency then
    raise exception 'Could not update settings currency' using errcode = '42501';
  end if;

  return v_saved_currency;
end;
$$;

revoke all on function public.set_my_currency_preference(text) from public, anon;
grant execute on function public.set_my_currency_preference(text) to authenticated;
