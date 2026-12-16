-- Review and approve before applying to main. Apply before the Wallet closure candidate.
-- Use the existing staff restriction RPCs, permissions and append-only audit log.
begin;

create function private.wallet_account_access(p_user_id uuid)
returns text language sql volatile security definer set search_path = '' as $$
  select coalesce((
    select case r.kind when 'Ban' then 'blocked' else 'under_review' end
    from public.wantiss_admin_account_restrictions r
    where r.target_user_id = p_user_id
      and r.scope in ('Wallet', 'all')
      and r.status = 'active'
      and r.starts_at <= clock_timestamp()
      and (r.ends_at is null or r.ends_at > clock_timestamp())
    order by (r.kind = 'Ban') desc, r.starts_at desc, r.id
    limit 1
  ), 'active');
$$;

create function public.get_my_wallet_access_status()
returns text language sql volatile security definer set search_path = '' as $$
  select private.wallet_account_access(auth.uid()) where auth.uid() is not null;
$$;

-- Serialize restrictions and fund movements for an identity, even before a Wallet exists.
create function private.lock_wallet_account_access(p_user_id uuid)
returns void language sql volatile set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 67219));
$$;

create function private.lock_wallet_restriction()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_wallet_account_access(new.target_user_id);
  if new.scope = 'Wallet' and new.status = 'active' and exists (
    select 1 from public.wantiss_admin_account_restrictions r
    where r.target_user_id = new.target_user_id and r.scope = 'Wallet'
      and r.status = 'active' and r.id <> new.id
      and tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception 'An existing Wallet restriction covers this period' using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger lock_and_validate_wallet_restriction
before insert or update of status, starts_at, ends_at on public.wantiss_admin_account_restrictions
for each row when (new.scope in ('Wallet', 'all'))
execute function private.lock_wallet_restriction();

create function private.guard_wallet_account_access()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  access_status text;
begin
  -- Allow posted credits and refunds for an existing Wallet. Nothing can spend
  -- a restricted balance. Lifecycle operations also check under this same lock.
  if tg_op = 'UPDATE' and new.balance >= old.balance then return new; end if;
  perform private.lock_wallet_account_access(new.user_id);
  access_status := private.wallet_account_access(new.user_id);
  if access_status <> 'active' then
    raise exception using errcode = '42501', message = 'wallet_' || access_status;
  end if;
  return new;
end;
$$;

-- FOR EACH ROW covers every producer of a Wallet balance debit, including
-- security-definer checkout and transfer RPCs.
create trigger enforce_wallet_account_access
before insert or update of balance on public.wallets
for each row execute function private.guard_wallet_account_access();

create function public.wantiss_admin_apply_wallet_restriction(
  p_user_id uuid, p_kind text, p_reason text, p_notes text,
  p_ends_at timestamptz
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  previous_hold uuid;
begin
  if actor is null or not public.wantiss_has_permission('accounts.restrict', 'manage') or actor = p_user_id then
    raise exception 'Wallet restriction permission required' using errcode = '42501';
  end if;
  if p_kind not in ('Suspension', 'Ban') or p_kind is null then
    raise exception 'Invalid Wallet restriction' using errcode = '22023';
  end if;
  if p_kind = 'Ban' then
    if not exists (
      select 1 from public.wantiss_admin_staff s
      where s.user_id = actor and s.role = 'super_admin' and s.status = 'active'
    ) then
      raise exception 'Only a Super Admin may block a Wallet' using errcode = '42501';
    end if;
    if p_ends_at is not null or nullif(btrim(p_notes), '') is null then
      raise exception 'An indefinite block requires internal evidence' using errcode = '22023';
    end if;
    -- Lift Wallet holds through the audited RPC before blocking. If the block
    -- fails, the same transaction rolls back the lift and its audit entry.
    for previous_hold in
      select r.id from public.wantiss_admin_account_restrictions r
      where r.target_user_id = p_user_id and r.kind = 'Suspension' and r.scope = 'Wallet'
        and r.status = 'active' and (r.ends_at is null or r.ends_at > clock_timestamp())
      order by r.id for update
    loop
      perform public.wantiss_admin_lift_account_restriction(previous_hold, 'Superseded by a Wallet block');
    end loop;
  end if;
  return public.wantiss_admin_apply_account_restriction(
    p_user_id, p_kind, 'Wallet', p_reason, p_notes, clock_timestamp(), p_ends_at, false
  );
end;
$$;

revoke all on function private.wallet_account_access(uuid), private.lock_wallet_account_access(uuid),
  private.lock_wallet_restriction(), private.guard_wallet_account_access() from public, anon, authenticated;
revoke all on function public.get_my_wallet_access_status() from public, anon, authenticated;
grant execute on function public.get_my_wallet_access_status() to authenticated;
revoke all on function public.wantiss_admin_apply_wallet_restriction(uuid,text,text,text,timestamptz)
  from public, anon, authenticated;
grant execute on function public.wantiss_admin_apply_wallet_restriction(uuid,text,text,text,timestamptz)
  to authenticated;

commit;
