-- Apply the same five-store ceiling when an existing membership becomes ownership.
create function private.enforce_business_ownership_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  replaced_business uuid;
begin
  if new.role <> 'owner' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.role = 'owner' and old.user_id = new.user_id then
    if old.business_id = new.business_id then
      return new;
    end if;
    replaced_business := old.business_id;
  end if;

  -- Use the same lock as create_business so new stores and ownership grants serialize.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('wantiss.business-workspace:' || new.user_id::text, 0)
  );

  -- An upsert that keeps an existing owner does not add another store.
  if exists (
    select 1 from public.business_members
    where user_id = new.user_id and business_id = new.business_id and role = 'owner'
  ) then
    return new;
  end if;

  if (
    select count(distinct business_id)
    from public.business_members
    where user_id = new.user_id and role = 'owner'
      and business_id is distinct from replaced_business
  ) >= 5 then
    raise exception 'An account can own up to 5 businesses' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_business_ownership_limit() from public, anon, authenticated;

create trigger enforce_business_ownership_limit
before insert or update of user_id, business_id, role on public.business_members
for each row execute function private.enforce_business_ownership_limit();
