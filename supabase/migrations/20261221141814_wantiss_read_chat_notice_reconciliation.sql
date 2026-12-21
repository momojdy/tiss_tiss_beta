-- Reading a conversation acknowledges only notifications demonstrably covered
-- by its persisted receipts, not unrelated alerts or pending friend requests.
-- Business unread counts and receipts are shared across current team members.
create function private.wantiss_sync_read_chat_notices(p_conversation uuid,p_actor uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare c public.conversations%rowtype;
begin
 if p_actor is null or p_actor is distinct from auth.uid() then raise exception 'Inbox session changed' using errcode='42501'; end if;
 select * into c from public.conversations where id=p_conversation;
 if c.id is null then return; end if;
 if c.business_id is not null then
  if c.customer_id=p_actor then
   update public.notifications n set read=true,updated_at=now()
   where n.read=false and n.user_id=p_actor and n.notification_type='store_message'
     and n.metadata->>'conversation_id'=c.id::text
     and not (n.metadata ? 'business_id')
     and exists(select 1 from public.messages m where m.conversation_id=c.id
       and m.sender_id<>p_actor and m.read_at>=n.created_at);
  elsif exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=p_actor) then
   update public.notifications n set read=true,updated_at=now()
   where n.read=false and n.notification_type='store_message'
     and n.metadata->>'conversation_id'=c.id::text
     and n.metadata->>'business_id'=c.business_id::text
     and exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=n.user_id)
     and exists(select 1 from public.messages m where m.conversation_id=c.id
       and m.sender_id=c.customer_id and m.read_at>=n.created_at);
  end if;
 elsif c.feature='friends' and p_actor=any(c.participant_ids) and cardinality(c.participant_ids)=2 then
  update public.notifications n set read=true,updated_at=now()
  where n.read=false and n.user_id=p_actor and n.notification_type in ('friend_accepted','friend_request')
    and exists(select 1 from public.user_friendships f where f.status='accepted' and
       ((f.requester_id=p_actor and f.recipient_id::text=n.metadata->>'sender_id') or
        (f.recipient_id=p_actor and f.requester_id::text=n.metadata->>'sender_id')))
    and exists(select 1 from public.messages m where m.conversation_id=c.id
      and m.sender_id<>p_actor and m.sender_id=any(c.participant_ids)
      and m.sender_id::text=n.metadata->>'sender_id' and m.read_at>=n.created_at);
 end if;
end $$;
revoke all on function private.wantiss_sync_read_chat_notices(uuid,uuid) from public,anon,authenticated,service_role;

-- Retain the existing read APIs, roles and merchant heartbeat.
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare c public.conversations; u uuid := auth.uid();
begin
 if u is null then raise exception 'Sign in required.'; end if;
 select * into c from public.conversations where id = p_conv;
 if c.id is null then return; end if;
 if exists (select 1 from public.business_members bm where bm.business_id = c.business_id and bm.user_id = u) then
  update public.conversations set unread_business = 0 where id = c.id;
  update public.messages set read_at = now() where conversation_id = c.id and sender_id = c.customer_id and read_at is null;
  if c.feature='general' and wantiss_import_private.account_allowed(u) then
   perform public.wantiss_general_shop_heartbeat(c.business_id);
  end if;
  perform private.wantiss_sync_read_chat_notices(c.id,u);
 elsif c.customer_id = u then
  update public.conversations set unread_customer = 0 where id = c.id;
  update public.messages set read_at = now() where conversation_id = c.id and sender_id <> u and read_at is null;
  perform private.wantiss_sync_read_chat_notices(c.id,u);
 end if;
end $$;

create or replace function public.wantiss_mark_messages_read(p_conversation_id uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if auth.uid() is null or not exists(select 1 from public.conversations c where c.id=p_conversation_id and auth.uid()=any(c.participant_ids)) then raise exception 'Not a conversation participant' using errcode='42501'; end if;
 update public.messages m set read_at=now() where m.conversation_id=p_conversation_id and m.sender_id<>auth.uid() and m.read_at is null;
 get diagnostics n=row_count;
 perform private.wantiss_sync_read_chat_notices(p_conversation_id,auth.uid());
 return n;
end $$;
revoke all on function public.wantiss_mark_messages_read(uuid) from public,anon;
grant execute on function public.wantiss_mark_messages_read(uuid) to authenticated,service_role;

-- Repair only historically acknowledged notices using the same receipt criteria.
update public.notifications n set read=true,updated_at=now()
where n.read=false and n.notification_type in ('friend_accepted','friend_request')
 and exists(select 1 from public.user_friendships f where f.status='accepted' and
       ((f.requester_id=n.user_id and f.recipient_id::text=n.metadata->>'sender_id') or
        (f.recipient_id=n.user_id and f.requester_id::text=n.metadata->>'sender_id')))
 and exists(select 1 from public.conversations c join public.messages m on m.conversation_id=c.id
   where c.feature='friends' and c.business_id is null and cardinality(c.participant_ids)=2
     and n.user_id=any(c.participant_ids) and m.sender_id=any(c.participant_ids) and m.sender_id<>n.user_id
     and m.sender_id::text=n.metadata->>'sender_id' and m.read_at>=n.created_at);

update public.notifications n set read=true,updated_at=now()
where n.read=false and n.notification_type='store_message'
 and exists(select 1 from public.conversations c join public.messages m on m.conversation_id=c.id
   where c.business_id is not null and c.id::text=n.metadata->>'conversation_id' and m.read_at>=n.created_at
     and ((n.user_id=c.customer_id and not (n.metadata ? 'business_id') and m.sender_id<>n.user_id)
       or (n.metadata->>'business_id'=c.business_id::text and m.sender_id=c.customer_id
          and exists(select 1 from public.business_members b where b.business_id=c.business_id and b.user_id=n.user_id))));
