alter table public.conversations add column business_id uuid,
  add column customer_id uuid, add column unread_customer integer, add column unread_business integer;
create table public.business_members(business_id uuid,user_id uuid);
create table public.messages(id uuid primary key,conversation_id uuid not null,sender_id uuid not null,
  body text not null,created_at timestamptz not null,read_at timestamptz);
create table public.user_profile_visibility(user_id uuid primary key,show_read_receipts boolean);
alter table public.conversations enable row level security;
alter table public.message_participant_state enable row level security;
alter table public.messages enable row level security;
grant select on public.conversations,public.business_members to authenticated;
grant select,insert,update on public.message_participant_state to authenticated;
grant select(id,conversation_id,sender_id,body,created_at) on public.messages to authenticated;
create policy fixture_read_conversation on public.conversations for select to authenticated
  using (auth.uid()=any(participant_ids) or exists(select from public.business_members b
    where b.business_id=conversations.business_id and b.user_id=auth.uid()));
create policy fixture_read_message on public.messages for select to authenticated
  using (exists(select from public.conversations c where c.id=messages.conversation_id));
create policy fixture_read_own_state on public.message_participant_state for select to authenticated
  using (user_id=auth.uid() and exists(select from public.conversations c
    where c.id=message_participant_state.conversation_id and auth.uid()=any(c.participant_ids)));
create policy fixture_insert_own_state on public.message_participant_state for insert to authenticated
  with check (user_id=auth.uid() and exists(select from public.conversations c
    where c.id=message_participant_state.conversation_id and auth.uid()=any(c.participant_ids)));
create policy fixture_update_own_state on public.message_participant_state for update to authenticated
  using (user_id=auth.uid() and exists(select from public.conversations c
    where c.id=message_participant_state.conversation_id and auth.uid()=any(c.participant_ids)))
  with check (user_id=auth.uid() and exists(select from public.conversations c
    where c.id=message_participant_state.conversation_id and auth.uid()=any(c.participant_ids)));
