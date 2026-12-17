begin;

-- The existing Finance viewer can triage a payment without receiving payer or
-- recipient IDs, Stripe identifiers, customer details or authority to move money.
create function public.wantiss_admin_money_request_reviews(p_after uuid default null,p_limit integer default 50)
returns table(
  payment_id uuid,request_id uuid,review_state text,currency text,
  captured_minor bigint,refund_remaining_minor bigint,refunded_after_credit_minor bigint
)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true'
      or public.wantiss_has_permission('finance.view','view') is not true then
    raise exception 'Finance access denied' using errcode='42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Invalid review page size' using errcode='22023';
  end if;
  return query
  with reviews as (
    select c.payment_id, p.money_request_id,
      case when c.disposition='refund_required' then 'uncredited_refund' else 'credited_refund_review' end as status,
      c.currency,c.amount_minor,
      case when c.disposition='refund_required' then c.amount_minor-c.refunded_minor else 0::bigint end as remaining,
      c.credited_refund_review_minor as after_credit
    from private.money_request_card_captures c
    join public.wallet_payments p on p.id=c.payment_id
    where (p_after is null or c.payment_id>p_after)
      and (c.disposition='refund_required' or (c.disposition='credited' and c.credited_refund_review_minor>0))
    union all
    select p.id,q.request_id,'unattached_checkout',q.currency,null::bigint,null::bigint,null::bigint
    from private.money_request_quotes q
    join public.wallet_payments p on p.id=q.card_payment_id
    where (p_after is null or p.id>p_after) and q.state='card_pending' and p.status='pending'
      and q.confirmed_at<now()-interval '23 hours'
      and p.metadata->>'stripe_checkout_session_id' is null
      and not exists (select from private.money_request_card_captures c where c.payment_id=p.id)
  )
  select r.payment_id,r.money_request_id,r.status,r.currency,r.amount_minor,r.remaining,r.after_credit
  from reviews r order by r.payment_id limit p_limit;
end;
$$;
revoke all on function public.wantiss_admin_money_request_reviews(uuid,integer)
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_admin_money_request_reviews(uuid,integer) to authenticated;
commit;
