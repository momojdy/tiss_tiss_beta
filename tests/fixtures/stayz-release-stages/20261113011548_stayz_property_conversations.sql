-- One conversation shared by the guest and the property's current business members.
alter table public.stayz_notices add column thread_id uuid references public.stayz_threads(id);
create index stayz_messages_thread_time on public.stayz_thread_messages(thread_id,created_at,id);
create index stayz_thread_unread_notices on public.stayz_notices(user_id,thread_id)where not read;
create index stayz_notices_thread_inbox on public.stayz_notices(user_id,thread_id) where read=false;
create function public.stayz_can_access_thread(p_thread uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.stayz_threads t join public.stayz_listings l on l.id=t.listing_id
 where t.id=p_thread and (t.user_id=auth.uid() or public.is_business_member(l.business_id)))
$$;
revoke all on function public.stayz_can_access_thread(uuid) from public,anon;
grant execute on function public.stayz_can_access_thread(uuid) to authenticated;

drop policy if exists stayz_threads_own_all on public.stayz_threads;
drop policy if exists stayz_threads_own_select on public.stayz_threads;
drop policy if exists stayz_threads_own_insert on public.stayz_threads;
drop policy if exists stayz_threads_own_update on public.stayz_threads;
drop policy if exists stayz_thread_messages_own_select on public.stayz_thread_messages;
drop policy if exists stayz_thread_messages_own_insert on public.stayz_thread_messages;
create policy stayz_threads_participant_read on public.stayz_threads for select to authenticated using(public.stayz_can_access_thread(id));
create policy stayz_messages_participant_read on public.stayz_thread_messages for select to authenticated using(public.stayz_can_access_thread(thread_id));
revoke insert,update,delete on public.stayz_threads,public.stayz_thread_messages from anon,authenticated;
grant select on public.stayz_threads,public.stayz_thread_messages to authenticated;

create or replace function public.stayz_start_thread(p_listing uuid,p_title text)
returns uuid language plpgsql security definer set search_path='' as $$
declare tid uuid; title text;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select name into title from public.stayz_listings where id=p_listing and (published or exists(select 1 from public.stayz_reservations where listing_id=p_listing and user_id=auth.uid()));
 if not found then raise exception 'Property unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||p_listing::text,0));
 select id into tid from public.stayz_threads where user_id=auth.uid() and listing_id=p_listing order by created_at limit 1;
 if tid is not null then return tid; end if;
 insert into public.stayz_threads(user_id,listing_id,title) values(auth.uid(),p_listing,left(title,120)) returning id into tid;
 return tid;
end $$;
alter table public.stayz_thread_messages add column client_key text;
create unique index stayz_message_retry_key on public.stayz_thread_messages(thread_id,user_id,client_key);
create function public.stayz_send_message(p_thread uuid,p_body text,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.stayz_threads%rowtype; m public.stayz_thread_messages%rowtype; b uuid;
begin
 if not coalesce(public.stayz_can_access_thread(p_thread),false) then raise exception 'Not authorized'; end if;
 if length(trim(coalesce(p_body,''))) not between 1 and 2000 or coalesce(p_key,'') !~ '^[A-Za-z0-9_-]{16,100}$' then raise exception 'Invalid message'; end if;
 select * into strict t from public.stayz_threads where id=p_thread;
 select business_id into b from public.stayz_listings where id=t.listing_id;
 insert into public.stayz_thread_messages(thread_id,user_id,body,client_key) values(p_thread,auth.uid(),trim(p_body),p_key) on conflict(thread_id,user_id,client_key) do nothing returning * into m;
 if not found then
   select * into strict m from public.stayz_thread_messages where thread_id=p_thread and user_id=auth.uid() and client_key=p_key;
   if m.body<>trim(p_body) then raise exception 'Message key already used'; end if;
   return jsonb_build_object('id',m.id,'body',m.body,'createdAt',m.created_at,'mine',true);
 end if;
 update public.stayz_threads set updated_at=now() where id=p_thread;
 if auth.uid()=t.user_id then
   insert into public.stayz_notices(user_id,business_id,thread_id,title,body)
   select user_id,b,p_thread,'New Stayz message',left(m.body,120) from public.business_members where business_id=b and user_id<>auth.uid();
 else
   insert into public.stayz_notices(user_id,thread_id,title,body) values(t.user_id,p_thread,'Message from '||left(t.title,100),left(m.body,120));
 end if;
 return jsonb_build_object('id',m.id,'body',m.body,'createdAt',m.created_at,'mine',true);
end $$;
create or replace function public.stayz_messages(p_thread uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(public.stayz_can_access_thread(p_thread),false) then raise exception 'Not authorized'; end if;
 update public.stayz_notices set read=true where user_id=auth.uid() and thread_id=p_thread;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'body',body,'createdAt',created_at,'mine',user_id=auth.uid()) order by created_at,id),'[]') from public.stayz_thread_messages where thread_id=p_thread);
end $$;
create or replace function public.stayz_threads()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'listingId',t.listing_id,'title',t.title,
 'last',(select body from public.stayz_thread_messages m where m.thread_id=t.id order by created_at desc,id desc limit 1),
 'updatedAt',t.updated_at,'unread',exists(select 1 from public.stayz_notices n where n.thread_id=t.id and n.user_id=auth.uid() and not n.read)) order by t.updated_at desc),'[]')
 from public.stayz_threads t where t.user_id=auth.uid()
$$;
create function public.stayz_merchant_threads(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_business_member(p_business) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,
 'last',(select body from public.stayz_thread_messages m where m.thread_id=t.id order by created_at desc,id desc limit 1),
 'unread',exists(select 1 from public.stayz_notices n where n.thread_id=t.id and n.user_id=auth.uid() and not n.read)) order by t.updated_at desc),'[]')
 from public.stayz_threads t join public.stayz_listings l on l.id=t.listing_id where l.business_id=p_business);
end $$;
create or replace function public.stayz_merchant_notices(p_business uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'threadId',thread_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where business_id=p_business and user_id=auth.uid());
end $$;
create or replace function public.stayz_notices()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'threadId',thread_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where user_id=auth.uid() and business_id is null
$$;
revoke all on function public.stayz_start_thread(uuid,text),public.stayz_send_message(uuid,text),public.stayz_messages(uuid),public.stayz_threads(),public.stayz_merchant_threads(uuid) from public,anon;
grant execute on function public.stayz_start_thread(uuid,text),public.stayz_send_message(uuid,text),public.stayz_messages(uuid),public.stayz_threads(),public.stayz_merchant_threads(uuid) to authenticated;
notify pgrst,'reload schema';

create or replace function public.stayz_send_message(p_thread uuid,p_body text)
returns jsonb language sql security invoker set search_path='' as $$select public.stayz_send_message(p_thread,p_body,gen_random_uuid()::text)$$;
revoke all on function public.stayz_send_message(uuid,text,text) from public,anon;
grant execute on function public.stayz_send_message(uuid,text,text) to authenticated;
