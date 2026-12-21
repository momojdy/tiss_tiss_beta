-- Store real quote references; never duplicate original message text into the reply.
alter table public.messages
 add column reply_to_id uuid references public.messages(id) on delete set null,
 add column recalled_at timestamptz;
create index messages_reply_to_idx on public.messages(reply_to_id) where reply_to_id is not null;
grant select(reply_to_id,recalled_at) on public.messages to authenticated;

create function private.wantiss_validate_message_quote() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.recalled_at is not null then raise exception 'A new message cannot be recalled' using errcode='22023'; end if;
 if new.reply_to_id is not null then
  if new.reply_to_id=new.id or not exists(
   select 1 from public.messages m where m.id=new.reply_to_id
    and m.conversation_id=new.conversation_id and m.recalled_at is null
  ) then raise exception 'Original message unavailable' using errcode='22023'; end if;
 end if;
 return new;
end $$;
revoke all on function private.wantiss_validate_message_quote() from public,anon,authenticated,service_role;
create trigger wantiss_validate_message_quote before insert on public.messages
for each row execute function private.wantiss_validate_message_quote();

-- Existing message SELECT RPC retains the friend read-receipt privacy contract and ordering.
create function public.wantiss_secure_messages_v2(p_conversation_id uuid)
returns table(id uuid,conversation_id uuid,sender_id uuid,body text,created_at timestamptz,read_at timestamptz,reply_to_id uuid,recalled_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select s.id,s.conversation_id,s.sender_id,s.body,s.created_at,s.read_at,m.reply_to_id,m.recalled_at
 from public.wantiss_secure_messages(p_conversation_id) s
 join public.messages m on m.id=s.id and m.conversation_id=s.conversation_id
 order by s.created_at,s.id
$$;
revoke all on function public.wantiss_secure_messages_v2(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_secure_messages_v2(uuid) to authenticated;

-- Reply insertion runs with the caller's privileges and all existing message RLS,
-- Goodies reply activation/rate limits, blocked-peer checks and summary triggers.
create function public.wantiss_send_quoted_message(p_conversation_id uuid,p_body text,p_reply_to_id uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare result uuid; actor uuid:=auth.uid(); c record;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 if p_reply_to_id is null or nullif(btrim(p_body),'') is null then raise exception 'Reply and message required' using errcode='22023'; end if;
 select id,feature,status,customer_id,business_id into c from public.conversations where id=p_conversation_id;
 if not found or c.status='closed' then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 -- Goodies vendor RPC requires a customer ID, and the existing RLS also checks membership.
 if c.feature='goodies' and c.customer_id is null then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 insert into public.messages(conversation_id,sender_id,body,reply_to_id)
 values(p_conversation_id,actor,p_body,p_reply_to_id) returning id into result;
 return result;
end $$;
revoke all on function public.wantiss_send_quoted_message(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_send_quoted_message(uuid,text,uuid) to authenticated;

-- Recall only sender-owned text/stickers (not order/payment/system or attachment records).
-- Lock the conversation first, matching message insertion, and preserve unread counters.
create function private.wantiss_recall_message(p_conversation_id uuid,p_message_id uuid)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.conversations%rowtype; m public.messages%rowtype; recalled timestamptz;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 select * into c from public.conversations where id=p_conversation_id for update;
 if not found or not (actor=any(c.participant_ids) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=actor)) then
  raise exception 'Conversation unavailable' using errcode='42501';
 end if;
 select * into m from public.messages where id=p_message_id and conversation_id=c.id and sender_id=actor for update;
 if not found then raise exception 'Message unavailable' using errcode='42501'; end if;
 if m.recalled_at is not null then return m.recalled_at; end if;
 if left(m.body,1)='[' and m.body like '[wantiss-%' and m.body not like '[wantiss-sticker-v1]%' then
  raise exception 'Only text and sticker messages can be recalled' using errcode='22023';
 end if;
 recalled:=clock_timestamp();
 update public.messages set body='Message recalled',recalled_at=recalled,reply_to_id=null where id=m.id;
 -- A recall is an update, not a new message: no unread increments or duplicate notifications.
 if m.id=(select id from public.messages where conversation_id=c.id order by created_at desc,id desc limit 1) then
  update public.conversations set last_body='Message recalled' where id=c.id;
 end if;
 update public.notifications set body='Message recalled' where notification_type='store_message'
  and metadata->>'conversation_id'=c.id::text and metadata->>'message_id'=m.id::text;
 return recalled;
end $$;
revoke all on function private.wantiss_recall_message(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.wantiss_recall_message(uuid,uuid) to authenticated;
create function public.wantiss_recall_message(p_conversation_id uuid,p_message_id uuid)
returns timestamptz language sql security invoker set search_path='' as $$
 select private.wantiss_recall_message(p_conversation_id,p_message_id)
$$;
revoke all on function public.wantiss_recall_message(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_recall_message(uuid,uuid) to authenticated;

-- One editable service satisfaction score per shop conversation; independent of product reviews.
create table public.shop_conversation_ratings (
 conversation_id uuid primary key references public.conversations(id) on delete cascade,
 customer_id uuid not null,
 score smallint not null check(score between 1 and 5),
 updated_at timestamptz not null default now()
);
alter table public.shop_conversation_ratings enable row level security;
revoke all on table public.shop_conversation_ratings from public,anon,authenticated;
grant select on table public.shop_conversation_ratings to authenticated;
create policy shop_conversation_rating_read on public.shop_conversation_ratings for select to authenticated
using (exists(select 1 from public.conversations c where c.id=conversation_id and c.customer_id=shop_conversation_ratings.customer_id
 and c.feature in ('general','goodies') and c.business_id is not null
 and (c.customer_id=(select auth.uid()) or exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=(select auth.uid())))));

create function private.wantiss_rate_shop_conversation(p_conversation_id uuid,p_score integer)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.conversations%rowtype;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 if p_score is null or p_score not between 1 and 5 then raise exception 'Choose a rating from 1 to 5' using errcode='22023'; end if;
 select * into c from public.conversations where id=p_conversation_id for update;
 if not found or c.customer_id is distinct from actor or (c.feature is distinct from 'general' and c.feature is distinct from 'goodies') or c.business_id is null or c.vendor_replied_at is null
  or not exists(select 1 from public.messages m where m.conversation_id=c.id and m.sender_id<>actor and m.recalled_at is null) then
  raise exception 'A shop reply is required before rating service' using errcode='42501';
 end if;
 insert into public.shop_conversation_ratings as r(conversation_id,customer_id,score)
 values(c.id,actor,p_score)
 on conflict(conversation_id) do update set score=excluded.score,updated_at=clock_timestamp()
 where r.customer_id=actor;
 if not found then raise exception 'Rating unavailable' using errcode='42501'; end if;
 return p_score;
end $$;
revoke all on function private.wantiss_rate_shop_conversation(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.wantiss_rate_shop_conversation(uuid,integer) to authenticated;
create function public.wantiss_rate_shop_conversation(p_conversation_id uuid,p_score integer)
returns integer language sql security invoker set search_path='' as $$
 select private.wantiss_rate_shop_conversation(p_conversation_id,p_score)
$$;
revoke all on function public.wantiss_rate_shop_conversation(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_rate_shop_conversation(uuid,integer) to authenticated;

-- New Goodies notifications retain an exact message ID, allowing recall to redact the preview.
CREATE OR REPLACE FUNCTION public.goodies_update_conversation_summary()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c public.conversations%rowtype;
  v_name text;
  m record;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if c.id is null then return new; end if;

  if c.customer_id = new.sender_id then
    update public.conversations
    set last_body = new.body,
        updated_at = pg_catalog.now(),
        unread_business = unread_business + 1,
        status = case when c.feature in ('goodies','general') then 'pending_vendor' else status end
    where id = c.id;

    if c.feature = 'goodies' then
      v_name := coalesce(nullif(c.customer_name, ''), 'A customer');
      for m in
        select distinct bm.user_id from public.business_members bm
        where bm.business_id = c.business_id
      loop
        begin
          insert into public.notifications (
            user_id, title, body, feature_name, notification_type, destination, metadata
          ) values (
            m.user_id, 'New message from ' || v_name, pg_catalog.left(new.body, 140),
            'goodies', 'store_message', 'messages',
            pg_catalog.jsonb_build_object('conversation_id', c.id, 'business_id', c.business_id, 'message_id', new.id)
          );
        exception when others then
          raise warning 'Goodies store-message notification failed for conversation %: %', c.id, sqlerrm;
        end;
      end loop;
    end if;
  else
    update public.conversations
    set last_body = new.body,
        updated_at = pg_catalog.now(),
        unread_customer = unread_customer + 1,
        status = case when status = 'pending_vendor' then 'active' else status end,
        vendor_replied_at = coalesce(vendor_replied_at, pg_catalog.now()),
        participant_ids = case
          when c.feature in ('goodies','general') then participant_ids
          when new.sender_id = any(participant_ids) then participant_ids
          else pg_catalog.array_append(participant_ids, new.sender_id)
        end
    where id = c.id;

    if c.feature = 'goodies' and c.customer_id is not null then
      begin
        insert into public.notifications (
          user_id, title, body, feature_name, notification_type, destination, metadata
        ) values (
          c.customer_id, coalesce(c.ref_label, 'Store') || ' replied',
          pg_catalog.left(new.body, 140), 'goodies', 'store_message', 'storechat',
          pg_catalog.jsonb_build_object('conversation_id', c.id, 'store_id', c.ref_id, 'message_id', new.id)
        );
      exception when others then
        raise warning 'Goodies customer reply notification failed for conversation %: %', c.id, sqlerrm;
      end;
    end if;
  end if;

  return new;
end;
$function$
;
-- Initial General thread snapshot includes reply/recall metadata.
CREATE OR REPLACE FUNCTION public.wantiss_general_open_shop_thread(p_market_id uuid, p_product_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare thread_id uuid; thread jsonb; history jsonb; preferences jsonb;
begin
 -- The existing RPC checks the account, market, listing, buyer role and lock.
 thread_id:=public.wantiss_general_start_shop_conversation(p_market_id,p_product_id);
 select jsonb_build_object('id',c.id,'title',c.title,'participant_ids',c.participant_ids,
  'updated_at',c.updated_at,'feature',c.feature,'ref_id',c.ref_id,
  'business_id',c.business_id,'customer_id',c.customer_id,'unread_customer',c.unread_customer)
 into thread from public.conversations c where c.id=thread_id;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at,m.id),'[]'::jsonb)
 into history from public.wantiss_secure_messages_v2(thread_id) m;
 select jsonb_build_object('pinned',p.pinned,'muted',p.muted,'cleared_at',p.cleared_at,'blocked_peer_id',p.blocked_peer_id)
 into preferences from public.wantiss_conversation_preferences p where p.conversation_id=thread_id and p.user_id=auth.uid();
 return jsonb_build_object('conversation',thread,'messages',history,'preferences',preferences,
  'shop_last_active_at',public.wantiss_general_shop_presence(thread_id),'server_now',pg_catalog.clock_timestamp());
end $function$
;

-- The rating itself is not a chat message and must not create unread-message events.
alter publication supabase_realtime add table public.shop_conversation_ratings;
