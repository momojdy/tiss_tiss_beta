-- Buyer and personal chat participants can explicitly forward visible incoming text; vendors cannot forward a customer’s private message.
create or replace function public.wantiss_forward_message(p_source_conversation_id uuid,p_message_id uuid,p_destinations uuid[],p_operation_id uuid)
returns table(destination_id uuid,sent boolean) language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); source_body text; dest uuid; new_id uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 if p_operation_id is null or p_destinations is null or cardinality(p_destinations) not between 1 and 10
  or array_position(p_destinations,null) is not null then raise exception 'Select 1 to 10 chats' using errcode='22023'; end if;
 select m.body into source_body from public.messages m where m.id=p_message_id and m.conversation_id=p_source_conversation_id and m.recalled_at is null
  and (m.sender_id=actor or exists(select 1 from public.conversations c where c.id=m.conversation_id and (c.business_id is null or c.customer_id=actor)));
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

-- Use the existing owner-scoped support queue and its authorized operations staff.
create function public.wantiss_report_chat_message(p_conversation_id uuid,p_message_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); m record; request_id uuid; reference text; detail text;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 select id,conversation_id,sender_id,body into m from public.messages
 where id=p_message_id and conversation_id=p_conversation_id and sender_id<>actor and recalled_at is null;
 if not found then raise exception 'Message unavailable' using errcode='42501'; end if;
 request_id:=md5('chat-report:'||actor::text||':'||m.id::text)::uuid;
 detail:='Conversation: '||m.conversation_id::text||chr(10)||'Message: '||m.id::text||chr(10)||'Sender: '||m.sender_id::text||chr(10)||
  case when m.body like '[wantiss-%' then 'Shared item (reference available to authorized support)' else 'Reported text: '||left(m.body,2000) end;
 insert into public.settings_support_requests(id,user_id,subject,message)
 values(request_id,actor,'Wantiss chat message report',detail) on conflict(id) do nothing;
 select ticket_code into reference from public.settings_support_requests where id=request_id and user_id=actor;
 if reference is null then raise exception 'Report could not be confirmed'; end if;
 return reference;
end $$;
revoke all on function public.wantiss_report_chat_message(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_report_chat_message(uuid,uuid) to authenticated;
