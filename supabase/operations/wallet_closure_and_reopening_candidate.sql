-- Wallet lifecycle and identity candidate for main. Review and approve before applying to the live database.
-- Kept outside migrations so routine schema deployment does not activate Wallet closure.
create sequence private.wallet_account_number_seq start 1000000000000000;
grant usage on sequence private.wallet_account_number_seq to service_role;

alter table public.wallets add column closed_at timestamptz;
alter table public.wallets add column replacement_of uuid;
alter table public.wallets add column account_number text;
alter table public.wallets alter column account_number
  set default nextval('private.wallet_account_number_seq'::regclass)::text;
create unique index wallets_account_number_key on public.wallets(account_number) where account_number is not null;

-- Keep bookkeeping records and bind customer activity to the Wallet that posted them.
alter table public.wallet_transactions add column wallet_id uuid;
update public.wallet_transactions t set wallet_id=w.id from public.wallets w where w.user_id=t.user_id;
create index wallet_transactions_wallet_activity_idx on public.wallet_transactions(wallet_id,created_at desc);
create policy active_wallet_customer_activity on public.wallet_transactions as restrictive for select to authenticated
using (exists (select 1 from public.wallets w where w.id=wallet_id and w.user_id=auth.uid() and w.closed_at is null));

create table private.wallet_closures (
  wallet_id uuid primary key,
  user_id uuid not null references public.profiles(id),
  account_number text,
  opened_at timestamptz not null,
  closed_at timestamptz not null,
  reason text not null,
  details text
);
create unique index wallet_closures_once_per_member on private.wallet_closures(user_id);
revoke all on private.wallet_closures from public,anon,authenticated;
alter table private.wallet_closures enable row level security;

-- Auth owns the normalized phone and proves control through SMS. Profile fields are display data.
create function private.wallet_verified_phone(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from auth.users u where u.id=p_user
    and u.phone_confirmed_at is not null and u.phone ~ '^\+?[1-9][0-9]{7,14}$');
$$;

create function private.wallet_recent_phone_mfa(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.wallet_verified_phone(p_user)
    and auth.uid()=p_user and auth.jwt()->>'aal'='aal2'
    and exists (
      select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) claim
      where claim->>'method'='mfa/phone'
        and (claim->>'timestamp')::numeric >= extract(epoch from now()-interval '5 minutes')
    )
    -- The token records the method, rather than the factor ID. Accept only a
    -- single verified SMS factor, tied to the current confirmed account phone.
    and (select count(*)=1 and bool_and(ltrim(f.phone,'+')=ltrim(u.phone,'+'))
      from auth.mfa_factors f join auth.users u on u.id=f.user_id
      where f.user_id=p_user and f.factor_type='phone' and f.status='verified');
$$;

revoke all on function private.wallet_verified_phone(uuid),private.wallet_recent_phone_mfa(uuid)
  from public,anon,authenticated;

create function private.guard_closed_wallet()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.closed_at is not null and (new.balance is distinct from old.balance or new.closed_at is distinct from old.closed_at) then
    raise exception 'Wallet is closed' using errcode = '55000';
  end if;
  return new;
end;
$$;
create trigger guard_closed_wallet before update on public.wallets
for each row execute function private.guard_closed_wallet();

-- Serialize new pending obligations with closure. A closed Wallet cannot become a payer or recipient.
create function private.guard_wallet_obligation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  users uuid[];
  wallet record;
begin
  case tg_table_name
    when 'money_requests' then users := array[new.requester_id,new.payer_id];
    when 'wallet_payments' then users := array[new.user_id];
    when 'help_pay_requests' then users := array[new.creator_id];
    when 'help_pay_contributions' then users := array[new.contributor_id];
    when 'wantiss_admin_financial_actions' then
      if new.action_type <> 'wallet_adjustment' then return new; end if;
      users := array[new.target_user_id];
    else users := array[new.user_id];
  end case;
  for wallet in select id, closed_at from public.wallets where user_id = any(users) order by id for update
  loop
    if wallet.closed_at is not null then raise exception 'Wallet is closed' using errcode = '55000'; end if;
    if tg_table_name = 'wallet_transactions' then new.wallet_id := wallet.id; end if;
  end loop;
  return new;
end;
$$;

create trigger guard_money_request_wallet before insert or update of status, requester_id, payer_id on public.money_requests
for each row when (new.status = 'pending') execute function private.guard_wallet_obligation();
create trigger guard_wallet_payment before insert or update of status, user_id on public.wallet_payments
for each row when (new.status in ('pending','processing')) execute function private.guard_wallet_obligation();
create trigger guard_help_pay_wallet before insert on public.help_pay_requests
for each row when (new.initial_cents > 0) execute function private.guard_wallet_obligation();
create trigger guard_help_pay_contribution_wallet before insert on public.help_pay_contributions
for each row when (new.payment_method = 'wallet') execute function private.guard_wallet_obligation();
create trigger guard_pending_wallet_financial_action before insert on public.wantiss_admin_financial_actions
for each row when (new.status = 'pending') execute function private.guard_wallet_obligation();
create trigger tag_wallet_transaction before insert on public.wallet_transactions
for each row execute function private.guard_wallet_obligation();

create function private.wallet_has_pending_activity(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select
    exists (select 1 from public.money_requests
      where status = 'pending' and (requester_id = p_user or payer_id = p_user))
    or exists (select 1 from public.wallet_payments
      where status in ('pending','processing') and
        (user_id = p_user or exists (select 1 from public.money_requests r where r.id = wallet_payments.money_request_id and r.requester_id=p_user)))
    or exists (select 1 from public.wallet_transactions where user_id = p_user
      and status in ('pending','processing','authorized','refund_pending','pending_provider','requires_action','submitted'))
    or exists (select 1 from public.help_pay_contributions c
      join public.help_pay_requests r on r.id = c.request_id
      where c.contributor_id = p_user and c.payment_method = 'wallet' and c.status in ('paid','refund_pending')
        and r.status in ('pending','active','funded','refund_pending'))
    or exists (select 1 from public.help_pay_requests
      where creator_id = p_user and initial_cents > 0 and status in ('pending','active','funded','refund_pending'))
    or exists (select 1 from public.goodies_orders
      where customer_id = p_user and payment_method = 'wallet'
        and (payment_status = 'refund_pending' or delivery_dispute_status = 'open'
          or (payment_status = 'paid' and status not in ('completed','cancelled','declined','expired'))))
    or exists (select 1 from public.help_pay_contributions c
      join public.help_pay_requests r on r.id = c.request_id
      join public.goodies_orders o on o.id = r.order_id
      where c.contributor_id = p_user and c.payment_method = 'wallet' and c.status = 'paid'
        and (o.payment_status = 'refund_pending' or o.delivery_dispute_status = 'open'
          or (o.payment_status = 'paid' and o.status not in ('completed','cancelled','declined','expired'))))
    or exists (select 1 from public.stayz_reservations s
      where s.user_id = p_user and (s.status = 'pending'
        or (s.end_at > now() and s.status in ('confirmed','change_requested','extension_requested')))
        and exists (select 1 from public.wallet_transactions tx
          where tx.user_id = p_user and tx.reference_id = s.id::text and tx.activity_type = 'stayz_booking'
            and tx.direction = 'debit' and tx.status = 'completed'))
    or exists (select 1 from public.wantiss_admin_financial_actions
      where target_user_id = p_user and status in ('pending','pending_provider'))
    or exists (select 1 from public.wantiss_admin_refund_requests
      where target_user_id = p_user and status = 'pending');
$$;

create function public.close_my_wallet(p_wallet_id uuid, p_reason text, p_details text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  wallet public.wallets%rowtype;
  closed timestamptz;
  details text := nullif(btrim(p_details), '');
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_reason is null or p_reason not in ('no_longer_needed','prefer_other_payment','hard_to_use','privacy_or_security','other')
    or (p_reason = 'other' and (details is null or length(details) > 300)) then
    return jsonb_build_object('status','invalid_reason');
  end if;
  select * into wallet from public.wallets where id = p_wallet_id and user_id = uid for update;
  if not found then return jsonb_build_object('status','wallet_changed'); end if;
  if wallet.closed_at is not null then return jsonb_build_object('status','closed'); end if;
  if wallet.replacement_of is not null then return jsonb_build_object('status','closure_limit'); end if;
  if not private.wallet_recent_phone_mfa(uid) then return jsonb_build_object('status','phone_verification_required'); end if;
  if wallet.balance is distinct from 0 then return jsonb_build_object('status','balance_remaining'); end if;
  if private.wallet_has_pending_activity(uid) then return jsonb_build_object('status','pending_activity'); end if;

  closed := clock_timestamp();
  insert into private.wallet_closures(wallet_id,user_id,account_number,opened_at,closed_at,reason,details)
  select wallet.id,uid,coalesce(wallet.account_number,p.wantiss_number::text),wallet.created_at,closed,p_reason,
    case when p_reason = 'other' then details end
  from public.profiles p where p.id = uid;
  if not found then raise exception 'Wantiss profile unavailable' using errcode='55000'; end if;
  update public.wallets set closed_at = closed where id = wallet.id;
  return jsonb_build_object('status','closed');
end;
$$;

create function public.open_new_wallet(p_closed_wallet_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  wallet public.wallets%rowtype;
  previous_number text;
  new_number text;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not private.wallet_recent_phone_mfa(uid) then return jsonb_build_object('status','phone_verification_required'); end if;
  -- Lock receiving QR rows first, in the same order as a transfer. The old token is removed with the closed wallet.
  perform 1 from public.qr_identity_records
    where wallet_id = p_closed_wallet_id and owner_user_id = uid for update;
  select * into wallet from public.wallets where user_id = uid for update;
  if not found then return jsonb_build_object('status','wallet_changed'); end if;
  if wallet.closed_at is null then
    return jsonb_build_object('status',case when wallet.replacement_of=p_closed_wallet_id then 'active' else 'wallet_changed' end);
  end if;
  if wallet.id <> p_closed_wallet_id then return jsonb_build_object('status','wallet_changed'); end if;

  select account_number into previous_number from private.wallet_closures where wallet_id = wallet.id and user_id = uid;
  if not found then raise exception 'Closed Wallet record unavailable' using errcode = '55000'; end if;
  new_number := nextval('private.wallet_account_number_seq'::regclass)::text;
  if right(new_number,4) = right(previous_number,4) then
    new_number := nextval('private.wallet_account_number_seq'::regclass)::text;
  end if;
  delete from public.wallets where id = wallet.id;
  insert into public.wallets(user_id,balance,account_number,replacement_of) values(uid,0,new_number,p_closed_wallet_id);
  return jsonb_build_object('status','active');
end;
$$;

revoke all on function public.close_my_wallet(uuid,text,text), public.open_new_wallet(uuid) from public, anon, authenticated;
grant execute on function public.close_my_wallet(uuid,text,text), public.open_new_wallet(uuid) to authenticated;
revoke all on function private.guard_closed_wallet(), private.guard_wallet_obligation(), private.wallet_has_pending_activity(uuid)
  from public, anon, authenticated;
create table private.closed_wallet_refund_cases (
  source text not null,
  reference_id uuid not null,
  user_id uuid not null references public.profiles(id),
  amount numeric not null check (amount > 0),
  support_request_id uuid not null references public.settings_support_requests(id),
  created_at timestamptz not null default now(),
  primary key (source,reference_id)
);

create function private.route_closed_wallet_refund(
  p_user uuid, p_amount numeric, p_feature text, p_source text, p_reference uuid, p_payment uuid, p_paid_at timestamptz
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  wallet public.wallets%rowtype;
  paid_wallet uuid;
  paid_at timestamptz;
  ticket uuid;
begin
  select * into wallet from public.wallets where user_id=p_user for update;
  select tx.wallet_id,tx.created_at into paid_wallet,paid_at from public.wallet_transactions tx
    where tx.id=p_payment and tx.user_id=p_user;
  if wallet.closed_at is null and not exists (
    select 1 from private.wallet_closures c where c.user_id=p_user and
      (c.wallet_id=paid_wallet or (paid_wallet is null and coalesce(paid_at,p_paid_at)<=c.closed_at))
  ) then return false; end if;

  if exists (select 1 from private.closed_wallet_refund_cases where source=p_source and reference_id=p_reference) then
    return true;
  end if;

  insert into public.settings_support_requests(user_id,email,subject,message)
  values(p_user,coalesce((select u.email from auth.users u where u.id=p_user),''),
    p_feature||' · Closed Wallet refund',
    format('A refund of USD %s requires manual handling. Source: %s. Reference: %s. Keep the Wallet closed and verify the external refund before resolving this ticket.',
      p_amount,p_source,p_reference))
  returning id into ticket;
  insert into private.closed_wallet_refund_cases(source,reference_id,user_id,amount,support_request_id)
  values(p_source,p_reference,p_user,p_amount,ticket);

  insert into public.notifications(user_id,title,body,notification_type,feature_name,destination,metadata)
  select s.user_id,'Closed Wallet refund needs review','A refund needs manual handling. Review the support ticket.',
    'closed_wallet_refund',p_feature,'notifications',jsonb_build_object('support_request_id',ticket)
  from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id
  where s.status='active' and s.role='super_admin' and u.email_confirmed_at is not null
    and (s.invitation_expires_at is null or s.invitation_expires_at>now());
  return true;
end;
$$;
revoke all on function private.route_closed_wallet_refund(uuid,numeric,text,text,uuid,uuid,timestamptz)
  from public, anon, authenticated;
alter table public.help_pay_contributions drop constraint help_pay_contributions_status_check,
  add constraint help_pay_contributions_status_check check (status in ('paid','refunded','refund_pending','manual_refund'));
CREATE OR REPLACE FUNCTION public.resolve_qr_identity(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_q public.qr_identity_records%rowtype;
 v_result jsonb;
 v_visibility text := 'private';
 v_confirmed boolean := false;
 v_profile record;
 v_frenzies jsonb;
 v_rank bigint;
begin
 if p_token is null or length(p_token)<32 or length(p_token)>256 then return jsonb_build_object('valid',false); end if;
 select * into v_q from public.qr_identity_records
 where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and status='active' limit 1;
 if not found then return jsonb_build_object('valid',false); end if;
 if v_q.qr_type='vendor_shop' then
  select jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','vendor-shop','vendor_id',b.vendor_id,'shop_name',b.name)
  into v_result from public.businesses b where b.id=v_q.business_id and b.is_live=true and b.verification<>'restricted';
  if v_result is null then return jsonb_build_object('valid',false); end if;
 elsif v_q.qr_type='wallet_receive' then
  select jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','wallet-receive','wantiss_number',p.wantiss_number,'wallet_number_last4',right(coalesce(w.account_number,p.wantiss_number::text),4),
   'display_name',coalesce(nullif(btrim(p.full_name),''),'Wantiss buyer'),'avatar_url',nullif(btrim(p.avatar_url), btrim(u.raw_user_meta_data->>'wallet_hidden_avatar_url')),
   'is_self',(auth.uid() = v_q.owner_user_id))
  into v_result from public.wallets w join public.profiles p on p.id=w.user_id
  left join auth.users u on u.id=w.user_id
  where w.id=v_q.wallet_id and w.user_id=v_q.owner_user_id and w.closed_at is null;
  if v_result is null then return jsonb_build_object('valid',false); end if;
 else
  select p.id,p.wantiss_number,coalesce(
   case when auth.uid() is distinct from p.id then nullif(btrim(p.profile_nickname),'') end,
   nullif(btrim(p.full_name),''),'Wantiss buyer') display_name,p.avatar_url,p.profile_bio,p.membership_tier,
   case when p.profile_gender = p.profile_gender_shared_label then p.profile_gender end as profile_gender,
   case when p.profile_gender = p.profile_gender_shared_label then p.profile_gender_choice end as profile_gender_choice,
   case when p.profile_birth_date = p.profile_birthday_shared_date then pg_catalog.to_char(p.profile_birth_date, 'MM-DD') end as birthday_month_day
  into v_profile from public.profiles p where p.id=v_q.owner_user_id;
  if v_profile.id is null then return jsonb_build_object('valid',false); end if; if auth.uid() is distinct from v_q.owner_user_id and exists(select 1 from public.user_profile_visibility priv where priv.user_id=v_q.owner_user_id and priv.discover_qr=false) then return jsonb_build_object('valid',false); end if;
  select v.membership_visibility,v.membership_visibility_confirmed into v_visibility,v_confirmed
  from public.user_profile_visibility v where v.user_id=v_q.owner_user_id;
  v_visibility:=case when coalesce(v_confirmed,false) then coalesce(v_visibility,'private') else 'private' end;
  select jsonb_build_object('lifetime_points',s.lifetime_points,'total_games_played',s.total_games_played,
   'total_games_won',s.total_games_won,'current_win_streak',s.current_win_streak,'best_win_streak',s.best_win_streak)
  into v_frenzies from public.frenzies_player_stats s
  where s.user_id=v_q.owner_user_id and coalesce(s.total_games_played,0)>0;
  select ranked.player_rank into v_rank from (
   select s.user_id,row_number() over(order by s.lifetime_points desc,s.total_games_won desc,s.updated_at asc,s.user_id) player_rank
   from public.frenzies_player_stats s where coalesce(s.total_games_played,0)>0
  ) ranked where ranked.user_id=v_q.owner_user_id;
  v_result:=jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','buyer-profile','owner_user_id',v_profile.id,
   'is_self',(auth.uid() = v_q.owner_user_id),
   'wantiss_number',v_profile.wantiss_number,'display_name',v_profile.display_name,'avatar_url',v_profile.avatar_url,'bio',v_profile.profile_bio,
   'gender',v_profile.profile_gender,'gender_choice',v_profile.profile_gender_choice,'birthday_month_day',v_profile.birthday_month_day,
   'membership_visibility',v_visibility,'membership_tier',case when v_visibility='public' then v_profile.membership_tier else null end,
   'frenzies',coalesce(v_frenzies,'{}'::jsonb),'frenzies_rank',v_rank);
 end if;
 update public.qr_identity_records set last_used_at=now() where id=v_q.id;
 return coalesce(v_result,jsonb_build_object('valid',false));
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_wallet_receive_qr(p_wallet_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_q public.qr_identity_records%rowtype;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Serialize first use for this wallet, including requests from older clients.
  perform 1 from public.wallets where id = p_wallet_id and user_id = v_user and closed_at is null for update;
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

CREATE OR REPLACE FUNCTION public.transfer_wallet_by_qr(p_recipient_token text, p_amount numeric, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_sender uuid:=auth.uid();
 v_q public.qr_identity_records%rowtype;
 v_sender_wallet public.wallets%rowtype;
 v_recipient_wallet public.wallets%rowtype;
 v_sender_tx uuid;
 v_recipient_tx uuid;
begin
 if v_sender is null then raise exception 'Authentication required'; end if;
 if p_request_id is null then raise exception 'Request ID is required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 if exists(select 1 from public.wallet_transactions where reference_id=p_request_id::text and activity_type='wallet_transfer' and direction='debit') then
   if exists(select 1 from public.wallet_transactions where reference_id=p_request_id::text and activity_type='wallet_transfer' and direction='debit' and user_id=v_sender) then
     return jsonb_build_object('ok',true,'duplicate',true,'request_id',p_request_id);
   end if;
   raise exception 'This request ID has already been used';
 end if;
 if p_amount is null or p_amount<=0 or p_amount>100000000 or round(p_amount,2)<>p_amount then raise exception 'Invalid transfer amount'; end if;
 if p_recipient_token is null or length(p_recipient_token)<32 or length(p_recipient_token)>256 then raise exception 'Invalid recipient QR'; end if;
 select * into v_q from public.qr_identity_records where token_hash=encode(extensions.digest(p_recipient_token,'sha256'),'hex') and status='active' and qr_type='wallet_receive' for share;
 if not found then raise exception 'Recipient wallet QR is invalid or revoked'; end if;
 select * into v_sender_wallet from public.wallets where user_id=v_sender;
 if not found then raise exception 'Sender wallet not found'; end if;
 select * into v_recipient_wallet from public.wallets where id=v_q.wallet_id and closed_at is null;
 if not found or v_recipient_wallet.user_id<>v_q.owner_user_id then raise exception 'Recipient wallet no longer exists'; end if;
 if v_sender_wallet.id=v_recipient_wallet.id then raise exception 'You cannot transfer to your own wallet'; end if;
 perform 1 from public.wallets where id in (v_sender_wallet.id,v_recipient_wallet.id) order by id for update;
 select * into v_sender_wallet from public.wallets where id=v_sender_wallet.id;
 select * into v_recipient_wallet from public.wallets where id=v_recipient_wallet.id;
 if v_sender_wallet.balance<p_amount then raise exception 'Insufficient wallet balance'; end if;
 update public.wallets set balance=balance-p_amount,updated_at=now() where id=v_sender_wallet.id and balance>=p_amount;
 if not found then raise exception 'Insufficient wallet balance'; end if;
 update public.wallets set balance=balance+p_amount,updated_at=now() where id=v_recipient_wallet.id;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,counterparty_user_id,activity_type,direction,reference_id,metadata)
 values(v_sender,p_amount,p_amount,'USD','completed','Wallet transfer sent','wallet',v_recipient_wallet.user_id,'wallet_transfer','debit',p_request_id::text,jsonb_build_object('recipient_wallet_id',v_recipient_wallet.id)) returning id into v_sender_tx;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,counterparty_user_id,activity_type,direction,reference_id,metadata)
 values(v_recipient_wallet.user_id,p_amount,p_amount,'USD','completed','Wallet transfer received','wallet',v_sender,'wallet_transfer','credit',p_request_id::text,jsonb_build_object('sender_wallet_id',v_sender_wallet.id)) returning id into v_recipient_tx;
 return jsonb_build_object('ok',true,'duplicate',false,'request_id',p_request_id,'sender_transaction_id',v_sender_tx,'recipient_transaction_id',v_recipient_tx);
end; $function$;

CREATE OR REPLACE FUNCTION public.ensure_my_wallet()
 RETURNS wallets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result_wallet public.wallets;
BEGIN

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.wallets WHERE user_id=auth.uid())
    AND NOT private.wallet_recent_phone_mfa(auth.uid()) THEN
    RAISE EXCEPTION 'wallet_phone_verification_required' USING ERRCODE='42501';
  END IF;

  INSERT INTO public.wallets (
    user_id,
    balance
  )
  VALUES (
    auth.uid(),
    0
  )
  ON CONFLICT (user_id)
  DO NOTHING;

  SELECT *
  INTO result_wallet
  FROM public.wallets
  WHERE user_id = auth.uid();

  IF result_wallet.closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Wallet is closed' USING ERRCODE = '55000';
  END IF;
  RETURN result_wallet;

END;
$function$;

CREATE OR REPLACE FUNCTION public.refund_goodies_wallet_order(p_order_id uuid, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_o public.goodies_orders%rowtype;
  v_wallet_id uuid;
  v_help_id uuid;
begin
  select * into v_o from public.goodies_orders where id = p_order_id for update;
  if not found or v_o.payment_method <> 'wallet' or v_o.payment_status <> 'paid' then
    return false;
  end if;
  -- Shared Help Pay orders have multiple payers: refund EACH payer, not only the order owner.
  select id into v_help_id from public.help_pay_requests where order_id=p_order_id for update;
  if v_help_id is not null then
    if private.help_pay_refund_or_queue(v_help_id,'cancelled') then
 update public.goodies_orders set payment_status='refunded',payment_refunded_amount=total,payment_refunded_at=now(),updated_at=now() where id=p_order_id;
 else update public.goodies_orders set payment_status='refund_pending',updated_at=now() where id=p_order_id;end if;
 return true;
  end if;
  if exists (
    select 1 from public.wallet_transactions
    where reference_id = v_o.id::text
      and activity_type = 'goodies_order_refund'
      and direction = 'credit'
  ) then
    return false;
  end if;

  insert into public.wallets (user_id, balance)
  values (v_o.customer_id, 0)
  on conflict (user_id) do nothing;

  select id into v_wallet_id
  from public.wallets
  where user_id = v_o.customer_id
  for update;
  if not found then raise exception 'Could not restore customer wallet for refund' using errcode = 'P0001'; end if;

  if private.route_closed_wallet_refund(v_o.customer_id, v_o.total, 'Goodies', 'goodies_order', v_o.id,
    (select t.id from public.wallet_transactions t where t.user_id=v_o.customer_id
      and t.reference_id=v_o.id::text and t.activity_type='goodies_order_payment'
      and t.direction='debit' order by t.created_at limit 1), v_o.created_at) then
    update public.goodies_orders set payment_status='refund_pending', updated_at=now() where id=v_o.id;
    return true;
  end if;

  update public.wallets
  set balance = balance + v_o.total, updated_at = now()
  where id = v_wallet_id;

  insert into public.wallet_transactions (
    user_id, amount, description, status, wallet_amount, wallet_currency,
    feature_name, activity_type, direction, reference_id, metadata
  ) values (
    v_o.customer_id, v_o.total, 'Refund for Goodies order ' || v_o.order_code,
    'completed', v_o.total, 'USD', 'Goodies', 'goodies_order_refund', 'credit',
    v_o.id::text,
    jsonb_build_object('order_id', v_o.id, 'order_code', v_o.order_code, 'reason', left(coalesce(p_reason, ''), 120))
  );

  update public.goodies_orders
  set payment_status = 'refunded', updated_at = now()
  where id = v_o.id;
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION private.help_pay_reverse_locked(p_request_id uuid, p_result text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare request public.help_pay_requests%rowtype;contribution public.help_pay_contributions%rowtype;refunded integer:=0;
begin
 if p_result is null or p_result not in ('expired','cancelled') then raise exception 'Invalid refund result' using errcode='22023';end if;
 select * into request from public.help_pay_requests where id=p_request_id for update;
 if not found then raise exception 'Payment request unavailable' using errcode='P0002';end if;
 perform private.help_pay_lock_wallets(p_request_id);
 for contribution in select * from public.help_pay_contributions where request_id=p_request_id and status in ('paid','refund_pending') order by contributor_id,id for update loop
  if contribution.payment_method<>'wallet' then raise exception 'Provider refund review required' using errcode='55000';end if;
  if private.route_closed_wallet_refund(contribution.contributor_id, contribution.amount_cents::numeric/100,
    'Goodies', 'help_pay_contribution', contribution.id, contribution.wallet_transaction_id, contribution.created_at) then
    update public.help_pay_contributions set status='manual_refund' where id=contribution.id;
    continue;
  end if;
  update public.wallets set balance=balance+contribution.amount_cents::numeric/100,updated_at=now() where user_id=contribution.contributor_id;
  if not found then raise exception 'Refund unavailable' using errcode='55000';end if;
  insert into public.wallet_transactions(user_id,amount,status,description,wallet_amount,wallet_currency,feature_name,activity_type,direction,reference_id,metadata)
  values(contribution.contributor_id,contribution.amount_cents::numeric/100,'completed','Help Pay refund',contribution.amount_cents::numeric/100,'USD','Goodies','help_pay_refund','credit',contribution.id::text,jsonb_build_object('request_id',p_request_id,'contribution_id',contribution.id,'order_id',request.order_id));
  update public.help_pay_contributions set status='refunded' where id=contribution.id;
  refunded:=refunded+1;
 end loop;
 update public.help_pay_requests set status=p_result,contributed_cents=0 where id=p_request_id;
 return refunded;
end $function$;

CREATE OR REPLACE FUNCTION private.help_pay_refund_or_queue(p_request_id uuid, p_result text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare request public.help_pay_requests%rowtype; manual_refund boolean;
begin
 begin
  perform private.help_pay_reverse_locked(p_request_id,p_result);
  select * into request from public.help_pay_requests where id=p_request_id;
  select exists(select 1 from public.help_pay_contributions where request_id=p_request_id and status='manual_refund')
    into manual_refund;
  if manual_refund then
    update public.help_pay_requests set refund_retry_at=null,refund_failure_code='manual_support',refund_attention_required=true,refund_result=null where id=p_request_id;
    return false;
  end if;
  update public.help_pay_requests set refund_retry_at=null,refund_failure_code=null,refund_attention_required=false,refund_result=null where id=p_request_id;
  if request.order_id is not null then update public.goodies_orders set payment_status='refunded',payment_refunded_amount=total,payment_refunded_at=now(),updated_at=now() where id=request.order_id and payment_status in ('paid','refund_pending');end if;
  return true;
 exception when others then
  update public.help_pay_contributions set status='refund_pending' where request_id=p_request_id and status in ('paid','refund_pending');
  update public.help_pay_requests set status='refund_pending',refund_result=p_result,refund_attempts=refund_attempts+1,refund_retry_at=now()+least(interval '1 hour',interval '1 minute'*power(2,least(refund_attempts,6))),refund_failure_code=SQLSTATE,refund_attention_required=(refund_attempts+1>=8) where id=p_request_id returning * into request;
  if request.refund_attempts in (1,8) then
   insert into public.notifications(user_id,title,body,notification_type,feature_name,destination,metadata)
   select s.user_id,'Shared Bill refund needs attention','A Shared Bill refund is waiting for recovery. Review the Goodies refund queue.','goodies_admin_shared_refund','Goodies','goodiesOrders',jsonb_build_object('request_id',p_request_id,'page','goodiesOrders') from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id where s.status='active' and s.role='super_admin' and u.email_confirmed_at is not null and (s.invitation_expires_at is null or s.invitation_expires_at>now());
  end if;
  return false;
 end;
end $function$;

CREATE OR REPLACE FUNCTION stayz_private.refund(p_id uuid, p_full boolean, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.stayz_reservations%rowtype; amount numeric; pct numeric; manual_refund boolean:=false;
begin
 select * into strict r from public.stayz_reservations where id=p_id for update;
 if r.status='cancelled' then return; end if;
 if r.status not in ('pending','confirmed','change_requested','extension_requested') or (r.start_at<=now() and r.status<>'pending') then raise exception 'Booking cannot be cancelled'; end if;
 -- Never refund a fabricated/legacy unpaid reservation.
 if not exists(select 1 from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text
   and t.feature_name='stayz' and t.activity_type='stayz_booking' and t.direction='debit' and t.status='completed')
 or (select coalesce(sum(case payment.direction when 'debit' then payment.amount else -payment.amount end),0) from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.status='completed')<>r.total
 then raise exception 'Verified payment required'; end if;
 pct:=case when p_full or r.status='pending' then 100
   when coalesce((r.metadata->>'cxAllowed')::boolean,true)=false then 0
   when r.start_at>=now()+make_interval(hours=>coalesce((r.metadata->>'cxFree')::integer,48)) then 100
   else least(100,greatest(0,coalesce((r.metadata->>'cxLate')::numeric,0))) end;
 amount:=round(r.total*pct/100,2);
 if amount>0 then
   perform 1 from public.wallets where user_id=r.user_id for update;
   if not found then raise exception 'Wallet unavailable'; end if;
   manual_refund := private.route_closed_wallet_refund(r.user_id, amount, 'Stayz', 'stayz_reservation', r.id,
     (select t.id from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text
       and t.activity_type='stayz_booking' and t.direction='debit' order by t.created_at limit 1), r.created_at);
   if not manual_refund then
   update public.wallets set balance=balance+amount,updated_at=now() where user_id=r.user_id;
   insert into public.wallet_transactions(user_id,amount,direction,status,description,feature_name,activity_type,reference_id,metadata)
   values(r.user_id,amount,'credit','completed','Stayz refund','stayz','stayz_refund',r.id::text,jsonb_build_object('reason',p_reason));
   end if;
 end if;
 update public.stayz_reservations set status='cancelled',updated_at=now(),metadata=coalesce(metadata,'{}')||
 jsonb_build_object('refund',jsonb_build_object('amount',amount,'status',case when manual_refund then 'pending_support' else 'paid' end,'at',now()),'cancellationReason',p_reason)
 ||case when r.metadata#>>'{change,status}'='pending' then jsonb_build_object('change',(r.metadata->'change')||'{"status":"cancelled"}'::jsonb)else '{}'::jsonb end
 ||case when r.metadata#>>'{extension,status}'='pending' then jsonb_build_object('extension',(r.metadata->'extension')||'{"status":"cancelled"}'::jsonb)else '{}'::jsonb end where id=r.id;
 perform stayz_private.notify_booking(r.id,'Booking cancelled',case when manual_refund then 'Wantiss Support will handle your refund.' else 'Wallet refund: USD '||amount::text end,false);
 perform stayz_private.notify_booking(r.id,'Booking cancelled',p_reason,true);
end $function$;

CREATE OR REPLACE FUNCTION public.stayz_decide_adjustment(p_id uuid, p_kind text, p_approve boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.stayz_reservations%rowtype; q public.stayz_checkout_quotes%rowtype; l public.stayz_listings%rowtype; qid uuid; delta numeric; balance numeric; v_new_start timestamptz; v_new_end timestamptz; status text; manual_refund boolean:=false;
begin
 if auth.uid() is null or p_kind is null or p_kind not in ('change','extension') or p_approve is null then raise exception 'Not authorized'; end if;
 select * into r from public.stayz_reservations where id=p_id;
 select * into l from public.stayz_listings where id=r.listing_id;
 if r.id is null or not coalesce(public.is_business_member(l.business_id),false) then raise exception 'Not authorized'; end if;
 qid:=nullif(r.metadata#>>array[p_kind,'quoteId'],'')::uuid;
 select * into q from public.stayz_checkout_quotes where id=qid for update;
 if not found or q.reservation_id is distinct from r.id or q.input->>'kind' is distinct from p_kind then raise exception 'Request unavailable'; end if;
 select * into l from public.stayz_listings where id=r.listing_id for update;
 select * into r from public.stayz_reservations where id=p_id for update;
 if r.metadata#>>array[p_kind,'quoteId'] is distinct from q.id::text then raise exception 'Request replaced'; end if;
 status:=r.metadata#>>array[p_kind,'status'];
 if status=(case when p_approve then 'approved' else 'declined' end) then return jsonb_build_object('ok',true); end if;
 if status is distinct from 'pending' or r.status<>'confirmed' then raise exception 'Request unavailable'; end if;
 if not p_approve then
   update public.stayz_reservations set metadata=jsonb_set(metadata,array[p_kind,'status'],'"declined"'),updated_at=now() where id=r.id;
   perform stayz_private.notify_booking(r.id,'Request declined','Your original booking is unchanged.',false);return jsonb_build_object('ok',true);
 end if;
 if r.start_at is distinct from(q.input->>'originalStart')::timestamptz or r.end_at is distinct from(q.input->>'originalEnd')::timestamptz or r.total is distinct from(q.input->>'originalTotal')::numeric or l.updated_at is distinct from q.listing_version
 then raise exception 'A new quote is required'; end if;
 perform 1 from public.businesses where id=l.business_id and verification='verified' for share;
 if not found then raise exception 'Business unavailable';end if;
 v_new_start:=(q.input->>'start')::timestamptz;v_new_end:=(q.input->>'end')::timestamptz;
 if (p_kind='change' and (r.start_at<=now() or v_new_start<=now())) or(p_kind='extension' and r.end_at<=now()) then raise exception 'Request expired'; end if;
 if not stayz_private.stock_available(l.id,r.metadata->>'roomId',coalesce((r.metadata->>'roomCount')::integer,1),v_new_start,v_new_end,r.id)then raise exception 'Dates unavailable';end if;
 if not exists(select 1 from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.activity_type='stayz_booking' and payment.direction='debit' and payment.status='completed')
 or (select coalesce(sum(case payment.direction when 'debit' then payment.amount else -payment.amount end),0) from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.status='completed')<>r.total then raise exception 'Verified payment required'; end if;
 delta:=case p_kind when 'change' then (q.quote->>'total')::numeric-r.total else(q.quote->>'total')::numeric end;
 select w.balance into balance from public.wallets w where user_id=r.user_id for update;
 if balance is null then raise exception 'Wallet unavailable'; end if;
 if delta>balance then
   if not coalesce((q.quote->>'fundsNoticeSent')::boolean,false) then
     perform stayz_private.notify_booking(r.id,'Wallet top-up needed','Add USD '||(delta-balance)::text||' for the property to approve your request.',false);
     update public.stayz_checkout_quotes set quote=quote||'{"fundsNoticeSent":true}'::jsonb where id=q.id;
   end if;
   return jsonb_build_object('ok',false,'reason','insufficient_balance');
 end if;
 if delta<0 then
   manual_refund := private.route_closed_wallet_refund(r.user_id, abs(delta), 'Stayz', 'stayz_adjustment', q.id,
     (select t.id from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text
       and t.activity_type='stayz_booking' and t.direction='debit' order by t.created_at limit 1), r.created_at);
 end if;
 if delta<>0 and not manual_refund then
   update public.wallets set balance=wallets.balance-delta,updated_at=now() where user_id=r.user_id;
   insert into public.wallet_transactions(user_id,amount,direction,status,description,feature_name,activity_type,reference_id,metadata)
   values(r.user_id,abs(delta),case when delta>0 then 'debit' else 'credit' end,'completed','Stayz '||p_kind,'stayz','stayz_'||p_kind,r.id::text,jsonb_build_object('quote_id',q.id));
 end if;
 update public.stayz_reservations set start_at=v_new_start,end_at=v_new_end,
 subtotal=case p_kind when 'change' then(q.quote->>'base')::numeric else subtotal+(q.quote->>'base')::numeric end,
 tax=case p_kind when 'change' then(q.quote->>'tax')::numeric else tax+(q.quote->>'tax')::numeric end,
 cleaning_fee=case p_kind when 'change' then(q.quote->>'cleaning')::numeric else cleaning_fee end,
 discount=case p_kind when 'change' then 0 else discount end,
 total=total+delta,metadata=jsonb_set(metadata,array[p_kind,'status'],'"approved"'),updated_at=now() where id=r.id;
 perform stayz_private.notify_booking(r.id,'Request approved',case when manual_refund then 'Wantiss Support will handle your refund.' when delta>0 then 'Charged USD '||delta::text when delta<0 then 'Returned USD '||abs(delta)::text else 'No wallet charge.' end,false);
 return jsonb_build_object('ok',true);
end $function$;

-- Identity records are account-scoped. Closing a Wallet does not erase compliance history.
create table private.wallet_identity_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  verified_phone text not null,
  legal_name text,
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewer_id uuid,
  reviewed_at timestamptz,
  verification_reference text
);
create unique index wallet_identity_one_open_case
  on private.wallet_identity_cases(user_id) where status in ('draft','submitted');
create index wallet_identity_cases_member on private.wallet_identity_cases(user_id,created_at desc);
alter table private.wallet_identity_cases enable row level security;
revoke all on private.wallet_identity_cases from public,anon,authenticated;

create table private.wallet_identity_exposure (
  transaction_id uuid primary key references public.wallet_transactions(id),
  user_id uuid not null references public.profiles(id),
  amount_htg numeric check (amount_htg >= 0)
);
create index wallet_identity_exposure_member on private.wallet_identity_exposure(user_id);
alter table private.wallet_identity_exposure enable row level security;
revoke all on private.wallet_identity_exposure from public,anon,authenticated;

create function private.wallet_value_in_htg(p_amount numeric,p_currency text,p_at timestamptz,p_new boolean)
returns numeric language sql stable set search_path='' as $$
  select case upper(coalesce(p_currency,'USD'))
    when 'HTG' then abs(p_amount)
    when 'USD' then abs(p_amount) * (
      select r.market_rate from public.exchange_rates r
      where r.from_currency='USD' and r.to_currency='HTG' and r.market_rate > 0
        and r.created_at <= p_at
        and (not p_new or (r.is_active and (r.expires_at is null or r.expires_at>p_at)))
      order by r.created_at desc,r.id desc limit 1
    )
  end;
$$;

-- Record legacy activity at its historical market rate. Missing valuation
-- requires review instead of silently resetting the customer's exposure.
insert into private.wallet_identity_exposure(transaction_id,user_id,amount_htg)
select t.id,t.user_id,private.wallet_value_in_htg(coalesce(t.wallet_amount,t.amount),t.wallet_currency,t.created_at,false)
from public.wallet_transactions t join public.profiles p on p.id=t.user_id
where t.status='completed' and coalesce(t.activity_type,'') !~* '(refund|reversal)';

create function private.wallet_identity_is_approved(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.wallet_verified_phone(p_user) and exists (
    select 1 from private.wallet_identity_cases c join auth.users u on c.user_id=u.id join public.profiles p on p.id=u.id
    where c.user_id=p_user and c.verified_phone=ltrim(u.phone,'+') and c.legal_name=btrim(p.full_name) and c.status='approved'
  );
$$;

create function private.enforce_wallet_identity_budget()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  amount_htg numeric;
  lifetime_htg numeric;
  valuation_missing boolean;
begin
  if new.status is distinct from 'completed' then return new; end if;
  -- Refunds and reversals return previously moved money. Never gate those
  -- credits or count them twice. Ledger writes are privileged server actions.
  if coalesce(new.activity_type,'') ~* '(refund|reversal)' then return new; end if;
  perform 1 from public.wallets where user_id=new.user_id for update;
  if not found then raise exception 'Wallet unavailable' using errcode='55000'; end if;
  if exists(select 1 from private.wallet_identity_exposure where transaction_id=new.id) then return new; end if;
  if not private.wallet_verified_phone(new.user_id) then
    raise exception 'wallet_phone_verification_required' using errcode='P0001';
  end if;
  amount_htg:=private.wallet_value_in_htg(coalesce(new.wallet_amount,new.amount),new.wallet_currency,now(),true);
  if not private.wallet_identity_is_approved(new.user_id) then
    if amount_htg is null then raise exception 'wallet_htg_rate_unavailable' using errcode='P0001'; end if;
    select coalesce(sum(e.amount_htg),0),coalesce(bool_or(e.amount_htg is null),false)
      into lifetime_htg,valuation_missing from private.wallet_identity_exposure e where e.user_id=new.user_id;
    if valuation_missing or lifetime_htg+amount_htg>1000 then
      raise exception 'wallet_identity_verification_required' using errcode='P0001';
    end if;
  end if;
  insert into private.wallet_identity_exposure(transaction_id,user_id,amount_htg)
    values(new.id,new.user_id,amount_htg);
  return new;
end;
$$;
create trigger enforce_wallet_identity_budget after insert or update of status on public.wallet_transactions
for each row execute function private.enforce_wallet_identity_budget();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wallet-identity-documents','wallet-identity-documents',false,8388608,array['image/jpeg']);

create function private.wallet_identity_upload_allowed(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from private.wallet_identity_cases c join auth.users u on c.user_id=u.id
    where c.user_id=(select auth.uid()) and c.status='draft' and c.verified_phone=ltrim(u.phone,'+')
      and p_path in (c.user_id::text||'/'||c.id::text||'/id-front.jpg',c.user_id::text||'/'||c.id::text||'/id-back.jpg',c.user_id::text||'/'||c.id::text||'/selfie.jpg')
  );
$$;

create function private.wallet_identity_reviewer_allowed(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select (auth.jwt()->>'aal')='aal2' and public.wantiss_has_permission('wallet.kyc.review','manage') and exists (
    select 1 from private.wallet_identity_cases c
    where c.status='submitted' and c.user_id<>(select auth.uid())
      and p_path in (c.user_id::text||'/'||c.id::text||'/id-front.jpg',c.user_id::text||'/'||c.id::text||'/id-back.jpg',c.user_id::text||'/'||c.id::text||'/selfie.jpg')
  );
$$;
-- A restrictive policy also covers existing Storage policies with broad paths.
create policy wallet_identity_storage_boundary on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'wallet-identity-documents' or private.wallet_identity_upload_allowed(name) or private.wallet_identity_reviewer_allowed(name))
with check (bucket_id <> 'wallet-identity-documents' or private.wallet_identity_upload_allowed(name));
create policy wallet_identity_upload_insert on storage.objects for insert to authenticated
with check (bucket_id='wallet-identity-documents' and private.wallet_identity_upload_allowed(name));
-- Uploaded evidence is immutable. A new draft gets a new object namespace.
create policy wallet_identity_no_object_update on storage.objects as restrictive for update to anon,authenticated
using (bucket_id<>'wallet-identity-documents') with check (bucket_id<>'wallet-identity-documents');
create policy wallet_identity_no_object_delete on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id<>'wallet-identity-documents');
create policy wallet_identity_upload_select on storage.objects for select to authenticated
using (bucket_id='wallet-identity-documents' and (private.wallet_identity_upload_allowed(name) or private.wallet_identity_reviewer_allowed(name)));

create function public.get_my_wallet_identity()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  c private.wallet_identity_cases%rowtype;
  uid uuid:=auth.uid();
  path text;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if private.wallet_identity_is_approved(uid) then return jsonb_build_object('status','approved'); end if;
  select cases.* into c from private.wallet_identity_cases cases join auth.users u on cases.user_id=u.id
    where cases.user_id=uid and cases.verified_phone=ltrim(u.phone,'+') and cases.status<>'approved' order by cases.created_at desc limit 1;
  if not found then return jsonb_build_object('status','unverified'); end if;
  path:=uid::text||'/'||c.id::text||'/';
  return jsonb_build_object('status',c.status,'id',c.id,'uploads',
    (select coalesce(jsonb_agg(replace(o.name,path,'')),'[]'::jsonb) from storage.objects o
      where o.bucket_id='wallet-identity-documents' and o.name in (path||'id-front.jpg',path||'id-back.jpg',path||'selfie.jpg')));
end;
$$;

create function public.start_wallet_identity()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  phone text;
begin
  if not private.wallet_verified_phone(uid) then raise exception 'wallet_phone_verification_required' using errcode='42501'; end if;
  select ltrim(u.phone,'+') into phone from auth.users u where u.id=uid for update;
  if private.wallet_identity_is_approved(uid) then return public.get_my_wallet_identity(); end if;
  update private.wallet_identity_cases c set status='rejected'
    where c.user_id=uid and c.verified_phone<>phone and c.status in ('draft','submitted');
  insert into private.wallet_identity_cases(user_id,verified_phone) values(uid,phone)
  on conflict (user_id) where status in ('draft','submitted') do nothing;
  return public.get_my_wallet_identity();
end;
$$;

create function public.restart_wallet_identity(p_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not private.wallet_verified_phone(auth.uid()) then raise exception 'wallet_phone_verification_required' using errcode='42501'; end if;
  update private.wallet_identity_cases set status='rejected'
    where id=p_case_id and user_id=auth.uid() and status='draft';
  if not found then raise exception 'Identity request unavailable' using errcode='55000'; end if;
  return public.start_wallet_identity();
end;
$$;

create function public.submit_wallet_identity(p_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  prefix text:=uid::text||'/'||p_case_id::text||'/';
  c private.wallet_identity_cases%rowtype;
  submitted_name text;
begin
  select cases.* into c from private.wallet_identity_cases cases join auth.users u on cases.user_id=u.id
    where cases.id=p_case_id and cases.user_id=uid and cases.verified_phone=ltrim(u.phone,'+') for update of cases;
  if not found or not private.wallet_verified_phone(uid) then raise exception 'Identity request unavailable' using errcode='42501'; end if;
  if c.status='submitted' then return public.get_my_wallet_identity(); end if;
  if c.status<>'draft' then raise exception 'Identity request unavailable' using errcode='55000'; end if;
  if (select count(*) from storage.objects o where o.bucket_id='wallet-identity-documents'
        and o.name in (prefix||'id-front.jpg',prefix||'selfie.jpg'))<>2 then
    raise exception 'A government ID and a selfie are required' using errcode='22023';
  end if;
  select nullif(btrim(p.full_name),'') into submitted_name from public.profiles p where p.id=uid;
  if submitted_name is null then raise exception 'Wallet legal name required' using errcode='22023'; end if;
  update private.wallet_identity_cases set status='submitted',submitted_at=now(),legal_name=submitted_name where id=c.id;
  return public.get_my_wallet_identity();
end;
$$;

create function public.list_wallet_identity_reviews()
returns table(case_id uuid,member_id uuid,legal_name text,submitted_at timestamptz,files text[])
language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet identity reviewer permission required' using errcode='42501';
  end if;
  return query select c.id,c.user_id,c.legal_name,c.submitted_at,
    array(select o.name from storage.objects o where o.bucket_id='wallet-identity-documents'
      and o.name like c.user_id::text||'/'||c.id::text||'/%' order by o.name)
  from private.wallet_identity_cases c
  where c.status='submitted' and c.user_id<>auth.uid() order by c.submitted_at limit 100;
end;
$$;

create function public.decide_wallet_identity(p_case_id uuid,p_decision text,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet identity reviewer permission required' using errcode='42501';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected') or nullif(btrim(p_reference),'') is null
    or length(p_reference)>200 then
    raise exception 'Record the external document and liveness review reference' using errcode='22023';
  end if;
  update private.wallet_identity_cases c set status=p_decision,reviewer_id=auth.uid(),reviewed_at=now(),verification_reference=btrim(p_reference)
    where c.id=p_case_id and c.status='submitted' and c.user_id<>auth.uid()
      and exists(select 1 from auth.users u where u.id=c.user_id and ltrim(u.phone,'+')=c.verified_phone);
  if not found then raise exception 'Identity request unavailable' using errcode='55000'; end if;
end;
$$;

revoke all on function private.wallet_value_in_htg(numeric,text,timestamptz,boolean),private.wallet_identity_is_approved(uuid),
  private.enforce_wallet_identity_budget(),private.wallet_identity_upload_allowed(text),private.wallet_identity_reviewer_allowed(text)
  from public,anon,authenticated;
grant execute on function private.wallet_identity_upload_allowed(text),private.wallet_identity_reviewer_allowed(text) to anon,authenticated;
revoke all on function public.get_my_wallet_identity(),public.start_wallet_identity(),public.restart_wallet_identity(uuid),public.submit_wallet_identity(uuid),
  public.list_wallet_identity_reviews(),public.decide_wallet_identity(uuid,text,text) from public,anon,authenticated;
grant execute on function public.get_my_wallet_identity(),public.start_wallet_identity(),public.restart_wallet_identity(uuid),public.submit_wallet_identity(uuid),
  public.list_wallet_identity_reviews(),public.decide_wallet_identity(uuid,text,text) to authenticated;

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
  JOIN public.wallets w ON w.id=wt.wallet_id AND w.user_id=wt.user_id AND w.closed_at IS NULL
  WHERE wt.user_id = auth.uid()
    AND wt.created_at >= now() - interval '2 months'
    AND (
      lower(p_filter) = 'all'
      OR lower(p_filter) = 'money'
      OR (
        lower(p_filter) = 'transfers'
        AND COALESCE(wt.activity_type, '') IN (
          'send',
          'receive',
          'transfer',
          'request',
          'money_request'
        )
      )
    )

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
  JOIN public.wallets w ON w.user_id=wpt.user_id AND w.closed_at IS NULL
  WHERE wpt.user_id = auth.uid()
    AND (w.replacement_of IS NULL OR wpt.created_at>=w.created_at)
    AND wpt.created_at >= now() - interval '2 months'
    AND (
      lower(p_filter) = 'all'
      OR lower(p_filter) = 'points'
    )

  ORDER BY created_at DESC
  LIMIT GREATEST(1, LEAST(p_limit, 7))
  OFFSET GREATEST(0, p_offset);

END;
$function$;
