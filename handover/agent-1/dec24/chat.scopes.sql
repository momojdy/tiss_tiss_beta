alter table messages alter id set default gen_random_uuid(),alter created_at set default clock_timestamp();
alter table settings_support_requests enable row level security;
grant select,insert on settings_support_requests to authenticated;
grant update(status) on settings_support_requests to authenticated;
create policy report_submit on settings_support_requests for insert to authenticated with check(user_id=auth.uid());
create policy report_view on settings_support_requests for select to authenticated using(user_id=auth.uid() or public.wantiss_has_permission('operations','view'));
create policy report_review on settings_support_requests for update to authenticated using(public.wantiss_has_permission('operations','edit'));
grant select on user_friendships to authenticated;
grant insert on messages,conversations to authenticated;
create policy fixture_chat on conversations for insert to authenticated with check(auth.uid()=any(participant_ids) and feature='friends');
create policy fixture_message on messages for insert to authenticated with check(sender_id=auth.uid() and exists(
 select from conversations c where c.id=conversation_id and c.status<>'closed' and (c.feature<>'goodies' or c.customer_id=auth.uid() or exists(select from business_members b where b.business_id=c.business_id and b.user_id=auth.uid()))));
-- Scoped synthetic dependencies for the tracked quote, reply and notification tests.
create function public.fixture_summary() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.conversations set last_body=new.body where id=new.conversation_id;
 update public.conversations set vendor_replied_at=now(),status='active' where id=new.conversation_id and business_id is not null and customer_id<>new.sender_id;
 insert into public.notifications(user_id,metadata,notification_type,body)
 select customer_id,jsonb_build_object('conversation_id',id,'message_id',new.id),'store_message',new.body from public.conversations where id=new.conversation_id and feature='goodies' and customer_id<>new.sender_id;
 return new;
end $$;
create trigger fixture_summary after insert on messages for each row execute function fixture_summary();
create function public.goodies_send_store_message(uuid,text) returns uuid language sql as $$insert into public.messages(conversation_id,sender_id,body) values($1,auth.uid(),$2) returning id$$;
create function public.mark_conversation_read(uuid) returns void language sql security definer set search_path='' as $$
 update public.messages m set read_at=now() where m.conversation_id=$1 and m.sender_id<>auth.uid() and exists(select from public.conversations c join public.business_members b on b.business_id=c.business_id where c.id=$1 and b.user_id=auth.uid())$$;
