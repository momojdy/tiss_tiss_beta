-- Nationality is a display preference. The owner-only RPCs provide the write path.
create domain private.wallet_nationality_code as text check (value in (
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT',
  'AU', 'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI',
  'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY',
  'BZ', 'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN',
  'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM',
  'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK',
  'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL',
  'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU', 'GW', 'GY', 'HK', 'HM',
  'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR',
  'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN',
  'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS',
  'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK',
  'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW',
  'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP',
  'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM',
  'PN', 'PR', 'PS', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW',
  'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM',
  'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SX', 'SY', 'SZ', 'TC', 'TD', 'TF',
  'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW',
  'TZ', 'UA', 'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI',
  'VN', 'VU', 'WF', 'WS', 'YE', 'YT', 'ZA', 'ZM', 'ZW'
));

create table private.wallet_nationality (
  user_id uuid primary key references auth.users(id) on delete cascade,
  primary_code private.wallet_nationality_code not null,
  secondary_code private.wallet_nationality_code,
  changed_at timestamptz not null,
  check (primary_code is distinct from secondary_code)
);

alter table private.wallet_nationality enable row level security;
revoke all on table private.wallet_nationality from public, anon, authenticated;

create function public.get_my_wallet_nationality()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_choice private.wallet_nationality%rowtype;
  v_unlocks_at timestamptz;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_choice from private.wallet_nationality where user_id = v_user;
  v_unlocks_at := v_choice.changed_at + interval '2880 hours';

  return jsonb_build_object(
    'primary_code', v_choice.primary_code,
    'secondary_code', v_choice.secondary_code,
    'change_available_at', v_unlocks_at,
    'can_change', v_unlocks_at is null or v_unlocks_at <= now()
  );
end;
$$;

create function public.set_my_wallet_nationality(p_primary_code text, p_secondary_code text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_primary private.wallet_nationality_code;
  v_secondary private.wallet_nationality_code;
  v_now timestamptz := clock_timestamp();
  v_choice jsonb;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_primary := upper(btrim(p_primary_code));
  v_secondary := upper(btrim(p_secondary_code));
  if v_primary is null or v_primary = v_secondary then
    raise exception 'Choose one or two different nationalities' using errcode = '22023';
  end if;

  -- The conflicting row is locked by the upsert. An identical retry leaves
  -- the original timestamp in place. The interval is 120 elapsed days.
  insert into private.wallet_nationality as current_choice(user_id, primary_code, secondary_code, changed_at)
    values (v_user, v_primary, v_secondary, v_now)
    on conflict (user_id) do update
    set primary_code = excluded.primary_code, secondary_code = excluded.secondary_code, changed_at = excluded.changed_at
    where current_choice.changed_at + interval '2880 hours' <= v_now
      and (current_choice.primary_code, current_choice.secondary_code)
        is distinct from (excluded.primary_code, excluded.secondary_code);

  v_choice := public.get_my_wallet_nationality();
  return v_choice || jsonb_build_object('saved',
    v_choice->>'primary_code' is not distinct from v_primary::text
      and v_choice->>'secondary_code' is not distinct from v_secondary::text);
end;
$$;

revoke all on function public.get_my_wallet_nationality() from public, anon, authenticated;
revoke all on function public.set_my_wallet_nationality(text, text) from public, anon, authenticated;
grant execute on function public.get_my_wallet_nationality() to authenticated;
grant execute on function public.set_my_wallet_nationality(text, text) to authenticated;
