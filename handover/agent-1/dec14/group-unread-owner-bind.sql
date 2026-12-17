-- Add to the reserved group unread migration after the canonical count update.
-- Keep the no-argument count RPC available to existing clients.
create function public.wantiss_unread_message_counts(p_expected_owner uuid)
returns table(conversation_id uuid, unread_count bigint)
language plpgsql stable security invoker
set search_path = ''
as $unread_owner$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null or p_expected_owner is distinct from caller then
    raise exception 'Inbox session changed' using errcode = '42501';
  end if;
  return query select c.conversation_id, c.unread_count
    from public.wantiss_unread_message_counts() c;
end;
$unread_owner$;

revoke all on function public.wantiss_unread_message_counts(uuid) from public, anon, authenticated;
grant execute on function public.wantiss_unread_message_counts(uuid) to authenticated, service_role;
