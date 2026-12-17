-- Signed-in Wallet cash flow, grouped into fixed UTC intervals.
-- Invoker RLS also applies to every ledger row read by this function.
create function public.get_my_wallet_cash_flow(p_days integer)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  ends_at timestamptz := statement_timestamp();
  begins_at timestamptz;
  bucket_count integer;
  bucket_width interval;
  report jsonb;
begin
  if member_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_days is null or p_days not in (7, 30, 90) then
    raise exception 'Invalid Wallet insights period' using errcode = '22023';
  end if;

  bucket_count := case p_days when 7 then 7 when 30 then 6 else 9 end;
  bucket_width := (p_days / bucket_count) * interval '24 hours';
  begins_at := ends_at - bucket_count * bucket_width;

  with by_period as (
    select date_bin(bucket_width, t.created_at, begins_at) as period_start,
      sum(abs(coalesce(t.wallet_amount,t.amount))) filter (where t.direction='credit') as incoming,
      sum(abs(coalesce(t.wallet_amount,t.amount))) filter (where t.direction='debit') as outgoing,
      count(*) as transactions
    from public.wallet_transactions t
    where t.user_id = member_id and t.created_at >= begins_at and t.created_at < ends_at
      and t.status = 'completed' and coalesce(t.wallet_currency, 'USD') = 'USD'
      and t.direction in ('credit','debit')
    group by 1
  ), periods as (
    select period_start, period_start + bucket_width as period_end,
      coalesce(incoming, 0) as incoming, coalesce(outgoing, 0) as outgoing,
      coalesce(transactions, 0) as transactions
    from generate_series(begins_at, ends_at - bucket_width, bucket_width) as bucket(period_start)
    left join by_period using (period_start)
  )
  select jsonb_build_object('as_of',ends_at,'incoming',sum(incoming),'outgoing',sum(outgoing),
    'transactions',sum(transactions),'buckets',jsonb_agg(to_jsonb(periods) order by period_start))
    into report from periods;

  return report;
end;
$$;

revoke all on function public.get_my_wallet_cash_flow(integer) from public, anon, authenticated;
grant execute on function public.get_my_wallet_cash_flow(integer) to authenticated;
