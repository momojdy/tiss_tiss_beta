-- Apply after Wallet identity is approved for rollout on main. Provider settlement remains separate.
begin;

create table private.wallet_withdrawal_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewer_id uuid,
  reviewer_reference text
);
create unique index wallet_one_open_withdrawal_review on private.wallet_withdrawal_reviews(user_id)
where status in ('draft','submitted');
create index wallet_withdrawal_reviews_member on private.wallet_withdrawal_reviews(user_id,created_at desc,id desc);

alter table private.wallet_withdrawal_reviews enable row level security;
revoke all on private.wallet_withdrawal_reviews from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wallet-source-of-funds','wallet-source-of-funds',false,8388608,array['application/pdf','image/jpeg','image/png']);

create function private.wallet_source_of_funds_allowed(p_path text,p_write boolean)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from private.wallet_withdrawal_reviews r
    where p_path=r.user_id::text||'/'||r.id::text||'/source-of-funds'
      and (
        (r.status='draft' and r.user_id=auth.uid() and private.wallet_identity_is_approved(r.user_id))
        or (not p_write and r.status='submitted' and r.user_id<>auth.uid()
          and auth.jwt()->>'aal'='aal2' and public.wantiss_has_permission('wallet.kyc.review','manage'))
      )
  );
$$;
revoke all on function private.wallet_source_of_funds_allowed(text,boolean) from public,anon,authenticated;
grant execute on function private.wallet_source_of_funds_allowed(text,boolean) to anon,authenticated;

create policy wallet_source_of_funds_boundary on storage.objects as restrictive for all to anon,authenticated
using(bucket_id<>'wallet-source-of-funds' or private.wallet_source_of_funds_allowed(name,false))
with check(bucket_id<>'wallet-source-of-funds' or private.wallet_source_of_funds_allowed(name,true));
create policy wallet_source_of_funds_upload on storage.objects for insert to authenticated
with check(bucket_id='wallet-source-of-funds' and private.wallet_source_of_funds_allowed(name,true));
create policy wallet_source_of_funds_read on storage.objects for select to authenticated
using(bucket_id='wallet-source-of-funds' and private.wallet_source_of_funds_allowed(name,false));
create policy wallet_source_of_funds_immutable_update on storage.objects as restrictive for update to anon,authenticated
using(bucket_id<>'wallet-source-of-funds') with check(bucket_id<>'wallet-source-of-funds');
create policy wallet_source_of_funds_immutable_delete on storage.objects as restrictive for delete to anon,authenticated
using(bucket_id<>'wallet-source-of-funds');

create function private.wallet_has_enhanced_withdrawal(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.wallet_identity_is_approved(p_user) and exists (
    select 1 from private.wallet_withdrawal_reviews where user_id=p_user and status='approved'
  );
$$;

create function private.wallet_withdrawal_limit_htg(p_user uuid)
returns integer language sql stable security definer set search_path='' as $$
  select case when private.wallet_has_enhanced_withdrawal(p_user)
    then p.enhanced_withdrawal_htg else p.standard_withdrawal_htg end
  from private.wallet_pricing_policy p where p.singleton;
$$;

create function public.get_my_wallet_withdrawal_review()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'status',coalesce(r.status,'none'),
    'limit_htg',private.wallet_withdrawal_limit_htg(auth.uid()),
    'enhanced_approved',private.wallet_has_enhanced_withdrawal(auth.uid()),
    'identity_approved',private.wallet_identity_is_approved(auth.uid()),
    'has_document',exists(select 1 from storage.objects o where o.bucket_id='wallet-source-of-funds'
      and o.name=r.user_id::text||'/'||r.id::text||'/source-of-funds'))
  from (select auth.uid() as uid) member
  left join lateral (
    select v.* from private.wallet_withdrawal_reviews v
    where v.user_id=member.uid order by v.created_at desc,v.id desc limit 1
  ) r on true where member.uid is not null;
$$;

create function public.start_wallet_withdrawal_review()
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if uid is null or not private.wallet_identity_is_approved(uid) then
    raise exception 'wallet_identity_verification_required' using errcode='42501';
  end if;
  perform 1 from public.profiles where id=uid for update;
  if not private.wallet_has_enhanced_withdrawal(uid) then
    insert into private.wallet_withdrawal_reviews(user_id) values(uid)
    on conflict(user_id) where status in ('draft','submitted') do nothing;
  end if;
  return public.get_my_wallet_withdrawal_review();
end;
$$;

create function public.submit_wallet_withdrawal_review(p_review uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if uid is null or not private.wallet_identity_is_approved(uid) then
    raise exception 'wallet_identity_verification_required' using errcode='42501';
  end if;
  update private.wallet_withdrawal_reviews r set status='submitted',submitted_at=now()
  where r.id=p_review and r.user_id=uid and r.status='draft'
    and exists(select 1 from storage.objects o where o.bucket_id='wallet-source-of-funds'
      and o.name=uid::text||'/'||r.id::text||'/source-of-funds');
  if not found and not exists(select 1 from private.wallet_withdrawal_reviews
    where id=p_review and user_id=uid and status='submitted') then
    raise exception 'Proof of source of funds is required' using errcode='22023';
  end if;
  return public.get_my_wallet_withdrawal_review();
end;
$$;

create function public.list_wallet_withdrawal_reviews()
returns table(review_id uuid,member_id uuid,submitted_at timestamptz,document_path text)
language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet reviewer permission required' using errcode='42501';
  end if;
  return query select r.id,r.user_id,r.submitted_at,r.user_id::text||'/'||r.id::text||'/source-of-funds'
  from private.wallet_withdrawal_reviews r where r.status='submitted' and r.user_id<>auth.uid()
  order by r.submitted_at,r.id limit 100;
end;
$$;

create function public.decide_wallet_withdrawal_review(p_review uuid,p_decision text,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet reviewer permission required' using errcode='42501';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected')
    or nullif(btrim(p_reference),'') is null or length(p_reference)>200 then
    raise exception 'A documented review reference is required' using errcode='22023';
  end if;
  update private.wallet_withdrawal_reviews r
  set status=p_decision,reviewed_at=now(),reviewer_id=auth.uid(),reviewer_reference=btrim(p_reference)
  where r.id=p_review and r.status='submitted' and r.user_id<>auth.uid()
    and (p_decision='rejected' or private.wallet_identity_is_approved(r.user_id));
  if not found then raise exception 'Withdrawal review unavailable' using errcode='55000'; end if;
end;
$$;

-- A future payout service must reserve against this single register before
-- dispatch, regardless of which rail it uses. Only provider-confirmed failure
-- or reversal frees a reservation within the rolling window.
create table private.wallet_withdrawal_reservations (
  id uuid primary key,
  member_id uuid not null references public.profiles(id),
  wallet_id uuid not null,
  rail text not null check (rail in ('moncash','natcash','bank')),
  principal_htg numeric(12,2) not null check (principal_htg > 0),
  fee_bps integer not null check (fee_bps between 0 and 10000),
  policy_version integer not null,
  fee_htg numeric(12,2) generated always as (round(principal_htg*fee_bps/10000,2)) stored,
  status text not null default 'reserved' check (status in ('reserved','dispatched','paid','failed','reversed')),
  reserved_at timestamptz not null default clock_timestamp()
);
create index wallet_withdrawal_rolling on private.wallet_withdrawal_reservations(member_id,reserved_at);
alter table private.wallet_withdrawal_reservations enable row level security;
revoke all on private.wallet_withdrawal_reservations from public,anon,authenticated;

create function private.wallet_available_withdrawal_htg(p_user uuid)
returns numeric language sql stable security definer set search_path='' as $$
  select greatest(0,private.wallet_withdrawal_limit_htg(p_user)-coalesce(sum(r.principal_htg),0))
  from private.wallet_withdrawal_reservations r
  where r.member_id=p_user and (
    r.status in ('reserved','dispatched')
    or (r.status='paid' and r.reserved_at>now()-interval '24 hours')
  );
$$;

-- Reserves limit capacity only. Provider settlement must separately reserve
-- available Wallet funds and securely verify the destination before dispatch.
create function public.reserve_wallet_withdrawal_limit(p_member uuid,p_id uuid,p_rail text,p_amount numeric,p_policy_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  wallet_id uuid;
  item private.wallet_withdrawal_reservations%rowtype;
  pricing private.wallet_pricing_policy%rowtype;
begin
  if p_id is null or p_rail is null or p_rail not in ('moncash','natcash','bank') or p_amount is null
    or p_amount<=0 or p_amount>'2147483647'::numeric or p_amount<>round(p_amount,2) then
    raise exception 'Invalid withdrawal' using errcode='22023';
  end if;
  select w.id into wallet_id from public.wallets w where w.user_id=p_member and w.closed_at is null for update;
  if not found or private.wallet_account_access(p_member)<>'active' then
    raise exception 'Wallet unavailable' using errcode='55000';
  end if;
  select * into item from private.wallet_withdrawal_reservations where id=p_id;
  if found then
    if item.member_id<>p_member or item.wallet_id<>wallet_id or item.rail<>p_rail or item.principal_htg<>p_amount then
      raise exception 'Withdrawal request has changed' using errcode='22023';
    end if;
  else
    select * into strict pricing from private.wallet_pricing_policy where singleton for share;
    if pricing.version is distinct from p_policy_version then
      raise exception 'wallet_policy_changed' using errcode='40001';
    end if;
    if p_amount>private.wallet_available_withdrawal_htg(p_member) then
      raise exception 'Withdrawal exceeds the remaining 24-hour limit' using errcode='22023';
    end if;
    insert into private.wallet_withdrawal_reservations(id,member_id,wallet_id,rail,principal_htg,fee_bps,policy_version)
    values(p_id,p_member,wallet_id,p_rail,p_amount,pricing.withdrawal_fee_bps,pricing.version) returning * into item;
  end if;
  return jsonb_build_object('reservation_id',item.id,'status',item.status,'payout_htg',item.principal_htg,
    'policy_version',item.policy_version,'fee_htg',item.fee_htg,'total_debit_htg',item.principal_htg+item.fee_htg);
end;
$$;

revoke all on function private.wallet_available_withdrawal_htg(uuid),
  public.reserve_wallet_withdrawal_limit(uuid,uuid,text,numeric,integer) from public,anon,authenticated;
grant execute on function public.reserve_wallet_withdrawal_limit(uuid,uuid,text,numeric,integer) to service_role;

-- This quote does not promise a payout. The provider reservation has to recheck
-- the current limit, FX, rolling reservations and balance under a Wallet lock.
create function public.quote_wallet_withdrawal_htg(p_amount numeric)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  fee numeric;
  cap integer;
  pricing private.wallet_pricing_policy%rowtype;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  cap:=private.wallet_withdrawal_limit_htg(uid);
  if p_amount is null or p_amount<=0 or p_amount>private.wallet_available_withdrawal_htg(uid) or p_amount<>round(p_amount,2) then
    raise exception 'Amount exceeds the withdrawal limit or is invalid' using errcode='22023';
  end if;
  select * into strict pricing from private.wallet_pricing_policy where singleton;
  fee:=round(p_amount*pricing.withdrawal_fee_bps/10000,2);
  return jsonb_build_object('payout_htg',p_amount,'fee_htg',fee,'total_debit_htg',p_amount+fee,'limit_htg',cap,'policy_version',pricing.version,'remaining_htg',private.wallet_available_withdrawal_htg(uid));
end;
$$;

revoke all on function private.wallet_has_enhanced_withdrawal(uuid),private.wallet_withdrawal_limit_htg(uuid) from public,anon,authenticated;
revoke all on function public.get_my_wallet_withdrawal_review(),public.start_wallet_withdrawal_review(),
  public.submit_wallet_withdrawal_review(uuid),public.list_wallet_withdrawal_reviews(),
  public.decide_wallet_withdrawal_review(uuid,text,text),public.quote_wallet_withdrawal_htg(numeric) from public,anon,authenticated;
grant execute on function public.get_my_wallet_withdrawal_review(),public.start_wallet_withdrawal_review(),
  public.submit_wallet_withdrawal_review(uuid),public.list_wallet_withdrawal_reviews(),
  public.decide_wallet_withdrawal_review(uuid,text,text),public.quote_wallet_withdrawal_htg(numeric) to authenticated;

commit;
