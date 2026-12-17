-- Reserve a migration version through Agent 2.
-- Read receipts remain inaccessible directly to ordinary clients.
create or replace function public.wantiss_unread_message_counts()
returns table(conversation_id uuid, unread_count bigint)
language sql stable security definer
set search_path = ''
as $unread$
  select m.conversation_id, count(*)
  from (select auth.uid() as user_id) viewer
  join public.conversations c on viewer.user_id = any(c.participant_ids)
  join public.messages m on m.conversation_id = c.id
  left join public.message_participant_state participant_state
    on participant_state.conversation_id = c.id and participant_state.user_id = viewer.user_id
  where m.sender_id <> viewer.user_id
    and (
      (c.feature = 'group' and m.created_at > coalesce(participant_state.last_read_at, '1970-01-01 UTC'::timestamptz))
      or (c.feature is distinct from 'group' and m.read_at is null)
    )
  group by m.conversation_id
$unread$;
