-- Private voice notes. No public URLs, no microphone access on the server.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wantiss-voice-notes','wantiss-voice-notes',false,6291456,array['audio/mp4','audio/webm','audio/ogg']);

create policy "Voice note conversation members read" on storage.objects for select to authenticated
using (
 bucket_id='wantiss-voice-notes'
 and exists(select 1 from public.conversations c
  where c.id::text=split_part(name,'/',1)
    and (auth.uid()=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=auth.uid())))
);
create policy "Voice note sender uploads to own conversation" on storage.objects for insert to authenticated
with check (
 bucket_id='wantiss-voice-notes' and split_part(name,'/',2)=auth.uid()::text
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(m4a|webm|ogg)$'
 and exists(select 1 from public.conversations c
  where c.id::text=split_part(name,'/',1) and c.status is distinct from 'closed'
    and (auth.uid()=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=auth.uid())))
);
-- The same immutable operation ID is used for upload and message creation.
-- Existing message RLS, Goodies reply activation and summary triggers still run.
create function public.wantiss_send_voice_message(p_conversation_id uuid,p_message_id uuid,p_mime text,p_duration_ms integer,p_reply_to_id uuid default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); c record; v_path text; v_extension text; v_body text; v_existing record; v_result uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 v_extension:=case p_mime when 'audio/mp4' then 'm4a' when 'audio/webm' then 'webm' when 'audio/ogg' then 'ogg' else null end;
 if p_message_id is null or v_extension is null or p_duration_ms is null or p_duration_ms<1 or p_duration_ms>60000 then raise exception 'Invalid voice recording' using errcode='22023'; end if;
 select id,status,feature,customer_id,business_id,participant_ids into c from public.conversations where id=p_conversation_id;
 if not found or not (actor=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=actor)) then
  raise exception 'Conversation unavailable' using errcode='42501';
 end if;
 v_path:=p_conversation_id::text||'/'||actor::text||'/'||p_message_id::text||'.'||v_extension;
 v_body:='[wantiss-voice-v1]'||jsonb_build_object('path',v_path,'duration_ms',p_duration_ms,'mime',p_mime)::text;
 select id,conversation_id,sender_id,body,reply_to_id into v_existing from public.messages where id=p_message_id;
 if found then
  if v_existing.conversation_id=p_conversation_id and v_existing.sender_id=actor and v_existing.body=v_body and v_existing.reply_to_id is not distinct from p_reply_to_id then return v_existing.id; end if;
  raise exception 'Voice message operation already used' using errcode='22023';
 end if;
 if c.status='closed' then raise exception 'Conversation closed' using errcode='42501'; end if;
 if c.feature='goodies' and c.customer_id is null then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='wantiss-voice-notes' and o.name=v_path and o.metadata->>'mimetype'=p_mime
   and case when o.metadata->>'size' ~ '^[0-9]+$' then (o.metadata->>'size')::numeric between 1 and 6291456 else false end) then
  raise exception 'Voice recording upload not confirmed' using errcode='22023';
 end if;
 insert into public.messages(id,conversation_id,sender_id,body,reply_to_id)
 values(p_message_id,p_conversation_id,actor,v_body,p_reply_to_id) returning id into v_result;
 return v_result;
end $$;
revoke all on function public.wantiss_send_voice_message(uuid,uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_send_voice_message(uuid,uuid,text,integer,uuid) to authenticated;
