-- Existing merchant clients open threads with mark_conversation_read, not the new heartbeat.
-- Capture server-observed General shop activity from that path without changing read semantics.
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog','public','pg_temp' as $function$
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
 elsif c.customer_id = u then
  update public.conversations set unread_customer = 0 where id = c.id;
  update public.messages set read_at = now() where conversation_id = c.id and sender_id <> u and read_at is null;
 end if;
end $function$;

-- Record actual merchant replies, even if the legacy app has no periodic heartbeat.
-- Never use a client-provided timestamp or record buyer/service-role activity.
create function wantiss_import_private.general_shop_reply_presence()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); seller uuid;
begin
 if actor is null or new.sender_id is distinct from actor then return new; end if;
 select c.business_id into seller from public.conversations c
 where c.id=new.conversation_id and c.feature='general'
 and exists(select 1 from public.business_members bm where bm.business_id=c.business_id and bm.user_id=actor);
 if seller is not null and wantiss_import_private.account_allowed(actor) then
  perform public.wantiss_general_shop_heartbeat(seller);
 end if;
 return new;
end $$;
revoke all on function wantiss_import_private.general_shop_reply_presence() from public,anon,authenticated,service_role;
create trigger wantiss_general_shop_reply_presence after insert on public.messages
 for each row execute function wantiss_import_private.general_shop_reply_presence();
