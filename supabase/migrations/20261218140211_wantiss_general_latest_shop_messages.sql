-- General must display the latest messages, not freeze when its first 300 messages fill the legacy window.
create or replace function public.wantiss_secure_messages(p_conversation_id uuid)
returns table(id uuid,conversation_id uuid,sender_id uuid,body text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
select result.id,result.conversation_id,result.sender_id,result.body,result.created_at,result.read_at from (
 select m.id,m.conversation_id,m.sender_id,m.body,m.created_at,
 case when m.sender_id=auth.uid() and coalesce((select v.show_read_receipts from public.user_profile_visibility v where v.user_id=(select p from unnest(c.participant_ids) p where p<>auth.uid() limit 1)),true)=false and c.feature='friends' then null else m.read_at end as read_at
 from public.messages m join public.conversations c on c.id=m.conversation_id
 where auth.uid() is not null and c.id=p_conversation_id and
 (auth.uid()=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=auth.uid()))
 order by case when c.feature='general' then m.created_at end desc,
 case when c.feature is distinct from 'general' then m.created_at end asc,m.id
 limit 300
) result order by result.created_at,result.id
$$;
