-- Preserve the viewer role and business boundary from the source conversation for every forwarding destination.
create or replace function public.wantiss_forward_message(p_source_conversation_id uuid,p_message_id uuid,p_destinations uuid[],p_operation_id uuid)
returns table(destination_id uuid,sent boolean) language plpgsql security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); source_body text; source_business uuid; vendor_source boolean; dest uuid; new_id uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
 if p_operation_id is null or p_destinations is null or cardinality(p_destinations) not between 1 and 10
  or array_position(p_destinations,null) is not null then raise exception 'Select 1 to 10 chats' using errcode='22023'; end if;
 select m.body,c.business_id,c.business_id is not null and c.customer_id is distinct from actor
  into source_body,source_business,vendor_source
 from public.messages m join public.conversations c on c.id=m.conversation_id
 where m.id=p_message_id and m.conversation_id=p_source_conversation_id and m.recalled_at is null
  and (m.sender_id=actor or c.business_id is null or c.customer_id=actor);
 if not found or (source_body like '[wantiss-%' and source_body not like '[wantiss-sticker-v1]%') then
  raise exception 'Only visible text and sticker messages can be shared' using errcode='42501';
 end if;
 for dest in select distinct x from unnest(p_destinations) x loop
  destination_id:=dest;sent:=false;
  begin
   new_id:=md5(actor::text||':'||p_operation_id::text||':'||p_message_id::text||':'||dest::text)::uuid;
   if not exists(select 1 from public.conversations c where c.id=dest and c.status<>'closed' and
     ((vendor_source and c.business_id=source_business and c.customer_id is distinct from actor)
      or (not vendor_source and (c.business_id is null or c.customer_id=actor)))) then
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
