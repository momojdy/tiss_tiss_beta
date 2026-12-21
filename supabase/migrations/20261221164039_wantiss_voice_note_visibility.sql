-- Recipients only see a recording once the sender has committed its message.
-- The sender may read the staged object so the idempotent send RPC can verify it.
alter policy "Voice note conversation members read" on storage.objects
using (
 bucket_id='wantiss-voice-notes'
 and exists(select 1 from public.conversations c
  where c.id::text=split_part(name,'/',1)
    and (auth.uid()=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=auth.uid()))
    and (split_part(name,'/',2)=auth.uid()::text or exists(
      select 1 from public.messages m where m.conversation_id=c.id
        and m.sender_id::text=split_part(name,'/',2)
        and m.id::text=split_part(split_part(name,'/',3),'.',1)
        and m.recalled_at is null
        and left(m.body,length('[wantiss-voice-v1]'))='[wantiss-voice-v1]'
        and strpos(m.body,'"path": "'||name||'"')>0
    ))
 )
);
