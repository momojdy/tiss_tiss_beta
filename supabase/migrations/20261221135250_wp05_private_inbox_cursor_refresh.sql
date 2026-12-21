-- Reserve a migration version through Agent 2 after the group count migration.
-- Broadcast is a refresh signal, never a participant-state publication.
create policy wantiss_private_inbox_refresh_read
  on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) = 'wantiss:inbox:' || (select auth.uid())::text
    and (topic is null or topic = (select realtime.topic()))
  );

create policy wantiss_private_inbox_refresh_restrict_read
  on realtime.messages as restrictive for select to anon, authenticated
  using (
    (
      coalesce((select realtime.topic()), '') not like 'wantiss:inbox:%'
      and coalesce(topic, '') not like 'wantiss:inbox:%'
    ) or (
      extension = 'broadcast'
      and (select realtime.topic()) = 'wantiss:inbox:' || (select auth.uid())::text
      and (topic is null or topic = (select realtime.topic()))
    )
  );

create policy wantiss_private_inbox_refresh_restrict_send
  on realtime.messages as restrictive for insert to anon, authenticated
  with check (
    coalesce((select realtime.topic()), '') not like 'wantiss:inbox:%'
    and coalesce(topic, '') not like 'wantiss:inbox:%'
  );

create policy wantiss_private_inbox_refresh_restrict_update
  on realtime.messages as restrictive for update to anon, authenticated
  using (
    coalesce((select realtime.topic()), '') not like 'wantiss:inbox:%'
    and coalesce(topic, '') not like 'wantiss:inbox:%'
  )
  with check (
    coalesce((select realtime.topic()), '') not like 'wantiss:inbox:%'
    and coalesce(topic, '') not like 'wantiss:inbox:%'
  );

create policy wantiss_private_inbox_refresh_restrict_delete
  on realtime.messages as restrictive for delete to anon, authenticated
  using (
    coalesce((select realtime.topic()), '') not like 'wantiss:inbox:%'
    and coalesce(topic, '') not like 'wantiss:inbox:%'
  );

create function private.wantiss_send_inbox_cursor_refresh()
returns trigger
language plpgsql security definer
set search_path = ''
as $refresh$
begin
  if TG_OP = 'UPDATE' then
    if NEW.last_read_at is not distinct from OLD.last_read_at then return NEW; end if;
  elsif NEW.last_read_at is null then
    return NEW;
  end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = NEW.conversation_id and c.feature = 'group'
      and NEW.user_id = any(c.participant_ids)
  ) then
    return NEW;
  end if;
  begin
    perform realtime.send('{}'::jsonb, 'cursor_changed', 'wantiss:inbox:' || NEW.user_id::text, true);
  exception when others then
    raise warning 'Could not broadcast inbox read cursor refresh (%)', SQLSTATE;
  end;
  return NEW;
end;
$refresh$;

revoke all on function private.wantiss_send_inbox_cursor_refresh()
  from public, anon, authenticated;

create trigger wantiss_inbox_cursor_refresh
  after insert or update of last_read_at on public.message_participant_state
  for each row execute function private.wantiss_send_inbox_cursor_refresh();
