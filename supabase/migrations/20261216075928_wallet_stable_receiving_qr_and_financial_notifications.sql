-- Stable receiving credentials are readable only through the owner-checked RPC.
create table private.wallet_receiving_qr_tokens (
  wallet_id uuid primary key references public.wallets(id) on delete cascade,
  token text not null check (token ~ '^[a-f0-9]{64}$')
);

alter table private.wallet_receiving_qr_tokens enable row level security;
revoke all on table private.wallet_receiving_qr_tokens from public, anon, authenticated;

create function public.get_my_wallet_receive_qr(p_wallet_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_q public.qr_identity_records%rowtype;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Serialize first use for this wallet, including requests from older clients.
  perform 1 from public.wallets where id = p_wallet_id and user_id = v_user for update;
  if not found then
    raise exception 'Wallet access denied' using errcode = '42501';
  end if;

  select token into v_token from private.wallet_receiving_qr_tokens where wallet_id = p_wallet_id;
  if v_token is null then
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    insert into private.wallet_receiving_qr_tokens(wallet_id, token) values (p_wallet_id, v_token);

    -- Legacy rotating tokens were stored only as hashes. Replace the hash once
    -- on first access so every later visit displays the same receiving code.
    update public.qr_identity_records
    set token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex'), updated_at = now()
    where wallet_id = p_wallet_id and owner_user_id = v_user
      and qr_type = 'wallet_receive' and status = 'active'
    returning * into v_q;
    if not found then
      insert into public.qr_identity_records(qr_type, owner_user_id, wallet_id, token_hash)
      values ('wallet_receive', v_user, p_wallet_id, encode(extensions.digest(v_token, 'sha256'), 'hex'))
      returning * into v_q;
    end if;
  else
    select * into v_q from public.qr_identity_records
    where wallet_id = p_wallet_id and owner_user_id = v_user and qr_type = 'wallet_receive'
      and status = 'active' and token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex');
    if not found then
      raise exception 'Wallet QR is unavailable' using errcode = '55000';
    end if;
  end if;

  return jsonb_build_object('id', v_q.id, 'qr_type', v_q.qr_type, 'wallet_id', p_wallet_id,
    'token', v_token, 'status', v_q.status, 'created_at', v_q.created_at);
end;
$function$;

revoke all on function public.get_my_wallet_receive_qr(uuid) from public, anon, authenticated;
grant execute on function public.get_my_wallet_receive_qr(uuid) to authenticated;

create or replace function public.issue_wallet_receive_qr(p_wallet_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $function$
  select public.get_my_wallet_receive_qr(p_wallet_id);
$function$;

revoke all on function public.issue_wallet_receive_qr(uuid) from public, anon, authenticated;
grant execute on function public.issue_wallet_receive_qr(uuid) to authenticated;

-- Money movement and money request events are the Wallet inbox contract.
create function private.is_wallet_financial_notification(p_type text, p_metadata jsonb)
returns boolean language sql immutable set search_path = ''
as $function$
  select p_type in (
    'money_request', 'money_request_accepted', 'money_request_accepted_by_you',
    'money_request_declined', 'money_request_declined_by_you',
    'payment_success', 'payment_failed', 'money_received', 'money_sent',
    'refund', 'deposit', 'withdrawal'
  ) and coalesce(p_metadata->>'activity_type', '') not in ('points', 'points_earned', 'milestone_reached', 'referral_reward');
$function$;
revoke all on function private.is_wallet_financial_notification(text, jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_wallet_notifications()
 RETURNS TABLE(id uuid, notification_type text, title text, body text, read boolean, reference_id text, metadata jsonb, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY
  SELECT
    wn.id,
    CASE
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'accepted'
        THEN 'money_request_accepted'
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'declined'
        THEN 'money_request_declined'
      ELSE wn.notification_type
    END AS notification_type,
    CASE
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'accepted'
        THEN 'Money request paid'
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'declined'
        THEN 'Money request declined'
      ELSE wn.title
    END AS title,
    CASE
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'accepted'
        THEN 'You paid '
             || mr.currency
             || ' '
             || TO_CHAR(mr.amount, 'FM9999999990.00')
             || '.'
      WHEN wn.notification_type = 'money_request'
           AND mr.status = 'declined'
        THEN 'You declined the request for '
             || mr.currency
             || ' '
             || TO_CHAR(mr.amount, 'FM9999999990.00')
             || '.'
      ELSE wn.body
    END AS body,
    wn.read,
    wn.reference_id,
    COALESCE(wn.metadata, '{}'::jsonb)
      || CASE
           WHEN wn.notification_type = 'money_request'
             THEN jsonb_build_object(
               'money_request_status', mr.status
             )
           ELSE '{}'::jsonb
         END AS metadata,
    wn.created_at
  FROM public.wallet_notifications wn
  LEFT JOIN public.money_requests mr
    ON wn.notification_type = 'money_request'
   AND mr.id::text = wn.reference_id
  WHERE wn.user_id = auth.uid()
    AND private.is_wallet_financial_notification(wn.notification_type, wn.metadata)
    AND wn.created_at >= now() - interval '30 days'
  ORDER BY wn.created_at DESC
  LIMIT 30;
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_qr_identity(p_record_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid := auth.uid(); v_count integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  update public.qr_identity_records q set status = 'revoked', revoked_at = now(), updated_at = now()
  where q.id = p_record_id and q.status = 'active' and q.qr_type <> 'wallet_receive' and (q.owner_user_id = v_user or exists (select 1 from public.business_members bm where bm.business_id = q.business_id and bm.user_id = v_user));
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'Active QR not found or access denied'; end if;
  return jsonb_build_object('id', p_record_id, 'status', 'revoked');
end; $function$;

CREATE OR REPLACE FUNCTION private.notify_wallet_transaction()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_type text;
  v_title text;
  v_currency text;
  v_amount numeric;
  v_description text;
  v_body text;
BEGIN
  IF NEW.status IS DISTINCT FROM 'completed'
    OR coalesce(NEW.wallet_amount, NEW.amount, 0) = 0
    OR lower(coalesce(NEW.direction, '')) NOT IN ('credit', 'debit')
    OR lower(coalesce(NEW.activity_type, '')) IN ('points', 'points_earned', 'milestone_reached', 'referral_reward')
  THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
      RETURN NEW;
    END IF;
  END IF;

  CASE lower(coalesce(NEW.activity_type, ''))
    WHEN 'send' THEN
      v_type := 'money_sent'; v_title := 'Money sent';
    WHEN 'receive' THEN
      v_type := 'money_received'; v_title := 'Money received';
    WHEN 'wallet_transfer' THEN
      IF lower(NEW.direction) = 'credit' THEN
        v_type := 'money_received'; v_title := 'Money received';
      ELSE
        v_type := 'money_sent'; v_title := 'Money sent';
      END IF;
    WHEN 'topup' THEN
      v_type := 'deposit'; v_title := 'Wallet topped up';
    WHEN 'withdrawal' THEN
      v_type := 'withdrawal'; v_title := 'Withdrawal completed';
    WHEN 'refund' THEN
      v_type := 'refund'; v_title := 'Refund received';
    WHEN 'purchase' THEN
      v_type := 'payment_success'; v_title := 'Payment successful';
    WHEN 'goodies_order_payment' THEN
      v_type := 'payment_success'; v_title := 'Goodies order paid';
    ELSE
      IF lower(coalesce(NEW.direction, '')) = 'credit' THEN
        v_type := 'money_received'; v_title := 'Money received';
      ELSE
        v_type := 'payment_success'; v_title := 'Payment successful';
      END IF;
  END CASE;

  v_currency := coalesce(nullif(btrim(NEW.wallet_currency), ''), nullif(btrim(NEW.original_currency), ''), 'USD');
  v_amount := abs(coalesce(NEW.wallet_amount, NEW.amount, 0));
  v_description := nullif(btrim(coalesce(NEW.description, '')), '');
  v_body := coalesce(v_description, v_title) || ' · ' || v_currency || ' ' || to_char(v_amount, 'FM9999999990.00');

  INSERT INTO public.wallet_notifications (
    user_id, title, body, notification_type, read, reference_id, metadata
  )
  VALUES (
    NEW.user_id, v_title, v_body, v_type, false,
    'wallet_transaction:' || NEW.id::text,
    jsonb_build_object(
      'transaction_id', NEW.id,
      'activity_type', NEW.activity_type,
      'direction', NEW.direction,
      'amount', v_amount,
      'currency', v_currency,
      'feature_name', NEW.feature_name
    )
  )
  ON CONFLICT (user_id, reference_id)
    WHERE reference_id LIKE 'wallet_transaction:%'
    DO NOTHING;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_all_wallet_notifications_read()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.wallet_notifications
  set read = true
  where user_id = v_user_id
    and read = false
    and created_at >= now() - interval '30 days'
    and private.is_wallet_financial_notification(notification_type, metadata)
    and (notification_type <> 'money_request' or exists (
      select 1 from public.money_requests mr
      where mr.id::text = wallet_notifications.reference_id and mr.status in ('accepted', 'declined')
    ));
end;
$function$;

-- Read the same eligible events for the bell as for the inbox, without exposing
-- rows from another account or depending on table grants.
create function public.get_my_wallet_notification_badge()
returns jsonb language sql stable security definer set search_path = ''
as $function$
  select jsonb_build_object(
    'count', count(*),
    'origin', case when count(distinct coalesce(nullif(wn.metadata->>'feature_name', ''), nullif(wn.metadata->>'source_feature', ''), 'wallet')) = 1
      then min(coalesce(nullif(wn.metadata->>'feature_name', ''), nullif(wn.metadata->>'source_feature', ''), 'wallet')) end
  )
  from public.wallet_notifications wn
  where wn.user_id = auth.uid() and not wn.read
    and wn.created_at >= now() - interval '30 days'
    and private.is_wallet_financial_notification(wn.notification_type, wn.metadata);
$function$;
revoke all on function public.get_my_wallet_notification_badge() from public, anon, authenticated;
grant execute on function public.get_my_wallet_notification_badge() to authenticated;
