-- Account-specific deletion. The message and other participants' history remain intact.
create table public.message_hidden_for_user (
 user_id uuid not null references auth.users(id) on delete cascade,
 message_id uuid not null references public.messages(id) on delete cascade,
 hidden_at timestamptz not null default now(),
 primary key(user_id,message_id)
);
alter table public.message_hidden_for_user enable row level security;
revoke all on public.message_hidden_for_user from public,anon,authenticated;
grant select on public.message_hidden_for_user to authenticated;
create policy hidden_message_owner on public.message_hidden_for_user for select to authenticated using(user_id=(select auth.uid()));
create policy hide_message_from_viewer on public.messages as restrictive for select to authenticated
using(not exists(select 1 from public.message_hidden_for_user h where h.user_id=(select auth.uid()) and h.message_id=messages.id));

-- Keep existing history ordering, read receipt privacy, and unread count semantics.
CREATE OR REPLACE FUNCTION public.wantiss_secure_messages(p_conversation_id uuid)
 RETURNS TABLE(id uuid, conversation_id uuid, sender_id uuid, body text, created_at timestamp with time zone, read_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select result.id,result.conversation_id,result.sender_id,result.body,result.created_at,result.read_at from (
 select m.id,m.conversation_id,m.sender_id,m.body,m.created_at,
 case when m.sender_id=auth.uid() and coalesce((select v.show_read_receipts from public.user_profile_visibility v where v.user_id=(select p from unnest(c.participant_ids) p where p<>auth.uid() limit 1)),true)=false and c.feature='friends' then null else m.read_at end as read_at
 from public.messages m join public.conversations c on c.id=m.conversation_id
 where auth.uid() is not null and c.id=p_conversation_id and
 (auth.uid()=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=auth.uid()))
 and not exists(select 1 from public.message_hidden_for_user h where h.user_id=auth.uid() and h.message_id=m.id)
 order by case when c.feature='general' then m.created_at end desc,
 case when c.feature is distinct from 'general' then m.created_at end asc,m.id
 limit 300
) result order by result.created_at,result.id
$function$
;
CREATE OR REPLACE FUNCTION public.wantiss_unread_message_counts()
 RETURNS TABLE(conversation_id uuid, unread_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select m.conversation_id,count(*) from public.messages m join public.conversations c on c.id=m.conversation_id
where auth.uid() is not null and auth.uid()=any(c.participant_ids) and m.sender_id<>auth.uid() and m.read_at is null and c.feature is distinct from 'group'
 and not exists(select 1 from public.message_hidden_for_user h where h.user_id=auth.uid() and h.message_id=m.id)
group by m.conversation_id $function$
;
CREATE OR REPLACE FUNCTION public.wantiss_unread_message_counts(p_expected_owner uuid)
 RETURNS TABLE(conversation_id uuid, unread_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      and not exists(select 1 from public.message_hidden_for_user h where h.user_id=caller and h.message_id=m.id)
      and (
        (c.feature = 'group' and m.created_at > coalesce(participant_state.last_read_at, '1970-01-01 UTC'::timestamptz))
        or (c.feature is distinct from 'group' and m.read_at is null)
      )
    group by m.conversation_id;
end;
$function$
;

create function private.wantiss_hide_messages(p_conversation_id uuid,p_message_ids uuid[])
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); expected integer; actual integer;
begin
 if actor is null or not exists(select 1 from public.conversations c where c.id=p_conversation_id
  and (actor=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=actor))) then
  raise exception 'Conversation unavailable' using errcode='42501';
 end if;
 if p_message_ids is null or cardinality(p_message_ids) not between 1 and 100 or array_position(p_message_ids,null) is not null then
  raise exception 'Select 1 to 100 messages' using errcode='22023';
 end if;
 select count(distinct x) into expected from unnest(p_message_ids) x;
 select count(*) into actual from public.messages m where m.conversation_id=p_conversation_id and m.id=any(p_message_ids);
 if actual<>expected then raise exception 'Message unavailable' using errcode='42501'; end if;
 insert into public.message_hidden_for_user(user_id,message_id)
 select actor,m.id from public.messages m where m.conversation_id=p_conversation_id and m.id=any(p_message_ids)
 on conflict do nothing;
 update public.notifications set read=true where user_id=actor and notification_type='store_message' and metadata->>'conversation_id'=p_conversation_id::text
  and metadata->>'message_id' in (select x::text from unnest(p_message_ids) x) and not read;
 begin
  perform realtime.send('{}'::jsonb,'cursor_changed','wantiss:inbox:'||actor::text,true);
 exception when others then raise warning 'Hidden inbox refresh failed (%)',sqlstate;
 end;
 return actual;
end $$;
revoke all on function private.wantiss_hide_messages(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function private.wantiss_hide_messages(uuid,uuid[]) to authenticated;
create function public.wantiss_hide_messages(p_conversation_id uuid,p_message_ids uuid[])
returns integer language sql security invoker set search_path='' as $$
 select private.wantiss_hide_messages(p_conversation_id,p_message_ids)
$$;
revoke all on function public.wantiss_hide_messages(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_hide_messages(uuid,uuid[]) to authenticated;

-- A forward creates an ordinary message under the caller's original INSERT policies.
-- Keep source text/stickers only; no private storage paths, quote IDs, payment or product inquiry records.
create function public.wantiss_forward_message(p_source_conversation_id uuid,p_message_id uuid,p_destinations uuid[],p_operation_id uuid)
returns table(destination_id uuid,sent boolean) language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); source_body text; dest uuid; new_id uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 if p_operation_id is null or p_destinations is null or cardinality(p_destinations) not between 1 and 10
  or array_position(p_destinations,null) is not null then raise exception 'Select 1 to 10 chats' using errcode='22023'; end if;
 select m.body into source_body from public.messages m where m.id=p_message_id and m.conversation_id=p_source_conversation_id and m.sender_id=actor and m.recalled_at is null;
 if not found or (source_body like '[wantiss-%' and source_body not like '[wantiss-sticker-v1]%') then
  raise exception 'Only visible text and sticker messages can be shared' using errcode='42501';
 end if;
 for dest in select distinct x from unnest(p_destinations) x loop
  destination_id:=dest;sent:=false;
  begin
   new_id:=md5(actor::text||':'||p_operation_id::text||':'||p_message_id::text||':'||dest::text)::uuid;
   if not exists(select 1 from public.conversations c where c.id=dest and c.status<>'closed') then
    raise exception 'Chat unavailable' using errcode='42501';
   end if;
   if not exists(select 1 from public.messages m where m.id=new_id and m.sender_id=actor and m.conversation_id=dest) then
    insert into public.messages(id,conversation_id,sender_id,body) values(new_id,dest,actor,source_body) on conflict(id) do nothing;
   end if;
   sent:=true;
  exception when others then sent:=false;
  end;
  return next;
 end loop;
end $$;
revoke all on function public.wantiss_forward_message(uuid,uuid,uuid[],uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_forward_message(uuid,uuid,uuid[],uuid) to authenticated;

-- Start a real accepted-friend conversation from the share destination picker.
create function public.wantiss_start_forward_friend_chat(p_friend uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); target uuid;
begin
 if actor is null or p_friend is null or actor=p_friend or not exists(
  select 1 from public.user_friendships f where f.status='accepted' and
  ((f.requester_id=actor and f.recipient_id=p_friend) or (f.recipient_id=actor and f.requester_id=p_friend))
 ) then raise exception 'An accepted friend is required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(actor,p_friend)::text||':'||greatest(actor,p_friend)::text,0));
 select c.id into target from public.conversations c where c.feature='friends' and c.participant_ids @> array[actor,p_friend]
  and cardinality(c.participant_ids)=2 and c.status<>'closed' order by c.updated_at desc,c.id limit 1;
 if target is null then
  insert into public.conversations(participant_ids,customer_id,feature,status,title)
  values(array[actor,p_friend],actor,'friends','active','Wantiss conversation') returning id into target;
 end if;
 return target;
end $$;
revoke all on function public.wantiss_start_forward_friend_chat(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_start_forward_friend_chat(uuid) to authenticated;

-- Vendor list previews respect per-viewer deletion, rather than using the shared last_body.
create function public.wantiss_visible_conversation_previews(p_conversation_ids uuid[])
returns table(conversation_id uuid,body text)
language sql stable security invoker set search_path='' as $$
 select distinct on(m.conversation_id) m.conversation_id,m.body
 from public.messages m where cardinality(p_conversation_ids) between 1 and 100 and m.conversation_id=any(p_conversation_ids)
 order by m.conversation_id,m.created_at desc,m.id desc
$$;
revoke all on function public.wantiss_visible_conversation_previews(uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_visible_conversation_previews(uuid[]) to authenticated;
