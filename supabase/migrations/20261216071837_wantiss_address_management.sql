alter table public.user_addresses add column pinned_at timestamptz;

create function public.set_user_address_pin(p_address_id uuid, p_pinned boolean)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.user_addresses set pinned_at = case when p_pinned then coalesce(pinned_at, now()) end
  where id = p_address_id and user_id = auth.uid();
  if not found then raise exception 'Address not found' using errcode = '22023'; end if;
end;
$$;

create function public.delete_my_user_addresses(p_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  owned_count integer;
  removed_count integer;
  removed_default boolean;
begin
  if member_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if coalesce(cardinality(p_ids),0) = 0 then raise exception 'Select saved addresses' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member_id::text || ':address-default', 0));
  select count(*), bool_or(is_default) into owned_count, removed_default
  from public.user_addresses where user_id = member_id and id = any(p_ids);
  if owned_count <> cardinality(p_ids) then raise exception 'Address selection changed' using errcode = '22023'; end if;
  delete from public.user_addresses where user_id = member_id and id = any(p_ids);
  get diagnostics removed_count = row_count;
  if removed_count <> owned_count then raise exception 'Address selection changed' using errcode = '22023'; end if;
  if removed_default then
    update public.user_addresses set is_default = true, updated_at = now() where id = (
      select id from public.user_addresses where user_id = member_id order by created_at, id limit 1
    ) and user_id = member_id;
  end if;
end;
$$;

create function public.save_my_user_address(p_id uuid, p_create boolean, p_details jsonb, p_make_default boolean)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  details public.user_addresses;
  was_default boolean;
begin
  if member_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into details from jsonb_populate_record(null::public.user_addresses, p_details);
  if p_id is null or nullif(btrim(details.recipient_name),'') is null or nullif(btrim(details.phone_number),'') is null
     or nullif(btrim(details.country),'') is null or nullif(btrim(details.city),'') is null
     or nullif(btrim(details.street_address),'') is null then
    raise exception 'Required address fields are missing' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member_id::text || ':address-default', 0));
  select is_default into was_default from public.user_addresses where id = p_id and user_id = member_id for update;
  if not found then
    if not p_create then raise exception 'Address not found' using errcode = '22023'; end if;
    insert into public.user_addresses(id,user_id,recipient_name,phone_number,country,department,city,street_address,apartment,postal_code,delivery_notes,latitude,longitude)
    values (p_id,member_id,btrim(details.recipient_name),btrim(details.phone_number),btrim(details.country),
      btrim(coalesce(details.department,'')),btrim(details.city),btrim(details.street_address),
      btrim(coalesce(details.apartment,'')),btrim(coalesce(details.postal_code,'')),btrim(coalesce(details.delivery_notes,'')),details.latitude,details.longitude);
  else
    update public.user_addresses set recipient_name=btrim(details.recipient_name),phone_number=btrim(details.phone_number),
      country=btrim(details.country),department=btrim(coalesce(details.department,'')), city=btrim(details.city),
      street_address=btrim(details.street_address),apartment=btrim(coalesce(details.apartment,'')),
      postal_code=btrim(coalesce(details.postal_code,'')),delivery_notes=btrim(coalesce(details.delivery_notes,'')),
      latitude=details.latitude,longitude=details.longitude,updated_at=now()
    where id=p_id and user_id=member_id;
  end if;
  if p_make_default or not exists (select 1 from public.user_addresses where user_id=member_id and is_default)
     or (was_default and not exists (select 1 from public.user_addresses where user_id=member_id and id<>p_id)) then
    perform public.set_default_user_address(p_id);
  elsif was_default then
    perform public.set_default_user_address((select id from public.user_addresses
      where user_id=member_id and id<>p_id order by created_at,id limit 1));
  end if;
  return p_id;
end;
$$;

revoke all on function public.set_user_address_pin(uuid,boolean) from public, anon;
revoke all on function public.delete_my_user_addresses(uuid[]) from public, anon;
revoke all on function public.save_my_user_address(uuid,boolean,jsonb,boolean) from public, anon;
grant execute on function public.set_user_address_pin(uuid,boolean) to authenticated;
grant execute on function public.delete_my_user_addresses(uuid[]) to authenticated;
grant execute on function public.save_my_user_address(uuid,boolean,jsonb,boolean) to authenticated;
