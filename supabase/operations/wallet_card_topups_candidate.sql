-- Main-project rollout candidate. Checkout stays disabled until funding approval,
-- fee and hold decisions, identity enforcement and dispute/refund operations are ready.
begin;

create table private.wallet_card_funding_policy (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  max_htg integer not null check (max_htg between 50 and 10000),
  hold_seconds integer not null check (hold_seconds >= 0)
);
create table private.wallet_card_topups (
  id uuid primary key,
  user_id uuid not null references public.profiles(id),
  wallet_id uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  fee_cents integer not null check (fee_cents >= 0),
  policy_version integer not null,
  hold_seconds integer not null,
  provider_session text unique,
  provider_payment text unique,
  state text not null default 'awaiting_payment' check (state in ('awaiting_payment','held','expired','failed','credited','review')),
  release_at timestamptz,
  created_at timestamptz not null default now()
);
create index wallet_card_topups_member on private.wallet_card_topups(user_id,created_at desc);
alter table private.wallet_card_topups enable row level security;
alter table private.wallet_card_funding_policy enable row level security;
revoke all on private.wallet_card_topups, private.wallet_card_funding_policy from public, anon, authenticated;

-- The caller is the authenticated Edge Function. Stripe never receives an
-- amount until this reserve function confirms eligibility and records it.
create function public.wallet_card_topup_reserve(p_user uuid,p_id uuid,p_cents integer,p_policy_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  policy private.wallet_card_funding_policy%rowtype;
  wallet public.wallets%rowtype;
  topup private.wallet_card_topups%rowtype;
  value_htg numeric;
  exposure numeric;
  missing_value boolean;
  pricing private.wallet_pricing_policy%rowtype;
  fee numeric;
begin
  select * into policy from private.wallet_card_funding_policy where singleton and enabled;
  if not found then return jsonb_build_object('status','not_available'); end if;
  select * into wallet from public.wallets where user_id=p_user and closed_at is null for update;
  if not found or private.wallet_account_access(p_user) <> 'active' then
    return jsonb_build_object('status','wallet_unavailable');
  end if;
  select * into topup from private.wallet_card_topups where id=p_id;
  if found then
    if topup.user_id<>p_user or topup.wallet_id<>wallet.id or topup.amount_cents<>p_cents then
      return jsonb_build_object('status','request_changed');
    end if;
    return jsonb_build_object('status',topup.state,'session_id',topup.provider_session,'total_cents',topup.amount_cents+topup.fee_cents);
  end if;
  select * into strict pricing from private.wallet_pricing_policy where singleton for share;
  if pricing.version is distinct from p_policy_version then return jsonb_build_object('status','policy_changed'); end if;
  if p_cents is null or p_cents < pricing.card_min_cents then return jsonb_build_object('status','amount_out_of_range'); end if;
  fee := round(p_cents::numeric * pricing.card_fee_bps / 10000);
  if p_cents+fee>2147483647 then return jsonb_build_object('status','amount_out_of_range'); end if;
  value_htg := private.wallet_value_in_htg(p_cents::numeric/100,'USD',now(),true);
  if value_htg is null then return jsonb_build_object('status','rate_unavailable'); end if;
  if round(value_htg,2) > policy.max_htg then
    return jsonb_build_object('status','amount_out_of_range');
  end if;
  if exists (select 1 from private.wallet_card_topups where wallet_id=wallet.id and state='awaiting_payment') then
    return jsonb_build_object('status','pending_topup');
  end if;
  if not private.wallet_identity_is_approved(p_user) then
    select coalesce(sum(e.amount_htg),0),coalesce(bool_or(e.amount_htg is null),false)
      into exposure,missing_value from private.wallet_identity_exposure e where e.user_id=p_user;
    if missing_value or exposure+value_htg+coalesce((
      select sum(private.wallet_value_in_htg(t.amount_cents::numeric/100,'USD',now(),true))
      from private.wallet_card_topups t where t.user_id=p_user and t.state in ('held','review')
    ),0)>1000 then return jsonb_build_object('status','identity_required'); end if;
  end if;
  insert into private.wallet_card_topups(id,user_id,wallet_id,amount_cents,fee_cents,policy_version,hold_seconds)
  values(p_id,p_user,wallet.id,p_cents,fee::integer,pricing.version,policy.hold_seconds);
  return jsonb_build_object('status','awaiting_payment','total_cents',p_cents+fee);
end;
$$;

create function public.wallet_card_topup_attach(p_user uuid,p_id uuid,p_session text)
returns boolean language sql security definer set search_path = '' as $$
  with saved as (
    update private.wallet_card_topups set provider_session=p_session
    where id=p_id and user_id=p_user and (provider_session is null or provider_session=p_session)
    returning id
  ) select exists(select 1 from saved);
$$;

create function public.wallet_card_topup_status(p_user uuid,p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status',state,'amount_cents',amount_cents,'release_at',release_at)
  from private.wallet_card_topups where id=p_id and user_id=p_user;
$$;

-- Only a provider-authenticated event can advance payment state. All returns
-- from Checkout are read-only. A repeated event never creates another hold.
create function public.wallet_card_topup_record_provider_event(
  p_id uuid,p_session text,p_payment text,p_cents integer,p_currency text,p_status text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare topup private.wallet_card_topups%rowtype;
begin
  if p_currency is distinct from 'usd' or p_session is null or p_status is null or p_status not in ('paid','failed','expired') then return false; end if;
  select * into topup from private.wallet_card_topups where id=p_id for update;
  if not found or (topup.amount_cents+topup.fee_cents) is distinct from p_cents
    or (topup.provider_session is not null and topup.provider_session<>p_session)
    or (topup.provider_payment is not null and topup.provider_payment is distinct from p_payment) then
    return false;
  end if;
  if topup.state in ('held','credited','review') then return true; end if;
  if p_status='paid' then
    if p_payment is null then return false; end if;
    update private.wallet_card_topups set provider_session=p_session,provider_payment=p_payment,
      state='held',release_at=now()+make_interval(secs=>hold_seconds)
    where id=topup.id;
  elsif topup.state='awaiting_payment' then
    update private.wallet_card_topups set provider_session=p_session,state=p_status where id=topup.id;
  end if;
  return true;
end;
$$;

-- Refunds and disputes stop automatic handling. This never debits a wallet
-- or credits a replacement wallet on receipt of an external event.
create function public.wallet_card_topup_flag_review(p_payment text)
returns boolean language sql security definer set search_path='' as $$
  with flagged as (
    update private.wallet_card_topups set state='review'
    where provider_payment=p_payment and state in ('held','credited','review')
    returning id
  ) select exists(select 1 from flagged);
$$;

revoke all on function public.wallet_card_topup_reserve(uuid,uuid,integer,integer),public.wallet_card_topup_attach(uuid,uuid,text),
  public.wallet_card_topup_status(uuid,uuid),public.wallet_card_topup_record_provider_event(uuid,text,text,integer,text,text),
  public.wallet_card_topup_flag_review(text) from public,anon,authenticated;
grant execute on function public.wallet_card_topup_reserve(uuid,uuid,integer,integer),public.wallet_card_topup_attach(uuid,uuid,text),
  public.wallet_card_topup_status(uuid,uuid),public.wallet_card_topup_record_provider_event(uuid,text,text,integer,text,text),
  public.wallet_card_topup_flag_review(text) to service_role;

-- Trusted settlement job must recheck Stripe outside this transaction before
-- invoking release. The captured total remains unspendable until release.
create function public.wallet_card_topup_release(p_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  topup private.wallet_card_topups%rowtype;
  wallet public.wallets%rowtype;
begin
  select * into topup from private.wallet_card_topups where id=p_id;
  if not found then return 'unknown_request'; end if;
  select * into wallet from public.wallets where id=topup.wallet_id and user_id=topup.user_id for update;
  select * into topup from private.wallet_card_topups where id=p_id for update;
  if topup.state <> 'held' or topup.release_at>now() then return topup.state; end if;
  if wallet.id is null or wallet.closed_at is not null or private.wallet_account_access(topup.user_id) <> 'active' then
    update private.wallet_card_topups set state='review' where id=topup.id;
    return 'review';
  end if;
  begin
    update public.wallets set balance=balance+topup.amount_cents::numeric/100,updated_at=now() where id=wallet.id;
    insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
    values(topup.user_id,topup.amount_cents::numeric/100,topup.amount_cents::numeric/100,'USD','completed','Card top-up','wallet','topup','credit',topup.id::text,
      jsonb_build_object('fee_cents',topup.fee_cents,'charged_cents',topup.amount_cents+topup.fee_cents,'policy_version',topup.policy_version));
    update private.wallet_card_topups set state='credited' where id=topup.id;
    return 'credited';
  exception when sqlstate 'P0001' then
    if sqlerrm not in ('wallet_identity_verification_required','wallet_htg_rate_unavailable') then raise; end if;
    update private.wallet_card_topups set state='review' where id=topup.id;
    return 'review';
  end;
end;
$$;
revoke all on function public.wallet_card_topup_release(uuid) from public,anon,authenticated;
grant execute on function public.wallet_card_topup_release(uuid) to service_role;

commit;
