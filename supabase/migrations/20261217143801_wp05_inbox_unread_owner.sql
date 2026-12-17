-- Add a pinned reader without changing the existing no-argument routine or its grants.
create function public.wantiss_unread_message_counts(p_expected_owner uuid)
returns table(conversation_id uuid, unread_count bigint)
language plpgsql stable security definer
set search_path = ''
as $unread_owner$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null or p_expected_owner is distinct from caller then
    raise exception 'Inbox session changed' using errcode = '42501';
  end if;

  return query
    select m.conversation_id, count(*)
    from public.conversations c
    join public.messages m on m.conversation_id = c.id
    left join public.message_participant_state participant_state
      on participant_state.conversation_id = c.id and participant_state.user_id = caller
    where caller = any(c.participant_ids)
      and m.sender_id <> caller
      and (
        (c.feature = 'group' and m.created_at > coalesce(participant_state.last_read_at, '1970-01-01 UTC'::timestamptz))
        or (c.feature is distinct from 'group' and m.read_at is null)
      )
    group by m.conversation_id;
end;
$unread_owner$;

revoke all on function public.wantiss_unread_message_counts(uuid) from public, anon, authenticated;
grant execute on function public.wantiss_unread_message_counts(uuid) to authenticated, service_role;
