-- Additive paging candidate. Reserve the migration version through Agent 2.
-- The original seven-row RPC remains available for existing callers.
create function public.get_my_wallet_activity_page(
  p_expected_owner uuid,
  p_filter text default 'all',
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_before_category text default null
)
returns table(
  id uuid, activity_category text, source_feature text, transaction_type text,
  direction text, money_amount numeric, money_currency text, points_amount integer,
  status text, title text, subtitle text, reference_id text, metadata jsonb,
  created_at timestamptz
)
language plpgsql stable security definer
set search_path = ''
as $wallet_activity$
declare
  caller uuid := (select auth.uid());
  activity_filter text := lower(p_filter);
begin
  if caller is null or p_expected_owner is distinct from caller then
    raise exception using errcode = '42501', message = 'Wallet session changed';
  end if;
  if activity_filter is null or activity_filter not in ('all', 'money', 'points', 'transfers') then
    raise exception using errcode = '22023', message = 'Invalid Wallet activity filter';
  end if;
  if num_nonnulls(p_before_created_at, p_before_id, p_before_category) not in (0, 3)
     or (p_before_category is not null and p_before_category not in ('money', 'points')) then
    raise exception using errcode = '22023', message = 'Invalid Wallet activity cursor';
  end if;

  return query
  select page.*
  from (
    select wt.id, 'money'::text as activity_category,
      coalesce(wt.feature_name, 'wallet') as source_feature,
      coalesce(wt.activity_type, 'transaction') as transaction_type,
      coalesce(wt.direction, 'credit') as direction,
      coalesce(wt.wallet_amount, wt.amount) as money_amount,
      coalesce(wt.wallet_currency, 'USD') as money_currency,
      0::integer as points_amount, wt.status,
      coalesce(wt.description, 'Wallet transaction') as title,
      null::text as subtitle, wt.reference_id, wt.metadata, wt.created_at
    from public.wallet_transactions wt
    where wt.user_id = caller and wt.created_at >= now() - interval '2 months'
      and (
        activity_filter in ('all', 'money')
        or (
          activity_filter = 'transfers'
          and wt.activity_type in ('send', 'receive', 'transfer', 'request', 'money_request')
        )
      )
      and (p_before_created_at is null or
        (wt.created_at, wt.id, 'money'::text) < (p_before_created_at, p_before_id, p_before_category))
    union all
    select wpt.id, 'points'::text, wpt.source_feature, wpt.transaction_type, wpt.direction,
      0::numeric, null::text, wpt.points_amount::integer, wpt.status, wpt.title,
      wpt.subtitle, wpt.reference_id, wpt.metadata, wpt.created_at
    from public.wallet_points_transactions wpt
    where wpt.user_id = caller and wpt.created_at >= now() - interval '2 months'
      and activity_filter in ('all', 'points')
      and (p_before_created_at is null or
        (wpt.created_at, wpt.id, 'points'::text) < (p_before_created_at, p_before_id, p_before_category))
  ) page
  order by page.created_at desc, page.id desc, page.activity_category desc
  limit 7;
end;
$wallet_activity$;

revoke all on function public.get_my_wallet_activity_page(uuid, text, timestamptz, uuid, text)
  from public, anon, authenticated;
grant execute on function public.get_my_wallet_activity_page(uuid, text, timestamptz, uuid, text)
  to authenticated, service_role;
