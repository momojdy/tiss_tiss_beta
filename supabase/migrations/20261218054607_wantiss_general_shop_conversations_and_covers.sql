-- Service-only paths for a single signed cover batch. The existing visibility rule applies to each product.
create function public.wantiss_general_buyer_covers(p_actor uuid,p_market_id uuid,p_product_ids uuid[])
returns table(product_id uuid,id uuid,path text,width integer,height integer)
language sql stable security definer set search_path='' as $$
 select c.id,cover.id,cover.object_path,cover.width,cover.height
 from wantiss_import_private.general_catalogue c
 cross join lateral (
   select m.id,m.object_path,m.width,m.height
   from wantiss_import_private.general_catalogue_media a
   join wantiss_import_private.general_media m on m.id=a.media_id
   where a.product_id=c.id and m.state='ready'
   order by a.position,a.media_id limit 1
 ) cover
 where cardinality(p_product_ids) between 1 and 30
   and c.id=any(p_product_ids)
   and wantiss_import_private.account_allowed(p_actor)
   and wantiss_import_private.catalogue_visible(c.id,p_market_id,p_actor);
$$;

-- Use the existing Messages and Business Space conversation records. Validate a visible listing before opening a shop thread.
create function public.wantiss_general_start_shop_conversation(p_market_id uuid,p_product_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 seller uuid;
 shop_name text;
 conversation_id uuid;
begin
 if not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 select c.business_id,b.name into seller,shop_name
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
 where c.id=p_product_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor);
 if seller is null or exists(select 1 from public.business_members where business_id=seller and user_id=actor) then
  raise exception 'GENERAL_SHOP_MESSAGE_UNAVAILABLE' using errcode='42501';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('general-shop:'||seller::text||':'||actor::text,0));
 select c.id into conversation_id from public.conversations c
 where c.feature='general' and c.business_id=seller and c.customer_id=actor and c.status<>'closed'
 order by c.updated_at desc,c.id limit 1;
 if conversation_id is null then
  insert into public.conversations (business_id,participant_ids,customer_id,customer_name,feature,ref_label,title,last_body,unread_business,unread_customer,status)
  values (seller,array[actor],actor,'Customer','general',shop_name,shop_name,'',0,0,'pending_vendor')
  returning id into conversation_id;
 end if;
 return conversation_id;
end $$;

-- The existing non-Goodies insert policy also accepts other features. General routing must come from the checked RPC.
create policy general_shop_conversations_use_rpc on public.conversations as restrictive for insert to authenticated
 with check (feature is distinct from 'general');

create function wantiss_import_private.guard_general_conversation_routing()
returns trigger language plpgsql set search_path='' as $$
begin
 if (old.feature='general' or new.feature='general')
  and (old.feature,old.business_id,old.customer_id,old.participant_ids,old.ref_id)
   is distinct from (new.feature,new.business_id,new.customer_id,new.participant_ids,new.ref_id) then
  raise exception 'GENERAL_CONVERSATION_ROUTING_IMMUTABLE' using errcode='42501';
 end if;
 if old.feature='general' and old.status='closed' and new.status<>'closed' and auth.uid()=old.customer_id then
  raise exception 'GENERAL_CONVERSATION_CLOSED' using errcode='42501';
 end if;
 return new;
end $$;
create trigger general_shop_conversation_routing
 before update of feature,business_id,customer_id,participant_ids,ref_id,status on public.conversations
 for each row execute function wantiss_import_private.guard_general_conversation_routing();

-- Business members get access through current workspace membership. Keep only the buyer in General participant IDs.
create or replace function public.goodies_update_conversation_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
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
            pg_catalog.jsonb_build_object('conversation_id', c.id, 'business_id', c.business_id)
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
          pg_catalog.jsonb_build_object('conversation_id', c.id, 'store_id', c.ref_id)
        );
      exception when others then
        raise warning 'Goodies customer reply notification failed for conversation %: %', c.id, sqlerrm;
      end;
    end if;
  end if;

  return new;
end;
$function$;

create policy general_shop_messages_open_thread on public.messages as restrictive for insert to authenticated
 with check (not exists(select 1 from public.conversations c
   where c.id=conversation_id and c.feature='general' and c.status='closed'));

revoke all on function public.wantiss_general_buyer_covers(uuid,uuid,uuid[]),public.wantiss_general_start_shop_conversation(uuid,uuid),
 wantiss_import_private.guard_general_conversation_routing() from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_buyer_covers(uuid,uuid,uuid[]) to service_role;
grant execute on function public.wantiss_general_start_shop_conversation(uuid,uuid) to authenticated;
