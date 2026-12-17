begin;
set local lock_timeout = '3s';

-- Keep historical ledger entries. Expand only the original currency used by this rail.
alter table public.wallet_transactions drop constraint wallet_transactions_original_currency_check;
alter table public.wallet_transactions add constraint wallet_transactions_original_currency_check
  check (original_currency in ('USD','HTG','DOP','CAD','PHP')) not valid;

create table private.money_request_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.money_requests(id),
  payer_id uuid not null,
  recipient_id uuid not null,
  local_amount numeric(20,2) not null check (local_amount > 0),
  currency text not null check (currency in ('USD','HTG','DOP','CAD','PHP')),
  rate_id uuid references public.exchange_rates(id),
  wantiss_rate numeric not null check (wantiss_rate > 0),
  usd_amount numeric(20,2) not null check (usd_amount > 0),
  expires_at timestamptz,
  card_payment_id uuid unique references public.wallet_payments(id),
  confirmed_at timestamptz,
  state text not null default 'quoted' check (state in ('quoted','card_pending','settled','card_closed')),
  check ((currency='USD' and rate_id is null and wantiss_rate=1)
      or (currency<>'USD' and rate_id is not null and expires_at is not null))
);
alter table private.money_request_quotes enable row level security;
revoke all on private.money_request_quotes from public, anon, authenticated, service_role;
create unique index money_request_current_preview
  on private.money_request_quotes(request_id,payer_id,recipient_id,local_amount,currency,rate_id,wantiss_rate,expires_at)
  nulls not distinct
  where state='quoted';
create unique index money_request_one_pending_card
  on private.money_request_quotes(request_id) where state='card_pending';

create table private.money_request_card_captures (
  payment_id uuid primary key references public.wallet_payments(id),
  intent text not null unique,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency in ('USD','HTG','DOP','CAD','PHP')),
  disposition text not null check (disposition in ('credited','refund_required','refunded')),
  refunded_minor bigint not null default 0 check (refunded_minor between 0 and amount_minor),
  credited_refund_review_minor bigint not null default 0 check (credited_refund_review_minor between 0 and amount_minor),
  check ((disposition='refunded') = (refunded_minor=amount_minor))
);
alter table private.money_request_card_captures enable row level security;
revoke all on private.money_request_card_captures from public, anon, authenticated, service_role;

create function private.money_request_payer() returns uuid language plpgsql stable set search_path='' as $$
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'Money request sign-in required' using errcode='42501';
  end if;
  return auth.uid();
end;
$$;

create function private.money_request_rate(p_currency text) returns public.exchange_rates
language sql volatile set search_path='' as $$
  select e from public.exchange_rates e
  where e.from_currency='USD' and e.to_currency=p_currency and e.is_active
    and e.created_at<=clock_timestamp() and e.expires_at>clock_timestamp()
    and e.wantiss_rate>0 and e.wantiss_rate::text not in ('NaN','Infinity','-Infinity')
  order by e.created_at desc,e.id desc limit 1;
$$;

create function private.check_money_request_quote(
  p_request public.money_requests, p_quote private.money_request_quotes
) returns void language plpgsql set search_path='' as $$
declare current_rate public.exchange_rates;
begin
  if p_quote.id is null or p_quote.state <> 'quoted' or
      p_quote.request_id is distinct from p_request.id or p_quote.payer_id is distinct from p_request.payer_id or
      p_quote.recipient_id is distinct from p_request.requester_id or p_quote.local_amount is distinct from p_request.amount or
      p_quote.currency is distinct from upper(p_request.currency) then
    raise exception 'money_request_refresh_quote' using errcode='PT409';
  end if;
  if p_quote.currency <> 'USD' then
    current_rate := private.money_request_rate(p_quote.currency);
    if p_quote.expires_at <= clock_timestamp() or current_rate.id is distinct from p_quote.rate_id or
        current_rate.wantiss_rate is distinct from p_quote.wantiss_rate or
        current_rate.expires_at is distinct from p_quote.expires_at then
      raise exception 'money_request_refresh_quote' using errcode='PT409';
    end if;
  end if;
end;
$$;

create function public.preview_money_request_quote(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.money_request_payer();
  request public.money_requests;
  rate public.exchange_rates;
  quote private.money_request_quotes;
  request_currency text;
  usd numeric;
  balance numeric;
  card_pending boolean;
begin
  select * into request from public.money_requests m where m.id=p_request_id and m.payer_id=actor;
  if not found then raise exception 'Money request unavailable' using errcode='42501'; end if;
  if request.status <> 'pending' then
    return jsonb_build_object('status',case when request.status='accepted' then 'paid' else 'resolved' end);
  end if;
  request_currency := upper(request.currency);
  if request.requester_id=request.payer_id or request_currency not in ('USD','HTG','DOP','CAD','PHP') or
      request.amount<=0 or request.amount>=1000000000000000000 or request.amount<>round(request.amount,2) or
      request.amount::text in ('NaN','Infinity','-Infinity') then
    return jsonb_build_object('status','unavailable');
  end if;

  select * into quote from private.money_request_quotes q where q.request_id=request.id and q.state='card_pending';
  card_pending := found;
  if not card_pending then
    if request_currency='USD' then
      usd := request.amount;
    else
      rate := private.money_request_rate(request_currency);
      if rate.id is null then return jsonb_build_object('status','rate_unavailable'); end if;
      usd := round(request.amount/rate.wantiss_rate,2);
      if usd<=0 or usd>=1000000000000000000 then return jsonb_build_object('status','unavailable'); end if;
    end if;
    insert into private.money_request_quotes as saved
      (request_id,payer_id,recipient_id,local_amount,currency,rate_id,wantiss_rate,usd_amount,expires_at)
      values(request.id,actor,request.requester_id,request.amount,request_currency,rate.id,coalesce(rate.wantiss_rate,1),usd,rate.expires_at)
    on conflict (request_id,payer_id,recipient_id,local_amount,currency,rate_id,wantiss_rate,expires_at) where state='quoted'
      do update set id=saved.id
    returning saved.* into quote;
  end if;

  select w.balance into balance from public.wallets w where w.user_id=actor;
  return jsonb_build_object('status',case when card_pending then 'card_pending' else 'quoted' end,
    'quote_id',quote.id,'amount',quote.local_amount,'currency',quote.currency,'rate',quote.wantiss_rate,
    'recipient_usd',quote.usd_amount,'expires_at',quote.expires_at,'wallet_balance',balance,
    'can_pay_with_wallet',not card_pending and coalesce(balance>=quote.usd_amount,false));
end;
$$;

-- Caller holds the request and applicable Wallet row locks. Posted amounts are USD.
create function private.post_money_request_credit(
  p_request public.money_requests, p_wallet uuid, p_local numeric, p_currency text, p_usd numeric,
  p_rate numeric, p_quote_id uuid, p_card_payment_id uuid
) returns uuid language plpgsql set search_path='' as $$
declare credit_id uuid;
begin
  update public.wallets set balance=balance+p_usd,updated_at=now() where id=p_wallet and user_id=p_request.requester_id;
  if not found then raise exception 'Recipient Wallet unavailable' using errcode='55000'; end if;
  insert into public.wallet_transactions
    (user_id,amount,original_amount,original_currency,wallet_amount,wallet_currency,wantiss_rate,
     feature_name,counterparty_user_id,activity_type,direction,status,description,reference_id,metadata)
  values(p_request.requester_id,p_usd,p_local,p_currency,p_usd,'USD',p_rate,'wallet',p_request.payer_id,
    'receive','credit','completed',case when p_card_payment_id is null then 'Money request received'
      else 'Money request received by bank card' end,p_request.id::text,
    jsonb_strip_nulls(jsonb_build_object('money_request_id',p_request.id,'quote_id',p_quote_id,
      'wallet_payment_id',p_card_payment_id,'payment_method',case when p_card_payment_id is null then 'wallet' else 'card' end)))
  returning id into credit_id;
  update public.money_requests set status='accepted',resolved_at=now(),wallet_transaction_id=credit_id where id=p_request.id;
  insert into public.wallet_notifications(user_id,notification_type,title,body,reference_id,metadata)
  values(p_request.requester_id,'money_request_accepted','Money request paid','Your money request has been paid.',
    credit_id::text,jsonb_build_object('request_id',p_request.id,'amount',p_usd,'currency','USD',
      'original_amount',p_local,'original_currency',p_currency,'payer_id',p_request.payer_id));
  return credit_id;
end;
$$;

create function public.pay_money_request_with_quote(p_request_id uuid,p_quote_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.money_request_payer();
  request public.money_requests;
  quote private.money_request_quotes;
  payer public.wallets;
  recipient public.wallets;
begin
  select * into request from public.money_requests m where m.id=p_request_id and m.payer_id=actor for update;
  if not found then raise exception 'Money request unavailable' using errcode='42501'; end if;
  select * into quote from private.money_request_quotes q
    where q.id=p_quote_id and q.request_id=request.id and q.payer_id=actor for update;
  if request.status <> 'pending' then
    return request.status='accepted' and coalesce(quote.state='settled' and quote.card_payment_id is null,false);
  end if;
  if exists(select from private.money_request_quotes q where q.request_id=request.id and q.state='card_pending') then
    raise exception 'money_request_card_pending' using errcode='55000';
  end if;
  perform 1 from public.wallets w where w.user_id in(actor,request.requester_id) order by w.id for update;
  select * into payer from public.wallets w where w.user_id=actor;
  select * into recipient from public.wallets w where w.user_id=request.requester_id;
  if payer.id is null or recipient.id is null or actor=request.requester_id then
    raise exception 'Wallet unavailable' using errcode='55000';
  end if;
  perform private.check_money_request_quote(request,quote);
  if payer.balance<quote.usd_amount then raise exception 'Insufficient balance' using errcode='22023'; end if;

  update public.wallets set balance=balance-quote.usd_amount,updated_at=now() where id=payer.id;
  insert into public.wallet_transactions
    (user_id,amount,original_amount,original_currency,wallet_amount,wallet_currency,wantiss_rate,
     feature_name,counterparty_user_id,activity_type,direction,status,description,reference_id,metadata)
  values(actor,quote.usd_amount,quote.local_amount,quote.currency,quote.usd_amount,'USD',quote.wantiss_rate,
     'wallet',request.requester_id,'send','debit','completed','Money request paid',request.id::text,
     jsonb_build_object('money_request_id',request.id,'quote_id',quote.id,'payment_method','wallet'));
  perform private.post_money_request_credit(request,recipient.id,quote.local_amount,quote.currency,
    quote.usd_amount,quote.wantiss_rate,quote.id,null);
  update private.money_request_quotes set state='settled',confirmed_at=clock_timestamp() where id=quote.id;
  return true;
end;
$$;

-- Preserve USD callers during the paired UI upgrade. Non-USD requires the displayed quote.
alter function public.accept_money_request(uuid) set schema private;
revoke all on function private.accept_money_request(uuid) from public, anon, authenticated, service_role;
create function public.accept_money_request(p_request_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare preview jsonb;
begin
  perform 1 from public.money_requests m where m.id=p_request_id and m.payer_id=private.money_request_payer()
    and upper(m.currency)='USD' and m.status='pending' for update;
  if not found then return false; end if;
  preview := public.preview_money_request_quote(p_request_id);
  return public.pay_money_request_with_quote(p_request_id,(preview->>'quote_id')::uuid);
end;
$$;

create function public.reserve_money_request_checkout(p_payer uuid,p_request_id uuid,p_quote_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare request public.money_requests; quote private.money_request_quotes; payment public.wallet_payments;
begin
  select * into request from public.money_requests m where m.id=p_request_id and m.payer_id=p_payer for update;
  if not found then raise exception 'Money request unavailable' using errcode='42501'; end if;
  select * into quote from private.money_request_quotes q
    where q.id=p_quote_id and q.request_id=request.id and q.payer_id=p_payer for update;
  if request.status <> 'pending' or quote.state in ('settled','card_closed') then
    return jsonb_build_object('status','resolved');
  end if;
  if quote.state='card_pending' then
    select * into strict payment from public.wallet_payments where id=quote.card_payment_id;
    if payment.metadata->>'stripe_checkout_session_id' is null and quote.confirmed_at<clock_timestamp()-interval '23 hours' then
      -- Stripe may prune idempotency keys after 24 hours. Unattached attempts need reconciliation.
      return jsonb_build_object('status','reconciliation_required');
    end if;
  else
    perform private.check_money_request_quote(request,quote);
    if quote.local_amount>90071992547409.91 then return jsonb_build_object('status','unavailable'); end if;
    if request.requester_id=p_payer or not exists(select from public.wallets w where w.user_id=request.requester_id) then
      raise exception 'Recipient Wallet unavailable' using errcode='55000';
    end if;
    if exists(select from private.money_request_quotes q where q.request_id=request.id and q.state='card_pending') then
      return jsonb_build_object('status','card_pending');
    end if;
    insert into public.wallet_payments(user_id,money_request_id,amount,currency,payment_method,status,metadata)
    values(p_payer,request.id,quote.local_amount,quote.currency,'card','pending',jsonb_build_object('purpose','money_request'))
    returning * into payment;
    update private.money_request_quotes set state='card_pending',card_payment_id=payment.id,confirmed_at=clock_timestamp()
      where id=quote.id;
  end if;
  return jsonb_build_object('status','reserved','payment_id',payment.id,'amount_minor',(payment.amount*100)::bigint,
    'currency',payment.currency,'session_id',payment.metadata->>'stripe_checkout_session_id');
end;
$$;

create function public.attach_money_request_checkout(p_payment uuid,p_session text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if p_session is null or p_session !~ '^cs_[a-zA-Z0-9_]+$' or length(p_session)>255 then
    raise exception 'Invalid Checkout session' using errcode='22023';
  end if;
  update public.wallet_payments p
    set metadata=jsonb_set(p.metadata,'{stripe_checkout_session_id}',to_jsonb(p_session)),updated_at=now()
  where p.id=p_payment and p.status='pending' and exists(
    select from private.money_request_quotes q where q.card_payment_id=p.id and q.state='card_pending')
    and (p.metadata->>'stripe_checkout_session_id' is null or p.metadata->>'stripe_checkout_session_id'=p_session);
  return found;
end;
$$;

create function public.expire_money_request_checkout(p_payment uuid,p_session text) returns boolean
language plpgsql security definer set search_path='' as $$
declare request_id uuid;
begin
  select p.money_request_id into request_id from public.wallet_payments p where p.id=p_payment;
  perform 1 from public.money_requests m where m.id=request_id for update;
  perform 1 from public.wallet_payments p where p.id=p_payment and p.status='pending'
    and p.metadata->>'stripe_checkout_session_id' = p_session for update;
  if not found then return false; end if;
  update private.money_request_quotes set state='card_closed' where card_payment_id=p_payment and state='card_pending';
  if not found then return false; end if;
  update public.wallet_payments set status='cancelled',updated_at=now() where id=p_payment;
  return true;
end;
$$;

create function public.record_money_request_capture(
  p_payment uuid,p_intent text,p_session text,p_amount_minor bigint,p_currency text,p_refunded_minor bigint
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  payment public.wallet_payments;
  request public.money_requests;
  quote private.money_request_quotes;
  capture private.money_request_card_captures;
  recipient_wallet uuid;
  already_credited boolean;
  may_credit boolean;
begin
  if p_intent is null or p_intent !~ '^pi_[a-zA-Z0-9_]+$' or length(p_intent)>255 or
      (p_session is not null and (p_session !~ '^cs_[a-zA-Z0-9_]+$' or length(p_session)>255)) or
      p_amount_minor is null or p_amount_minor<=0 or p_refunded_minor is null or
      p_refunded_minor<0 or p_refunded_minor>p_amount_minor or
      p_currency is null or upper(p_currency) not in ('USD','HTG','DOP','CAD','PHP') then
    raise exception 'Invalid provider capture' using errcode='22023';
  end if;
  -- All money request settlement paths lock the request before the payment.
  select * into request from public.money_requests m where m.id=(
    select p.money_request_id from public.wallet_payments p where p.id=p_payment) for update;
  if not found then raise exception 'Money request unavailable' using errcode='P0002'; end if;
  select * into strict payment from public.wallet_payments where id=p_payment for update;
  if payment.money_request_id is distinct from request.id or payment.payment_method<>'card' or payment.user_id<>request.payer_id or
      payment.metadata->>'stripe_checkout_session_id' is distinct from p_session or
      (p_session is null and payment.stripe_payment_intent_id is distinct from p_intent) or
      (payment.stripe_payment_intent_id is not null and payment.stripe_payment_intent_id<>p_intent) or
      p_amount_minor is distinct from payment.amount*100 or upper(p_currency) is distinct from upper(payment.currency) then
    raise exception 'Provider capture does not match the Wallet payment' using errcode='22023';
  end if;
  select * into capture from private.money_request_card_captures c where c.payment_id=p_payment;
  if found then
    if capture.intent<>p_intent then raise exception 'Provider intent changed' using errcode='22023'; end if;
    if capture.disposition='credited' then
      if p_refunded_minor>capture.credited_refund_review_minor then
        update private.money_request_card_captures set credited_refund_review_minor=p_refunded_minor
          where payment_id=p_payment returning * into capture;
      end if;
      return jsonb_build_object('status',case when capture.credited_refund_review_minor>0
        then 'credited_refund_review' else 'credited' end);
    end if;
    if p_refunded_minor>capture.refunded_minor then
      update private.money_request_card_captures set refunded_minor=p_refunded_minor,
        disposition=case when p_refunded_minor=p_amount_minor then 'refunded' else 'refund_required' end
      where payment_id=p_payment returning * into capture;
    end if;
  else
    -- Historical succeeded attempts may include uncredited duplicates. The exact
    -- recipient ledger metadata distinguishes prior card credits before rollout.
    already_credited := exists(select from public.wallet_transactions t where t.id=request.wallet_transaction_id
      and t.user_id=request.requester_id and t.metadata->>'wallet_payment_id'=p_payment::text);
    select * into quote from private.money_request_quotes q where q.card_payment_id=p_payment for update;
    may_credit := request.status='pending' and request.payer_id<>request.requester_id
      and payment.status in ('pending','processing') and payment.amount=request.amount
      and upper(payment.currency)=upper(request.currency) and p_refunded_minor=0
      and (coalesce(quote.state='card_pending' and quote.request_id=request.id and quote.payer_id=request.payer_id
        and quote.recipient_id=request.requester_id and quote.local_amount=payment.amount
        and quote.currency=upper(payment.currency),false)
        or (quote.id is null and upper(payment.currency)='USD'));
    if may_credit then
      select w.id into recipient_wallet from public.wallets w where w.user_id=request.requester_id for update;
      if recipient_wallet is null then raise exception 'Recipient Wallet unavailable' using errcode='55000'; end if;
    end if;
    insert into private.money_request_card_captures
      (payment_id,intent,amount_minor,currency,disposition,refunded_minor,credited_refund_review_minor)
    values(p_payment,p_intent,p_amount_minor,upper(p_currency),
      case when may_credit or already_credited then 'credited'
        when p_refunded_minor=p_amount_minor then 'refunded' else 'refund_required' end,
      case when already_credited then 0 else p_refunded_minor end,
      case when already_credited then p_refunded_minor else 0 end)
    returning * into capture;
    if may_credit then
      perform private.post_money_request_credit(request,recipient_wallet,payment.amount,upper(payment.currency),
        coalesce(quote.usd_amount,payment.amount),coalesce(quote.wantiss_rate,1),quote.id,payment.id);
    end if;
    update private.money_request_quotes q set state=case when may_credit then 'settled' else 'card_closed' end
      where q.card_payment_id=p_payment and q.state='card_pending';
    update public.wallet_payments set stripe_payment_intent_id=p_intent,updated_at=now(),
      status=case when capture.disposition='credited' then 'succeeded' else 'processing' end where id=p_payment;
    if already_credited and p_refunded_minor>0 then return jsonb_build_object('status','credited_refund_review'); end if;
  end if;

  if capture.disposition='refunded' then
    update public.wallet_payments set status='cancelled',updated_at=now() where id=p_payment and status<>'cancelled';
  end if;
  return jsonb_build_object('status',capture.disposition,'remaining_minor',capture.amount_minor-capture.refunded_minor);
end;
$$;

-- Bring the tracked webhook and both old initiation routes into the same
-- rollout before enabling non-USD. Old settlement lacks verified capture terms.
revoke execute on function public.settle_card_money_request(uuid,text) from public, anon, authenticated, service_role;

revoke all on function private.money_request_payer(),private.money_request_rate(text),
  private.check_money_request_quote(public.money_requests,private.money_request_quotes),
  private.post_money_request_credit(public.money_requests,uuid,numeric,text,numeric,numeric,uuid,uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.preview_money_request_quote(uuid),public.accept_money_request(uuid),
  public.pay_money_request_with_quote(uuid,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.preview_money_request_quote(uuid),public.accept_money_request(uuid),
  public.pay_money_request_with_quote(uuid,uuid) to authenticated;
revoke all on function public.reserve_money_request_checkout(uuid,uuid,uuid),
  public.attach_money_request_checkout(uuid,text),public.expire_money_request_checkout(uuid,text),
  public.record_money_request_capture(uuid,text,text,bigint,text,bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_money_request_checkout(uuid,uuid,uuid),
  public.attach_money_request_checkout(uuid,text),public.expire_money_request_checkout(uuid,text),
  public.record_money_request_capture(uuid,text,text,bigint,text,bigint) to service_role;

commit;
