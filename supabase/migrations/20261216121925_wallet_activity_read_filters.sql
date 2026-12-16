-- Read-only filters shared with the Wallet replacement candidate.
create or replace function private.wallet_activity_matches(p_filter text, p_type text, p_direction text)
returns boolean language sql immutable set search_path = '' as $$
  select case lower(p_filter)
    when 'all' then true
    when 'money' then true
    when 'transfers' then coalesce(p_type, '') in
      ('send','receive','transfer','wallet_transfer','request','money_request','money_request_payment')
    when 'topups' then coalesce(p_type, '') in ('topup','top_up','wallet_topup','wallet_top_up')
    when 'payments' then p_direction = 'debit' and
      (right(p_type,8) = '_payment' and p_type <> 'money_request_payment'
        or p_type in ('purchase','stayz_booking','stayz_change','stayz_extension'))
    else false
  end;
$$;
revoke all on function private.wallet_activity_matches(text,text,text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_wallet_activity(p_filter text DEFAULT 'all'::text, p_limit integer DEFAULT 7, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, activity_category text, source_feature text, transaction_type text, direction text, money_amount numeric, money_currency text, points_amount integer, status text, title text, subtitle text, reference_id text, metadata jsonb, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY

  SELECT
    wt.id,
    'money'::text,
    COALESCE(wt.feature_name, 'wallet'),
    COALESCE(wt.activity_type, 'transaction'),
    COALESCE(wt.direction, 'credit'),
    COALESCE(wt.wallet_amount, wt.amount),
    COALESCE(wt.wallet_currency, 'USD'),
    0::integer,
    wt.status,
    COALESCE(wt.description, 'Wallet transaction'),
    NULL::text,
    wt.reference_id,
    wt.metadata,
    wt.created_at
  FROM public.wallet_transactions wt
  WHERE wt.user_id = auth.uid()
    AND wt.created_at >= now() - interval '2 months'
    AND private.wallet_activity_matches(p_filter, wt.activity_type, wt.direction)

  UNION ALL

  SELECT
    wpt.id,
    'points'::text,
    wpt.source_feature,
    wpt.transaction_type,
    wpt.direction,
    0::numeric,
    NULL::text,
    wpt.points_amount::integer,
    wpt.status,
    wpt.title,
    wpt.subtitle,
    wpt.reference_id,
    wpt.metadata,
    wpt.created_at
  FROM public.wallet_points_transactions wpt
  WHERE wpt.user_id = auth.uid()
    AND wpt.created_at >= now() - interval '2 months'
    AND (
      lower(p_filter) = 'all'
      OR lower(p_filter) = 'points'
    )

  ORDER BY 13 DESC, 1 DESC
  LIMIT GREATEST(1, LEAST(p_limit, 7))
  OFFSET GREATEST(0, p_offset);

END;
$function$;

create function public.get_my_wallet_insights()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'incoming',coalesce(sum(coalesce(t.wallet_amount,t.amount)) filter (where t.direction='credit'),0),
    'outgoing',coalesce(sum(coalesce(t.wallet_amount,t.amount)) filter (where t.direction='debit'),0),
    'transactions',count(*)
  )
  from public.wallet_transactions t
  where auth.uid() is not null and t.user_id=auth.uid()
    and t.created_at>=now()-interval '30 days'
    and t.status='completed' and coalesce(t.wallet_currency,'USD')='USD';
$$;
revoke all on function public.get_my_wallet_insights() from public, anon, authenticated;
grant execute on function public.get_my_wallet_insights() to authenticated;
